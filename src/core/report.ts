/**
 * Metric engine: Dataset → WrappedReport (aggregated & sanitised).
 */
import type { DayStat, Dataset, ModelUsage, ProjectSummary, Ranked, WrappedReport } from './types'
import { CONFIG_LANGS, EXT_LANG, REVISIONS, toolFamily } from './taxonomy'
import { modelInfo } from './pricing'
import { CHAT_PROJECT } from './ingest'

export interface ReportOptions {
  year?: number
  inactivityMinutes?: number
  source?: WrappedReport['source']
  /** IANA zone used for hour/day bucketing. Defaults to the runtime's local zone. */
  timeZone?: string
  now?: Date
}

const DAY = 86_400_000
const isChat = (session: string) => session.startsWith('chat:')

/** Local calendar parts for a timestamp in a given time zone (cached formatter). */
export function makeLocal(timeZone?: string) {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', weekday: 'short', hourCycle: 'h23',
  })
  const wd: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }
  const cache = new Map<number, { year: number; month: number; day: number; hour: number; weekday: number; date: string }>()
  return (t: number) => {
    const k = Math.floor(t / 3_600_000) // hourly cache bucket
    let v = cache.get(k)
    if (!v) {
      const parts: Record<string, string> = {}
      for (const p of fmt.formatToParts(new Date(t))) parts[p.type] = p.value
      const year = +parts.year, month = +parts.month - 1, day = +parts.day
      v = { year, month, day, hour: +parts.hour % 24, weekday: wd[parts.weekday] ?? 0, date: `${parts.year}-${parts.month}-${parts.day}` }
      cache.set(k, v)
    }
    return v
  }
}

export interface Interval { start: number; end: number }

/**
 * Estimated active time from activity timestamps: consecutive events closer than `threshold` ms
 * are joined into one interval; gaps longer than the threshold are treated as breaks.
 * Timestamps from parallel sessions are merged first, so overlapping work is never double counted.
 */
export function activeIntervals(timestamps: number[], thresholdMs: number): Interval[] {
  const ts = timestamps.filter(Number.isFinite).sort((a, b) => a - b)
  const out: Interval[] = []
  let cur: Interval | null = null
  for (const t of ts) {
    if (cur && t - cur.end <= thresholdMs) cur.end = t
    else {
      if (cur) out.push(cur)
      cur = { start: t, end: t }
    }
  }
  if (cur) out.push(cur)
  return out
}

export function totalMs(iv: Interval[]) {
  return iv.reduce((s, i) => s + (i.end - i.start), 0)
}

export function longestStreak(dates: string[]): { length: number; start: string | null; end: string | null } {
  const sorted = [...new Set(dates)].sort()
  let best = { length: 0, start: null as string | null, end: null as string | null }
  let runStart = 0
  for (let i = 0; i < sorted.length; i++) {
    if (i > 0 && dayDiff(sorted[i - 1], sorted[i]) !== 1) runStart = i
    const len = i - runStart + 1
    if (len > best.length) best = { length: len, start: sorted[runStart], end: sorted[i] }
  }
  return best
}

function dayDiff(a: string, b: string) {
  return Math.round((Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10)) - Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10))) / DAY)
}

function rank(map: Map<string, number>, limit = 12): Ranked[] {
  return [...map.entries()].filter(([, c]) => c > 0).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, limit).map(([name, count]) => ({ name, count }))
}

function bump(map: Map<string, number>, k: string, n = 1) {
  map.set(k, (map.get(k) ?? 0) + n)
}

/** Years present in the data, newest first, with the number of prompts in each. */
export function yearsIn(ds: Dataset, timeZone?: string): { year: number; prompts: number; events: number }[] {
  const local = makeLocal(timeZone)
  const m = new Map<number, { prompts: number; events: number }>()
  for (const p of ds.prompts) if (Number.isFinite(p.t)) {
    const y = local(p.t).year
    const v = m.get(y) ?? { prompts: 0, events: 0 }
    v.prompts++
    m.set(y, v)
  }
  for (const arr of ds.activity.values()) for (const t of arr) {
    const y = local(t).year
    const v = m.get(y) ?? { prompts: 0, events: 0 }
    v.events++
    m.set(y, v)
  }
  return [...m.entries()].map(([year, v]) => ({ year, ...v })).sort((a, b) => b.year - a.year)
}

