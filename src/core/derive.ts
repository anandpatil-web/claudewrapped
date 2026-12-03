/**
 * Derived storytelling values: archetype classification, adaptive copy and the one-sentence summary.
 * Everything here is deterministic and rule based — same report in, same story out.
 */
import type { WrappedReport } from './types'

export type ArchetypeId =
  | 'prototyper' | 'midnight' | 'perfectionist' | 'architect'
  | 'detective' | 'explorer' | 'automation' | 'deepfocus'

export interface Archetype {
  id: ArchetypeId
  name: string
  tagline: string
  description: string
  palette: [string, string, string, string] // bg, ink, accent, accent2
}

export const ARCHETYPES: Record<ArchetypeId, Archetype> = {
  prototyper: {
    id: 'prototyper', name: 'The Serial Prototyper', tagline: 'Ten ideas before lunch.',
    description: 'You spread your energy across many projects, starting things fast and letting the strongest ones pull you back.',
    palette: ['#FF5B2E', '#1A0B05', '#FFE14D', '#FFFFFF'],
  },
  midnight: {
    id: 'midnight', name: 'The Midnight Builder', tagline: 'Your best commits have no witnesses.',
    description: 'A big share of your prompts landed after 10pm. When the notifications stopped, you started.',
    palette: ['#0B0B2B', '#EDE7FF', '#7C5CFF', '#FFD66B'],
  },
  perfectionist: {
    id: 'perfectionist', name: 'The Perfectionist', tagline: 'Good is a first draft.',
    description: 'You came back to refine, simplify and polish more than most. “Make it better” is your love language.',
    palette: ['#F4EFE6', '#14110D', '#E2412E', '#1F4BFF'],
  },
  architect: {
    id: 'architect', name: 'The Architect', tagline: 'Measure twice, prompt once.',
    description: 'Long, structured prompts, plans before code and a steady pattern of writing new files from scratch.',
    palette: ['#D9E4DD', '#0F1A14', '#1E6B4F', '#F25C3B'],
  },
  detective: {
    id: 'detective', name: 'The Debugging Detective', tagline: 'Every stack trace is a clue.',
    description: 'Bugs, errors and “why is this broken” showed up again and again — and you chased every one of them.',
    palette: ['#101010', '#F2F2F2', '#C6FF3D', '#FF3D7F'],
  },
  explorer: {
    id: 'explorer', name: 'The Curious Explorer', tagline: 'Asking is a superpower.',
    description: 'You asked a lot of questions, read a lot of code and used Claude as a guide as much as a builder.',
    palette: ['#0E3B43', '#F7F1E3', '#FFB347', '#6FE3C1'],
  },
  automation: {
    id: 'automation', name: 'The Automation Addict', tagline: 'Why do it once when a tool can do it forever?',
    description: 'Your sessions were dense with tool calls — shells, browsers and connectors working in long chains.',
    palette: ['#1B1F3B', '#E8ECFF', '#00E0FF', '#FF6AD5'],
  },
  deepfocus: {
    id: 'deepfocus', name: 'The Deep Focus Builder', tagline: 'One problem. All the way down.',
    description: 'Long uninterrupted sessions concentrated on a few projects. You go deep, not wide.',
    palette: ['#2B0F1A', '#FCE9E2', '#FF7A59', '#9EE6FF'],
  },
}

export interface ArchetypeResult {
  archetype: Archetype
  scores: { id: ArchetypeId; score: number; reason: string }[]
  stats: { label: string; value: string }[]
}

const clamp = (x: number) => Math.max(0, Math.min(1, x))

export function revisionShare(r: WrappedReport, ids: string[]) {
  if (!r.counts.prompts) return 0
  const total = r.revisions.filter((x) => ids.includes(x.id)).reduce((s, x) => s + x.count, 0)
  return total / r.counts.prompts
}

function toolCount(r: WrappedReport, names: string[]) {
  return r.tools.filter((t) => names.includes(t.name)).reduce((s, t) => s + t.count, 0)
}

/**
 * Transparent rule-based classification. Each archetype gets a 0–1 score from simple ratios; the highest wins
 * (ties broken by declaration order). The scores are shown in the methodology panel.
 */
