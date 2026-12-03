/**
 * Claude Code JSONL ingestion.
 *
 * Observed format (Claude Code 1.x–2.x, `~/.claude/projects/<encoded-project>/<session>.jsonl`,
 * plus `<session>/subagents/agent-*.jsonl`):
 *  - one JSON object per line, `type` ∈ user | assistant | system | attachment | summary | … (many meta types)
 *  - assistant replies are written once PER CONTENT BLOCK (thinking, text, tool_use…) and every block
 *    repeats the same `message.id` + `message.usage`; output_tokens may grow across blocks while streaming
 *  - user records carry either a human prompt (string, or array of text/image blocks) or tool_result blocks
 *  - `isMeta`, `isSidechain`, `isCompactSummary`, `origin.kind` distinguish synthetic/user/subagent turns
 *  - transcripts may be duplicated (resumed / relocated sessions) → records share `uuid`
 *  - fields vary by version; every access here is defensive
 *
 * Nothing in this module writes anything; original files are only ever read.
 */
import type { AssistantMessage, Dataset, ProjectInfo, PromptEvent, ToolEvent } from './types'
import { CMD_FRAMEWORKS, FILE_FRAMEWORKS, REVISIONS, TOOL_KIND, extOf } from './taxonomy'

export interface FileContext {
  /** relative path of the file, e.g. "projects/-Users-me-code-app/abc.jsonl" (used only to derive a project key) */
  path: string
}

const NON_HUMAN_PREFIX =
  /^\s*<(local-command-stdout|local-command-stderr|local-command-caveat|system-reminder|task-notification|bash-stdout|bash-stderr|user-memory-input|command-stdout)/i