export function computeReport(ds: Dataset, opts: ReportOptions = {}): WrappedReport {
  const timeZone = opts.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone
  const local = makeLocal(timeZone)
  const years = yearsIn(ds, timeZone)
  const year = opts.year ?? (years.find((y) => y.year === (opts.now ?? new Date()).getFullYear())?.year ?? years[0]?.year ?? (opts.now ?? new Date()).getFullYear())
  const inYear = (t: number) => Number.isFinite(t) && local(t).year === year
  const threshold = (opts.inactivityMinutes ?? 15) * 60_000

  // ---------- activity & time ----------
  const allTs: number[] = []
  const projectTs = new Map<string, number[]>()
  const sessionIv = new Map<string, Interval[]>()
  for (const [session, arr] of ds.activity) {
    const ts = arr.filter(inYear)
    if (!ts.length) continue
    for (const t of ts) allTs.push(t)
    const pk = ds.sessionProject.get(session) ?? 'unknown-project'
    let pa = projectTs.get(pk)
    if (!pa) projectTs.set(pk, (pa = []))
    for (const t of ts) pa.push(t)
    sessionIv.set(session, activeIntervals(ts, threshold))
  }
  const globalIv = activeIntervals(allTs, threshold)
  const activeMs = totalMs(globalIv)

  const dayMinutes = new Map<string, number>()
  const monthMinutes = new Array(12).fill(0)
  for (const iv of globalIv) {
    // attribute each interval to the local day/month it started in (sessions crossing midnight stay whole)
    const l = local(iv.start)
    const mins = (iv.end - iv.start) / 60_000
    dayMinutes.set(l.date, (dayMinutes.get(l.date) ?? 0) + mins)
    monthMinutes[l.month] += mins
  }
  for (const t of allTs) {
    const d = local(t).date
    if (!dayMinutes.has(d)) dayMinutes.set(d, 0)
  }

  // ---------- prompts ----------
  const prompts = ds.prompts.filter((p) => inYear(p.t))
  const hours = new Array(24).fill(0)
  const weekdays = new Array(7).fill(0)
  const heat = Array.from({ length: 7 }, () => new Array(24).fill(0))
  const monthPrompts = new Array(12).fill(0)
  const dayPrompts = new Map<string, number>()
  let late = 0, questions = 0, slash = 0, chars = 0
  const revCounts = new Array(REVISIONS.length).fill(0)
  for (const p of prompts) {
    const l = local(p.t)
    hours[l.hour]++
    weekdays[l.weekday]++
    heat[l.weekday][l.hour]++
    monthPrompts[l.month]++
    bump(dayPrompts, l.date)
    if (l.hour >= 22 || l.hour < 5) late++
    if (p.question) questions++
    if (p.command) slash++
    chars += p.len
    for (let i = 0; i < REVISIONS.length; i++) if (p.cats & (1 << i)) revCounts[i]++
    if (!dayMinutes.has(l.date)) dayMinutes.set(l.date, 0)
  }
  const chatPrompts = prompts.filter((p) => p.chat).length
  const chatResponses = (ds.chatReplies ?? []).filter(inYear).length
  let chatConversations = 0, codeSessions = 0
  for (const s of sessionIv.keys()) isChat(s) ? chatConversations++ : codeSessions++
  const firstPrompt = prompts.reduce<number | null>((m, p) => (m === null || p.t < m ? p.t : m), null)

  // ---------- assistants / tokens / models ----------
  const asst = ds.assistants.filter((a) => inYear(a.t))
  const tokens = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 }
  const models = new Map<string, ModelUsage>()
  let responses = 0, subResponses = 0
  for (const a of asst) {
    if (a.sidechain) subResponses++
    else responses++
    tokens.input += a.input
    tokens.output += a.output
    tokens.cacheRead += a.cacheRead
    tokens.cacheWrite += a.cacheWrite5m + a.cacheWrite1h
    const info = modelInfo(a.model)
    let mu = models.get(a.model)
    if (!mu) models.set(a.model, (mu = { model: a.model, label: info.label, family: info.family, messages: 0, input: 0, output: 0, cacheRead: 0, cacheWrite5m: 0, cacheWrite1h: 0 }))
    mu.messages++
    mu.input += a.input
    mu.output += a.output
    mu.cacheRead += a.cacheRead
    mu.cacheWrite5m += a.cacheWrite5m
    mu.cacheWrite1h += a.cacheWrite1h
  }
  tokens.total = tokens.input + tokens.output + tokens.cacheRead + tokens.cacheWrite

  // ---------- tools / files / languages ----------
  const tools = ds.tools.filter((t) => inYear(t.t))
  const toolMap = new Map<string, number>()
  const cmdMap = new Map<string, number>()
  const langEdit = new Map<string, number>()
  const langRead = new Map<string, number>()
  const files = new Set<string>()
  const written = new Set<string>()
  let edits = 0
  for (const t of tools) {
    bump(toolMap, toolFamily(t.name))
    if (t.cmd) bump(cmdMap, t.cmd)
    const lang = t.ext ? EXT_LANG[t.ext] : undefined
    if (t.kind === 'write' || t.kind === 'edit') {
      if (t.kind === 'edit') edits++
      if (t.fileKey) {
        files.add(t.fileKey)
        if (t.kind === 'write') written.add(t.fileKey)
      }
      if (lang) bump(langEdit, lang)
    } else if (t.kind === 'read' && lang) bump(langRead, lang)
  }
  const langSource = langEdit.size ? langEdit : langRead
  const codeLangs = new Map([...langSource].filter(([l]) => !CONFIG_LANGS.has(l)))
  const languages = rank(codeLangs.size ? codeLangs : langSource, 10)

  // ---------- projects ----------
  const projAgg = new Map<string, { prompts: number; days: Set<string>; sessions: Set<string>; months: number[] }>()
  const getP = (k: string) => {
    let v = projAgg.get(k)
    if (!v) projAgg.set(k, (v = { prompts: 0, days: new Set(), sessions: new Set(), months: new Array(12).fill(0) }))
    return v
  }
  for (const p of prompts) if (!p.chat) getP(p.project).prompts++
  for (const [session, ivs] of sessionIv) {
    if (isChat(session)) continue
    const pk = ds.sessionProject.get(session) ?? 'unknown-project'
    const agg = getP(pk)
    agg.sessions.add(session)
    for (const iv of ivs) agg.days.add(local(iv.start).date)
  }
  const keyed: { key: string; p: ProjectSummary }[] = []
  for (const [key, ts] of projectTs) {
    if (key === CHAT_PROJECT) continue
    const iv = activeIntervals(ts, threshold)
    const agg = getP(key)
    for (const i of iv) agg.months[local(i.start).month] += (i.end - i.start) / 60_000
    const info = ds.projects.get(key)
    let first = Infinity, last = -Infinity
    for (const t of ts) { if (t < first) first = t; if (t > last) last = t }
    keyed.push({ key, p: {
      id: '', name: info?.name ?? 'Unknown project', alias: '',
      activeMinutes: Math.round(totalMs(iv) / 60_000), prompts: agg.prompts, days: agg.days.size, sessions: agg.sessions.size,
      firstTs: first, lastTs: last, months: agg.months.map(Math.round),
    } })
  }
  keyed.sort((a, b) => b.p.activeMinutes - a.p.activeMinutes || b.p.prompts - a.p.prompts || a.p.name.localeCompare(b.p.name))
  const keyToId = new Map<string, string>()
  keyed.forEach(({ key, p }, i) => {
    p.id = `p${i + 1}`
    p.alias = `Project ${String.fromCharCode(65 + (i % 26))}${i >= 26 ? Math.floor(i / 26) : ''}`
    keyToId.set(key, p.id)
  })
  const projects = keyed.map((k) => k.p)
  const monthlyProjects = new Array(12).fill(0)
  for (const p of projects) p.months.forEach((m, i) => { if (m > 0) monthlyProjects[i]++ })

  // ---------- sessions ----------
  let longestSession: WrappedReport['longestSession'] = null
  for (const [session, ivs] of sessionIv) {
    if (isChat(session)) continue // chats have no project; the longest-session card is about Claude Code
    const ms = totalMs(ivs)
    if (ms <= 0) continue
    if (!longestSession || ms / 60_000 > longestSession.minutes) {
      longestSession = {
        minutes: Math.round(ms / 60_000),
        date: local(ivs[0].start).date,
        projectId: keyToId.get(ds.sessionProject.get(session) ?? '') ?? '',
      }
    }
  }

  // ---------- days / streaks ----------
  const daily: DayStat[] = [...dayMinutes.keys()].sort().map((date) => ({
    date, minutes: Math.round(dayMinutes.get(date) ?? 0), prompts: dayPrompts.get(date) ?? 0,
  }))
  const activeDays = daily.filter((d) => d.minutes > 0 || d.prompts > 0)
  const streak = longestStreak(activeDays.map((d) => d.date))
  const busiestDay = activeDays.reduce<DayStat | null>((b, d) => (!b || d.minutes > b.minutes || (d.minutes === b.minutes && d.prompts > b.prompts) ? d : b), null)
  const monthScore = monthMinutes.map((m, i) => m + monthPrompts[i] * 0.001)
  const mostActiveMonth = monthScore.some((m) => m > 0) ? monthScore.indexOf(Math.max(...monthScore)) : null

  // ---------- coverage ----------
  const yearTs = allTs.length ? allTs : prompts.map((p) => p.t)
  let yMin: number | null = null, yMax: number | null = null
  for (const t of yearTs) { if (yMin === null || t < yMin) yMin = t; if (yMax === null || t > yMax) yMax = t }
  const notes: string[] = []
  if (ds.coverage.corruptLines) notes.push(`${ds.coverage.corruptLines.toLocaleString()} unreadable lines were skipped.`)
  if (ds.coverage.duplicateRecords) notes.push(`${ds.coverage.duplicateRecords.toLocaleString()} duplicated records (repeated transcripts) were removed.`)
  if (ds.coverage.assistantWithoutUsage) notes.push(`${ds.coverage.assistantWithoutUsage.toLocaleString()} responses had no token usage recorded.`)
  const unknownModels = [...models.values()].filter((m) => modelInfo(m.model).family === 'Other')
  if (unknownModels.length) notes.push(`Unrecognised model ids: ${unknownModels.map((m) => m.model).join(', ')}.`)
  if (ds.coverage.chat) notes.push('claude.ai chats add prompts, active time and rhythm. They carry no token, model or tool data, so those slides cover Claude Code only.')
  if (ds.coverage.chat?.duplicateMessages) notes.push(`${ds.coverage.chat.duplicateMessages.toLocaleString()} repeated chat messages were removed.`)
  if (!prompts.length) notes.push('No human-authored prompts were found for this year.')

  return {
    schema: 'claude-wrapped/report@1',
    generatedAt: (opts.now ?? new Date()).toISOString(),
    source: opts.source ?? 'browser',
    timezone: timeZone,
    year,
    availableYears: years.map((y) => y.year),
    inactivityMinutes: threshold / 60_000,
    coverage: {
      ...ds.coverage,
      yearFirst: yMin,
      yearLast: yMax,
      notes,
    },
    firstPrompt,
    time: { activeMinutes: Math.round(activeMs / 60_000), activeDays: activeDays.length, sessions: codeSessions },
    counts: {
      prompts: prompts.length, responses, subagentResponses: subResponses, toolCalls: tools.length,
      filesTouched: files.size, filesWritten: written.size, edits, slashCommands: slash, questions,
      avgPromptChars: prompts.length ? Math.round(chars / prompts.length) : 0,
      ...(ds.coverage.chat ? { chatPrompts, chatResponses, chatConversations } : {}),
    },
    errors: { ...ds.errors },
    tokens,
    models: [...models.values()].sort((a, b) => b.messages - a.messages),
    hours, weekdays, heat,
    lateNightShare: prompts.length ? late / prompts.length : 0,
    longestSession,
    projects,
    monthly: { prompts: monthPrompts, minutes: monthMinutes.map(Math.round), projects: monthlyProjects },
    daily,
    streak,
    busiestDay,
    mostActiveMonth,
    languages,
    frameworks: rank(ds.frameworks, 10),
    tools: rank(toolMap, 12),
    commands: rank(cmdMap, 10),
    revisions: REVISIONS.map((r, i) => ({ id: r.id, label: r.label, count: revCounts[i] })).filter((r) => r.count > 0).sort((a, b) => b.count - a.count),
  }
}

/** Strip human project names (CLI --anonymize / share safety). */
export function anonymize(r: WrappedReport): WrappedReport {
  return { ...r, projects: r.projects.map((p) => ({ ...p, name: p.alias })) }
}

/** Validate & lightly normalise a report loaded from JSON. Throws on wrong shape. */
export function parseReport(json: unknown): WrappedReport {
  const r = json as WrappedReport
  if (!r || typeof r !== 'object' || r.schema !== 'claude-wrapped/report@1') throw new Error('This file is not a Claude Wrapped report.')
  const need = ['year', 'time', 'counts', 'tokens', 'models', 'hours', 'heat', 'projects', 'daily', 'monthly'] as const
  for (const k of need) if (!(k in r)) throw new Error(`Report is missing “${k}”.`)
  return r
}