export function classify(r: WrappedReport): ArchetypeResult {
  const P = Math.max(1, r.counts.prompts)
  const hours = r.time.activeMinutes / 60
  const topShare = r.projects.length ? r.projects[0].activeMinutes / Math.max(1, r.time.activeMinutes) : 0
  const projectsPerMonth = r.projects.length / Math.max(1, r.monthly.minutes.filter((m) => m > 0).length)
  const fixShare = revisionShare(r, ['fix'])
  const polishShare = revisionShare(r, ['better', 'minimal', 'nudge', 'animate'])
  const qShare = r.counts.questions / P
  const toolsPerPrompt = r.counts.toolCalls / P
  const readSearch = toolCount(r, ['Read', 'Grep', 'Glob', 'WebSearch', 'WebFetch'])
  const writes = toolCount(r, ['Write'])
  const planning = toolCount(r, ['TodoWrite', 'ExitPlanMode', 'EnterPlanMode', 'Task list'])
  const longest = (r.longestSession?.minutes ?? 0) / 60

  const scores: ArchetypeResult['scores'] = [
    { id: 'midnight', score: clamp(r.lateNightShare / 0.3), reason: `${pct(r.lateNightShare)} of prompts between 22:00 and 05:00 (full marks at 30%)` },
    { id: 'prototyper', score: clamp(projectsPerMonth / 6) * clamp(1.2 - topShare), reason: `${projectsPerMonth.toFixed(1)} projects per active month, top project ${pct(topShare)} of time` },
    { id: 'perfectionist', score: clamp(polishShare / 0.25), reason: `${pct(polishShare)} of prompts ask to refine, simplify or polish (full marks at 25%)` },
    { id: 'detective', score: clamp(fixShare / 0.2), reason: `${pct(fixShare)} of prompts mention bugs, errors or fixes (full marks at 20%)` },
    { id: 'explorer', score: clamp(qShare / 0.35) * 0.7 + clamp(readSearch / Math.max(1, r.counts.toolCalls) / 0.4) * 0.3, reason: `${pct(qShare)} of prompts are questions; ${pct(readSearch / Math.max(1, r.counts.toolCalls))} of tool calls read or search` },
    { id: 'automation', score: clamp(toolsPerPrompt / 25), reason: `${toolsPerPrompt.toFixed(1)} tool calls per prompt (full marks at 25)` },
    { id: 'architect', score: clamp(r.counts.avgPromptChars / 1200) * 0.6 + clamp((writes + planning) / Math.max(1, r.counts.toolCalls) / 0.15) * 0.4, reason: `${r.counts.avgPromptChars} characters per prompt on average; ${writes + planning} new-file and planning steps` },
    { id: 'deepfocus', score: clamp(longest / 5) * 0.5 + clamp(topShare / 0.6) * 0.5, reason: `longest session ${longest.toFixed(1)} h; top project holds ${pct(topShare)} of active time` },
  ]
  const order: ArchetypeId[] = ['midnight', 'prototyper', 'perfectionist', 'detective', 'explorer', 'automation', 'architect', 'deepfocus']
  const best = [...scores].sort((a, b) => b.score - a.score || order.indexOf(a.id) - order.indexOf(b.id))[0]
  const id = r.counts.prompts === 0 && hours === 0 ? 'explorer' : best.id
  return { archetype: ARCHETYPES[id], scores: scores.sort((a, b) => b.score - a.score), stats: statsFor(id, r) }
}

function statsFor(id: ArchetypeId, r: WrappedReport): { label: string; value: string }[] {
  const P = Math.max(1, r.counts.prompts)
  const top = r.projects[0]
  const peakHour = r.hours.indexOf(Math.max(...r.hours))
  const fix = r.revisions.find((x) => x.id === 'fix')?.count ?? 0
  const map: Record<ArchetypeId, { label: string; value: string }[]> = {
    midnight: [
      { label: 'prompts after 10pm', value: pct(r.lateNightShare) },
      { label: 'peak hour', value: hourLabel(peakHour) },
      { label: 'late-night prompts', value: fmtInt(Math.round(r.lateNightShare * r.counts.prompts)) },
    ],
    prototyper: [
      { label: 'projects explored', value: fmtInt(r.projects.length) },
      { label: 'busiest month, projects', value: fmtInt(Math.max(0, ...r.monthly.projects)) },
      { label: 'sessions started', value: fmtInt(r.time.sessions) },
    ],
    perfectionist: [
      { label: 'refinement requests', value: fmtInt(r.revisions.filter((x) => ['better', 'minimal', 'nudge', 'animate'].includes(x.id)).reduce((s, x) => s + x.count, 0)) },
      { label: 'file edits', value: fmtInt(r.counts.edits) },
      { label: 'edits per file', value: r.counts.filesTouched ? (r.counts.edits / r.counts.filesTouched).toFixed(1) : '—' },
    ],
    architect: [
      { label: 'avg prompt length', value: `${fmtInt(r.counts.avgPromptChars)} chars` },
      { label: 'files written', value: fmtInt(r.counts.filesWritten) },
      { label: 'files touched', value: fmtInt(r.counts.filesTouched) },
    ],
    detective: [
      { label: 'bug-hunting prompts', value: fmtInt(fix) },
      { label: 'share of prompts', value: pct(fix / P) },
      { label: 'tool errors survived', value: fmtInt(r.errors.toolErrors) },
    ],
    explorer: [
      { label: 'questions asked', value: fmtInt(r.counts.questions) },
      { label: 'share of prompts', value: pct(r.counts.questions / P) },
      { label: 'projects visited', value: fmtInt(r.projects.length) },
    ],
    automation: [
      { label: 'tool calls', value: fmtInt(r.counts.toolCalls) },
      { label: 'per prompt', value: (r.counts.toolCalls / P).toFixed(1) },
      { label: 'favourite tool', value: r.tools[0]?.name ?? '—' },
    ],
    deepfocus: [
      { label: 'longest session', value: durationLabel(r.longestSession?.minutes ?? 0) },
      { label: 'top project share', value: top ? pct(top.activeMinutes / Math.max(1, r.time.activeMinutes)) : '—' },
      { label: 'longest streak', value: `${r.streak.length} days` },
    ],
  }
  return map[id]
}