const COMMAND_PREFIX = /^\s*<command-(name|message|args)>/i
const INTERRUPT = /^\s*\[Request interrupted/i

export function projectKeyFromPath(path: string): string | null {
  const segs = path.split(/[\\/]/).filter(Boolean)
  // the encoded project folder looks like "-Users-me-code-app"
  for (let i = segs.length - 2; i >= 0; i--) if (segs[i].startsWith('-')) return segs[i]
  // otherwise the folder directly under "projects"
  const pi = segs.lastIndexOf('projects')
  if (pi >= 0 && segs.length > pi + 2) return segs[pi + 1]
  return null
}

function baseName(p: string): string {
  const parts = p.replace(/[\\/]+$/, '').split(/[\\/]/)
  return (parts.pop() || '').trim() || 'home'
}

/** Project key that holds every claude.ai conversation; kept out of the project rankings. */
export const CHAT_PROJECT = '__claude_ai__'

function promptEvent(text: string, t: number, session: string, project: string, command: boolean): PromptEvent {
  const lower = text.toLowerCase()
  let cats = 0
  if (!command) REVISIONS.forEach((r, i) => { if (r.re.test(lower)) cats |= 1 << i })
  return {
    t, session, project, cats, len: text.length,
    question: !command && /\?\s*$|^(how|what|why|can|could|is|are|does|do|should|which|where|when)\b/i.test(text.trim()),
    command,
  }
}

/** Text of a claude.ai message: `text`, or the text blocks of `content`. */
export function chatText(m: any): string {
  if (Array.isArray(m?.content)) {
    const t = m.content.filter((b: any) => b?.type === 'text' && typeof b.text === 'string').map((b: any) => b.text).join('\n')
    if (t.trim()) return t
  }
  return typeof m?.text === 'string' ? m.text : ''
}

const SCRATCH = /scratch-workspaces|\/private\/tmp|\/var\/folders|^\/tmp/

function isFiniteNum(n: unknown): n is number {
  return typeof n === 'number' && Number.isFinite(n)
}

export class Ingestor {
  private seen = new Set<string>()
  private asst = new Map<string, AssistantMessage>()
  private toolIds = new Set<string>()
  private toolErrIds = new Set<string>()
  private projectRoots = new Map<string, string>() // key -> shortest cwd seen
  private sessionFirstCwd = new Map<string, string>()
  private files = new Set<string>()
  private fileKeys = new Set<string>()
  private versions = new Set<string>()
  private entrypoints = new Set<string>()

  readonly ds: Dataset = {
    prompts: [],
    assistants: [],
    tools: [],
    activity: new Map(),
    sessionProject: new Map(),
    projects: new Map(),
    errors: { apiErrors: 0, toolErrors: 0, retries: 0, interrupts: 0 },
    frameworks: new Map(),
    coverage: {
      files: 0, bytes: 0, lines: 0, parsedRecords: 0, corruptLines: 0, duplicateRecords: 0,
      duplicateAssistantBlocks: 0, skippedRecords: 0, recordsWithoutTimestamp: 0, assistantWithoutUsage: 0,
      versions: [], entrypoints: [], firstTimestamp: null, lastTimestamp: null,
    },
  }

  private ctxKey: string | null = null

  beginFile(ctx: FileContext, bytes = 0) {
    this.files.add(ctx.path)
    this.ds.coverage.files = this.files.size
    this.ds.coverage.bytes += bytes
    this.ctxKey = projectKeyFromPath(ctx.path)
  }

  /** Feed one raw JSONL line. */
  addLine(line: string) {
    if (!line) return
    const trimmed = line.trim()
    if (!trimmed) return
    this.ds.coverage.lines++
    // Cheap pre-filter: only user/assistant/system records matter. Large api-request blobs etc. are skipped
    // without paying for JSON.parse. (A false positive only costs a parse.)
    if (!/"type"\s*:\s*"(user|assistant|system)"/.test(trimmed)) {
      if (trimmed[0] !== '{' || trimmed[trimmed.length - 1] !== '}') this.ds.coverage.corruptLines++
      else this.ds.coverage.skippedRecords++
      return
    }
    let o: any
    try {
      o = JSON.parse(trimmed)
    } catch {
      this.ds.coverage.corruptLines++
      return
    }
    if (!o || typeof o !== 'object') {
      this.ds.coverage.corruptLines++
      return
    }
    this.addRecord(o)
  }

  addRecord(o: any) {
    const type = o.type
    if (type !== 'user' && type !== 'assistant' && type !== 'system') {
      this.ds.coverage.skippedRecords++
      return
    }
    this.ds.coverage.parsedRecords++

    // Duplicate transcripts: identical uuid → same record. Assistant blocks are handled by message.id below.
    const uuid: string | undefined = typeof o.uuid === 'string' ? o.uuid : undefined
    if (uuid) {
      if (this.seen.has(uuid)) {
        this.ds.coverage.duplicateRecords++
        return
      }
      this.seen.add(uuid)
    }

    if (typeof o.version === 'string') this.versions.add(o.version)
    if (typeof o.entrypoint === 'string') this.entrypoints.add(o.entrypoint)

    const t = typeof o.timestamp === 'string' || typeof o.timestamp === 'number' ? new Date(o.timestamp).getTime() : NaN
    if (!Number.isFinite(t)) this.ds.coverage.recordsWithoutTimestamp++
    else {
      const c = this.ds.coverage
      if (c.firstTimestamp === null || t < c.firstTimestamp) c.firstTimestamp = t
      if (c.lastTimestamp === null || t > c.lastTimestamp) c.lastTimestamp = t
    }

    const session: string = typeof o.sessionId === 'string' ? o.sessionId : typeof o.session_id === 'string' ? o.session_id : 'unknown-session'
    const project = this.resolveProject(session, typeof o.cwd === 'string' ? o.cwd : undefined)
    const sidechain = o.isSidechain === true || typeof o.agentId === 'string'

    if (type === 'system') {
      if (o.subtype === 'api_error' || o.level === 'error') {
        this.ds.errors.apiErrors++
        if (isFiniteNum(o.retryAttempt) && o.retryAttempt > 0) this.ds.errors.retries++
      }
      return
    }

    if (Number.isFinite(t)) this.touch(session, t)

    if (type === 'user') this.handleUser(o, t, session, project, sidechain)
    else this.handleAssistant(o, t, session, project, sidechain)
  }

  private touch(session: string, t: number) {
    let arr = this.ds.activity.get(session)
    if (!arr) this.ds.activity.set(session, (arr = []))
    arr.push(t)
  }

  private resolveProject(session: string, cwd?: string): string {
    let key = this.ctxKey
    if (cwd && !this.sessionFirstCwd.has(session)) this.sessionFirstCwd.set(session, cwd)
    if (!key) {
      const root = this.sessionFirstCwd.get(session) ?? cwd
      key = root ? root.replace(/[\\/]/g, '-') : 'unknown-project'
    }
    if (cwd && key) {
      const prev = this.projectRoots.get(key)
      if (!prev || cwd.length < prev.length) this.projectRoots.set(key, cwd)
    }
    if (!this.ds.sessionProject.has(session)) this.ds.sessionProject.set(session, key)
    return this.ds.sessionProject.get(session)!
  }

  private handleUser(o: any, t: number, session: string, project: string, sidechain: boolean) {
    const content = o.message?.content
    // tool results → errors only, never prompts
    if (Array.isArray(content)) {
      for (const b of content) {
        if (b && b.type === 'tool_result' && b.is_error === true) {
          const id = b.tool_use_id ?? `${o.uuid}`
          if (!this.toolErrIds.has(id)) {
            this.toolErrIds.add(id)
            this.ds.errors.toolErrors++
          }
        }
      }
    }
    const text = humanPromptText(o)
    if (text === null) {
      if (typeof content === 'string' && INTERRUPT.test(content)) this.ds.errors.interrupts++
      else if (Array.isArray(content) && content.some((b: any) => b?.type === 'text' && INTERRUPT.test(b.text ?? '')))
        this.ds.errors.interrupts++
      return
    }
    if (sidechain) return
    this.ds.prompts.push(promptEvent(text, t, session, project, COMMAND_PREFIX.test(text)))
  }

  /**
   * Add a claude.ai data export (the parsed `conversations.json`: an array of conversations, each
   * with `chat_messages`). Human messages become prompts (text is classified, then dropped);
   * every message timestamp feeds active time. There is no token or model data in these exports.
   */
  addChatExport(json: unknown) {
    const list: any[] = Array.isArray(json) ? json : Array.isArray((json as any)?.conversations) ? (json as any).conversations : []
    const cov = (this.ds.coverage.chat ??= { files: 0, conversations: 0, messages: 0, duplicateMessages: 0, firstTimestamp: null, lastTimestamp: null })
    cov.files++
    const replies = (this.ds.chatReplies ??= [])
    for (const c of list) {
      const msgs = c?.chat_messages
      if (!c || typeof c !== 'object' || !Array.isArray(msgs)) continue
      const session = `chat:${typeof c.uuid === 'string' ? c.uuid : cov.conversations}`
      if (!this.ds.sessionProject.has(session)) {
        this.ds.sessionProject.set(session, CHAT_PROJECT)
        cov.conversations++
      }
      for (const m of msgs) {
        if (!m || typeof m !== 'object') continue
        const id = typeof m.uuid === 'string' ? `chat:${m.uuid}` : null
        if (id) {
          if (this.seen.has(id)) { cov.duplicateMessages++; continue }
          this.seen.add(id)
        }
        const t = new Date(m.created_at ?? m.updated_at ?? NaN).getTime()
        if (!Number.isFinite(t)) continue
        cov.messages++
        if (cov.firstTimestamp === null || t < cov.firstTimestamp) cov.firstTimestamp = t
        if (cov.lastTimestamp === null || t > cov.lastTimestamp) cov.lastTimestamp = t
        this.touch(session, t)
        if (m.sender === 'human') {
          let text = chatText(m)
          if (!text.trim() && ((Array.isArray(m.attachments) && m.attachments.length) || (Array.isArray(m.files) && m.files.length))) text = '[file]'
          if (!text.trim()) continue
          const ev = promptEvent(text, t, session, CHAT_PROJECT, false)
          ev.chat = true
          this.ds.prompts.push(ev)
        } else if (m.sender === 'assistant') replies.push(t)
      }
    }
    return { conversations: list.length }
  }

  private handleAssistant(o: any, t: number, session: string, project: string, sidechain: boolean) {
    const m = o.message ?? {}
    const id: string = typeof m.id === 'string' ? m.id : typeof o.requestId === 'string' ? o.requestId : o.uuid ?? `${session}:${t}`
    const model: string = typeof m.model === 'string' ? m.model : 'unknown'
    if (o.isApiErrorMessage === true || model === '<synthetic>') {
      if (o.isApiErrorMessage === true) this.ds.errors.apiErrors++
      return
    }
    const u = m.usage
    const hasUsage = !!u && typeof u === 'object'
    const n = (v: unknown) => (isFiniteNum(v) && v > 0 ? v : 0)
    const cc = hasUsage ? u.cache_creation : undefined
    const split = !!cc && (isFiniteNum(cc.ephemeral_5m_input_tokens) || isFiniteNum(cc.ephemeral_1h_input_tokens))
    const w1h = split ? n(cc.ephemeral_1h_input_tokens) : 0
    const wTotal = hasUsage ? n(u.cache_creation_input_tokens) : 0
    const rec: AssistantMessage = {
      id, t, session, project, model,
      input: hasUsage ? n(u.input_tokens) : 0,
      output: hasUsage ? n(u.output_tokens) : 0,
      cacheRead: hasUsage ? n(u.cache_read_input_tokens) : 0,
      cacheWrite5m: split ? Math.max(0, wTotal - w1h) : wTotal,
      cacheWrite1h: w1h,
      cacheSplitKnown: split,
      sidechain,
      hasUsage,
    }
    const prev = this.asst.get(id)
    if (prev) {
      // streamed block of an already-seen message: keep the most complete usage numbers
      this.ds.coverage.duplicateAssistantBlocks++
      prev.input = Math.max(prev.input, rec.input)
      prev.output = Math.max(prev.output, rec.output)
      prev.cacheRead = Math.max(prev.cacheRead, rec.cacheRead)
      prev.cacheWrite5m = Math.max(prev.cacheWrite5m, rec.cacheWrite5m)
      prev.cacheWrite1h = Math.max(prev.cacheWrite1h, rec.cacheWrite1h)
      prev.cacheSplitKnown ||= rec.cacheSplitKnown
      prev.hasUsage ||= rec.hasUsage
      if (!Number.isFinite(prev.t) && Number.isFinite(t)) prev.t = t
    } else {
      this.asst.set(id, rec)
    }

    if (Array.isArray(m.content)) {
      for (const b of m.content) if (b && b.type === 'tool_use') this.handleTool(b, t, project)
    }
  }

  private handleTool(b: any, t: number, project: string) {
    const tid = typeof b.id === 'string' ? b.id : undefined
    if (tid) {
      if (this.toolIds.has(tid)) return
      this.toolIds.add(tid)
    }
    const name: string = typeof b.name === 'string' ? b.name : 'unknown'
    const input = b.input && typeof b.input === 'object' ? b.input : {}
    const kind = name.startsWith('mcp__') ? 'mcp' : TOOL_KIND[name] ?? 'other'
    const ev: ToolEvent = { t, name, project, kind }
    const fp: unknown = input.file_path ?? input.notebook_path ?? input.path
    if (typeof fp === 'string' && (kind === 'write' || kind === 'edit' || kind === 'read')) {
      ev.ext = extOf(fp)
      if (kind !== 'read') {
        ev.fileKey = fp
        this.fileKeys.add(fp)
        for (const [re, fw] of FILE_FRAMEWORKS) if (re.test(fp.toLowerCase())) this.bumpFw(fw)
      }
    }
    if (kind === 'bash' && typeof input.command === 'string') {
      const cmd = input.command as string
      ev.cmd = commandWord(cmd)
      const lower = cmd.toLowerCase()
      for (const [re, fw] of CMD_FRAMEWORKS) if (re.test(lower)) this.bumpFw(fw)
    }
    this.ds.tools.push(ev)
  }

  private bumpFw(fw: string) {
    if (!fw) return
    this.ds.frameworks.set(fw, (this.ds.frameworks.get(fw) ?? 0) + 1)
  }

  /** Finalise and return the dataset. Safe to call more than once. */
  finish(): Dataset {
    this.ds.assistants = [...this.asst.values()]
    this.ds.coverage.assistantWithoutUsage = this.ds.assistants.filter((a) => !a.hasUsage).length
    this.ds.coverage.versions = [...this.versions].sort(compareVersions)
    this.ds.coverage.entrypoints = [...this.entrypoints].sort()
    const projects = new Map<string, ProjectInfo>()
    const keys = new Set(this.ds.sessionProject.values())
    let scratch = 0
    for (const key of keys) {
      const root = this.projectRoots.get(key)
      if (key === CHAT_PROJECT) { projects.set(key, { key, name: 'claude.ai chats' }); continue }
      let name = root ? baseName(root) : decodeKey(key)
      if ((root && SCRATCH.test(root)) || /scratch/.test(key)) {
        name = 'Scratch sessions'
        scratch++
      }
      projects.set(key, { key, name })
    }
    // merge all scratch workspaces into one project so they don't flood the universe
    if (scratch > 1) {
      const scratchKeys = [...projects.values()].filter((p) => p.name === 'Scratch sessions').map((p) => p.key)
      const target = '__scratch__'
      projects.set(target, { key: target, name: 'Scratch sessions' })
      for (const k of scratchKeys) projects.delete(k)
      const remap = (k: string) => (scratchKeys.includes(k) ? target : k)
      for (const [s, k] of this.ds.sessionProject) this.ds.sessionProject.set(s, remap(k))
      for (const p of this.ds.prompts) p.project = remap(p.project)
      for (const a of this.ds.assistants) a.project = remap(a.project)
      for (const x of this.ds.tools) x.project = remap(x.project)
    }
    this.ds.projects = projects
    return this.ds
  }
}

function decodeKey(key: string): string {
  const parts = key.split('-').filter(Boolean)
  return parts[parts.length - 1] || 'project'
}

function compareVersions(a: string, b: string) {
  const pa = a.split('.').map(Number)
  const pb = b.split('.').map(Number)
  for (let i = 0; i < 3; i++) if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0)
  return a.localeCompare(b)
}

