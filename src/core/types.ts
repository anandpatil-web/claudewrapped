/**
 * Core data model.
 *
 * Raw Claude Code JSONL → (ingest) → Dataset (in-memory, never persisted, may hold paths)
 *                       → (computeReport) → WrappedReport (aggregated, sanitised, serialisable)
 *
 * The WrappedReport is the only thing the UI renders, the only thing the CLI writes to disk,
 * and the only thing that may optionally be saved to localStorage. It never contains prompt
 * text, source code, file paths, environment variables or tool output.
 */

export interface PromptEvent {
  t: number // epoch ms (NaN if unknown)
  session: string
  project: string
  /** bitmask of revision-pattern categories matched (see revisions.ts) */
  cats: number
  len: number
  question: boolean
  command: boolean // slash command typed by the human
  /** true when the prompt came from a claude.ai chat export rather than Claude Code */
  chat?: boolean
}

export interface AssistantMessage {
  id: string
  t: number
  session: string
  project: string
  model: string
  input: number
  output: number
  cacheRead: number
  cacheWrite5m: number
  cacheWrite1h: number
  /** usage block had separate 5m/1h breakdown */
  cacheSplitKnown: boolean
  sidechain: boolean
  hasUsage: boolean
}

export interface ToolEvent {
  t: number
  name: string
  project: string
  ext?: string
  fileKey?: string
  kind: 'write' | 'edit' | 'read' | 'bash' | 'search' | 'web' | 'mcp' | 'agent' | 'plan' | 'other'
  cmd?: string
}

export interface ProjectInfo {
  key: string
  /** human readable name (basename of root cwd) — shown only locally, hidden on share cards by default */
  name: string
}

export interface IngestCoverage {
  files: number
  bytes: number
  lines: number
  parsedRecords: number
  corruptLines: number
  duplicateRecords: number
  duplicateAssistantBlocks: number
  skippedRecords: number
  recordsWithoutTimestamp: number
  assistantWithoutUsage: number
  versions: string[]
  entrypoints: string[]
  firstTimestamp: number | null
  lastTimestamp: number | null
  /** claude.ai chat export, when one was imported (all years) */
  chat?: ChatCoverage
}

export interface ChatCoverage {
  files: number
  conversations: number
  messages: number
  duplicateMessages: number
  firstTimestamp: number | null
  lastTimestamp: number | null
}

export interface Dataset {
  prompts: PromptEvent[]
  assistants: AssistantMessage[]
  /** timestamps of Claude's replies in imported claude.ai chats (no token or model data exists for these) */
  chatReplies?: number[]
  tools: ToolEvent[]
  /** session -> activity timestamps (any human/assistant/tool record) */
  activity: Map<string, number[]>
  sessionProject: Map<string, string>
  projects: Map<string, ProjectInfo>
  errors: { apiErrors: number; toolErrors: number; retries: number; interrupts: number }
  frameworks: Map<string, number>
  coverage: IngestCoverage
}

export interface Ranked {
  name: string
  count: number
}

export interface ModelUsage {
  model: string
  label: string
  family: string
  messages: number
  input: number
  output: number
  cacheRead: number
  cacheWrite5m: number
  cacheWrite1h: number
}

export interface ProjectSummary {
  id: string
  name: string
  alias: string
  activeMinutes: number
  prompts: number
  days: number
  sessions: number
  firstTs: number
  lastTs: number
  months: number[] // active minutes per month
}

export interface DayStat {
  date: string // YYYY-MM-DD local
  minutes: number
  prompts: number
}

export interface WrappedReport {
  schema: 'claude-wrapped/report@1'
  generatedAt: string
  source: 'browser' | 'cli' | 'demo'
  timezone: string
  year: number
  availableYears: number[]
  inactivityMinutes: number
  coverage: IngestCoverage & {
    yearFirst: number | null
    yearLast: number | null
    notes: string[]
  }
  firstPrompt: number | null
  time: { activeMinutes: number; activeDays: number; sessions: number }
  counts: {
    /** all human prompts: Claude Code plus claude.ai chats */
    prompts: number
    responses: number
    /** the claude.ai share of `prompts` (absent in reports made before chat import existed) */
    chatPrompts?: number
    chatResponses?: number
    chatConversations?: number
    subagentResponses: number
    toolCalls: number
    filesTouched: number
    filesWritten: number
    edits: number
    slashCommands: number
    questions: number
    avgPromptChars: number
  }
  errors: { apiErrors: number; toolErrors: number; retries: number; interrupts: number }
  tokens: { input: number; output: number; cacheRead: number; cacheWrite: number; total: number }
  models: ModelUsage[]
  hours: number[] // prompts per local hour
  weekdays: number[] // prompts per weekday (0 = Sunday)
  heat: number[][] // [weekday][hour] prompts
  lateNightShare: number // prompts between 22:00 and 04:59
  longestSession: { minutes: number; date: string; projectId: string } | null
  projects: ProjectSummary[]
  monthly: { prompts: number[]; minutes: number[]; projects: number[] }
  daily: DayStat[]
  streak: { length: number; start: string | null; end: string | null }
  busiestDay: DayStat | null
  mostActiveMonth: number | null
  languages: Ranked[]
  frameworks: Ranked[]
  tools: Ranked[]
  commands: Ranked[]
  revisions: { id: string; label: string; count: number }[]
}