// ---------- adaptive copy ----------

export function peakCopy(hour: number): { headline: string; sub: string } {
  if (hour >= 22 || hour < 5) return { headline: 'The world was sleeping. You were building.', sub: 'Your most active hour was deep in the night.' }
  if (hour < 9) return { headline: 'First light, first prompt.', sub: 'You did your best work before most people found their coffee.' }
  if (hour < 12) return { headline: 'Morning momentum.', sub: 'Fresh brain, fresh context window.' }
  if (hour < 17) return { headline: 'Prime time, all the time.', sub: 'You built in broad daylight.' }
  return { headline: 'After hours, on purpose.', sub: 'When the day job ended, the real one began.' }
}

export function oneSentence(r: WrappedReport, a: Archetype): string {
  const hrs = Math.round(r.time.activeMinutes / 60)
  const proj = r.projects.length
  const when =
    r.lateNightShare >= 0.2 ? 'refining ideas after midnight' :
    (r.hours.indexOf(Math.max(...r.hours)) < 10 ? 'catching ideas at first light' : 'building through the long afternoons')
  const verb: Record<ArchetypeId, string> = {
    prototyper: 'starting more things than any sane person should',
    midnight: 'trading sleep for shipped ideas',
    perfectionist: 'polishing every pixel twice',
    architect: 'drawing the blueprint before laying a brick',
    detective: 'hunting bugs down to their last hiding place',
    explorer: 'asking the questions that opened new doors',
    automation: 'teaching your tools to do the boring parts',
    deepfocus: 'going all the way down on the problems that mattered',
  }
  if (!r.counts.prompts && !hrs) return 'Your story with Claude is just getting started. Next year, there will be more to tell.'
  const hoursPart = hrs >= 1 ? `${fmtInt(hrs)} hours` : `${r.time.activeMinutes} minutes`
  const projPart = proj === 1 ? 'one project' : `${fmtInt(proj)} projects`
  return `You spent ${hoursPart} exploring ${projPart}, ${when}, ${verb[a.id]} and turning your curiosity into code.`
}

// ---------- formatting ----------

export function fmtInt(n: number) {
  return Math.round(n).toLocaleString('en-US')
}

export function fmtCompact(n: number) {
  if (n >= 1e9) return `${(n / 1e9).toFixed(n >= 1e10 ? 0 : 1)}B`
  if (n >= 1e6) return `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M`
  if (n >= 1e4) return `${(n / 1e3).toFixed(0)}K`
  return fmtInt(n)
}

export function pct(x: number) {
  if (!Number.isFinite(x)) return '0%'
  return `${Math.round(x * 100)}%`
}

export function hourLabel(h: number) {
  if (h < 0) return '—'
  const am = h < 12
  const hh = h % 12 === 0 ? 12 : h % 12
  return `${hh}${am ? 'am' : 'pm'}`
}

export function durationLabel(min: number) {
  if (min < 60) return `${Math.round(min)} min`
  const h = Math.floor(min / 60)
  const m = Math.round(min % 60)
  return m ? `${h}h ${m}m` : `${h}h`
}

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export function dateLabel(t: number | string | null, tz?: string, opts: Intl.DateTimeFormatOptions = { month: 'long', day: 'numeric' }) {
  if (t === null) return '—'
  const d = typeof t === 'string' ? new Date(`${t}T12:00:00`) : new Date(t)
  return new Intl.DateTimeFormat('en-US', { ...opts, timeZone: typeof t === 'string' ? undefined : tz }).format(d)
}

/** Methodology: ~0.75 words per token, ~90,000 words per novel. */
export const WORDS_PER_TOKEN = 0.75
export const WORDS_PER_NOVEL = 90_000
export function novelsFromTokens(tokens: number) {
  return (tokens * WORDS_PER_TOKEN) / WORDS_PER_NOVEL
}