/** First meaningful executable in a shell command, e.g. "cd x && npm run dev" → "npm". */
export function commandWord(cmd: string): string {
  const parts = cmd.split(/&&|\|\||;|\|/).map((s) => s.trim()).filter(Boolean)
  for (const p of parts) {
    const words = p.split(/\s+/).filter((w) => !/^[A-Z_]+=/.test(w))
    const w = (words[0] || '').replace(/^.*\//, '')
    if (!w || ['cd', 'echo', 'export', 'sleep', 'true', 'set', 'source', '.'].includes(w)) continue
    if (w === 'sudo' && words[1]) return words[1]
    return w.slice(0, 24)
  }
  return 'shell'
}

/** Returns the human-authored prompt text, or null if the record is not a human prompt. */
export function humanPromptText(o: any): string | null {
  if (!o || o.type !== 'user') return null
  if (o.isMeta === true || o.isCompactSummary === true || o.isVisibleInTranscriptOnly === true) return null
  if (o.toolUseResult !== undefined || typeof o.sourceToolUseID === 'string') return null
  const kind = o.origin?.kind
  if (typeof kind === 'string' && kind !== 'human') return null
  const c = o.message?.content
  let text = ''
  if (typeof c === 'string') text = c
  else if (Array.isArray(c)) {
    if (c.some((b: any) => b?.type === 'tool_result')) return null
    const texts = c.filter((b: any) => b?.type === 'text' && typeof b.text === 'string').map((b: any) => b.text)
    text = texts.join('\n')
    if (!text.trim() && c.some((b: any) => b?.type === 'image')) text = '[image]'
  } else return null
  if (!text.trim()) return null
  if (INTERRUPT.test(text)) return null
  if (NON_HUMAN_PREFIX.test(text)) return null
  if (/^\s*Caveat: The messages below/i.test(text)) return null
  return text
}

/** Convenience: ingest an array of {path, text} in one go (tests, CLI). */
export function ingestTexts(files: { path: string; text: string }[]): Dataset {
  const ing = new Ingestor()
  for (const f of files) {
    ing.beginFile({ path: f.path }, f.text.length)
    for (const line of f.text.split('\n')) ing.addLine(line)
  }
  return ing.finish()
}
