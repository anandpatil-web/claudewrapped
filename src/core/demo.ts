/**
 * Synthetic demo dataset. Deterministic (seeded) so every visitor sees the same believable year.
 * It is generated as a raw Dataset and pushed through the exact same metric engine as real data.
 */
import type { Dataset, ToolEvent } from './types'
import { computeReport } from './report'
import { REVISIONS } from './taxonomy'

function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const PROJECTS = [
  'tidepool', 'orbit-ui', 'pocket-synth', 'field-notes', 'paper-planes', 'loomwork', 'night-market', 'glyph-lab',
  'saltwater-api', 'kiln', 'mosaic-cms', 'hearth', 'quiet-hours', 'lumen-cli', 'bento-board', 'driftwood',
  'atlas-maps', 'small-wins', 'echo-chamber', 'patchbay', 'sundial', 'grain-studio', 'tinyform', 'wavelength',
  'crumbs', 'portal-kit', 'reverb', 'cartograph', 'moss-blog', 'starling',
]
const EXTS = ['tsx', 'tsx', 'tsx', 'ts', 'ts', 'ts', 'css', 'py', 'py', 'glsl', 'md', 'json', 'swift', 'go', 'rs', 'html']
const CMDS = ['npm', 'npm', 'npm', 'git', 'git', 'node', 'python3', 'ls', 'npx', 'curl', 'docker', 'pytest']
const TOOLS: [string, ToolEvent['kind'], number][] = [
  ['Bash', 'bash', 30], ['Edit', 'edit', 22], ['Read', 'read', 20], ['Write', 'write', 7], ['Grep', 'search', 6],
  ['Glob', 'search', 3], ['TodoWrite', 'plan', 3], ['WebFetch', 'web', 2], ['WebSearch', 'web', 2],
  ['mcp__Claude_Browser__computer', 'mcp', 4], ['Task', 'agent', 1],
]
const MODELS: [string, number][] = [
  ['claude-opus-5-5', 38], ['claude-sonnet-5-5', 26], ['claude-opus-5', 14], ['claude-fable-5-1', 8], ['claude-haiku-4-5-20251001', 9], ['claude-sonnet-5', 5],
]

function pick<T>(r: () => number, weighted: [T, number][]): T {
  const total = weighted.reduce((s, [, w]) => s + w, 0)
  let x = r() * total
  for (const [v, w] of weighted) if ((x -= w) <= 0) return v
  return weighted[weighted.length - 1][0]
}

export function demoDataset(year = 2026): Dataset {
  const r = rng(20261203)
  const ds: Dataset = {
    prompts: [], assistants: [], tools: [], activity: new Map(), sessionProject: new Map(), projects: new Map(),
    errors: { apiErrors: 41, toolErrors: 0, retries: 29, interrupts: 0 },
    frameworks: new Map([['React', 812], ['Vite', 344], ['Tailwind CSS', 296], ['Three.js', 188], ['GSAP', 141], ['Next.js', 120], ['Vitest', 88], ['FastAPI', 52], ['Docker', 37]]),
    coverage: {
      files: 412, bytes: 486_000_000, lines: 0, parsedRecords: 0, corruptLines: 3, duplicateRecords: 118, duplicateAssistantBlocks: 0,
      skippedRecords: 0, recordsWithoutTimestamp: 0, assistantWithoutUsage: 0, versions: ['2.0.14', '2.1.98', '2.1.334'], entrypoints: ['claude-desktop', 'cli'],
      firstTimestamp: null, lastTimestamp: null,
    },
  }
  PROJECTS.forEach((name) => ds.projects.set(name, { key: name, name }))
  // project popularity: a few big ones, a long tail
  const projWeights: [string, number][] = PROJECTS.map((p, i) => [p, Math.pow(0.82, i) * 10 + 0.3])

  let msgId = 0
  let sess = 0
  const start = new Date(year, 0, 9).getTime()
  const end = new Date(year, 11, 2).getTime()
  for (let day = start; day < end; day += 86_400_000) {
    const d = new Date(day)
    const month = d.getMonth()
    const weekend = d.getDay() === 0 || d.getDay() === 6
    // seasonality: ramps through the year, slump in August, big push in Oct/Nov
    const season = [0.45, 0.5, 0.6, 0.65, 0.7, 0.75, 0.72, 0.4, 0.8, 0.95, 1, 0.9][month]
    // an intentional 41-day streak in Oct–Nov
    const inStreak = month === 9 && d.getDate() >= 6 || month === 10 && d.getDate() <= 15
    if (!inStreak && r() > season * (weekend ? 0.55 : 0.85)) continue
    const nSessions = 1 + Math.floor(r() * (inStreak ? 3 : 2.4))
    for (let s = 0; s < nSessions; s++) {
      const session = `demo-${++sess}`
      const project = pick(r, projWeights)
      ds.sessionProject.set(session, project)
      // start hour skewed late: lots of evening + night work
      const startHour = pick(r, [[9, 2], [10, 3], [11, 3], [13, 3], [14, 4], [15, 3], [16, 3], [19, 4], [20, 6], [21, 9], [22, 12], [23, 9], [0, 5], [1, 3]])
      let t = day + startHour * 3_600_000 + Math.floor(r() * 50) * 60_000
      const act: number[] = []
      const nPrompts = 2 + Math.floor(r() * (r() < 0.12 ? 38 : 12))
      for (let i = 0; i < nPrompts; i++) {
        let cats = 0
        REVISIONS.forEach((rv, ci) => {
          const base: Record<string, number> = { fix: 0.17, better: 0.09, minimal: 0.06, another: 0.035, prod: 0.03, animate: 0.07, faster: 0.025, responsive: 0.04, undo: 0.02, explain: 0.05, test: 0.03, nudge: 0.08 }
          if (r() < (base[rv.id] ?? 0)) cats |= 1 << ci
        })
        const question = r() < 0.22
        ds.prompts.push({ t, session, project, cats, len: 60 + Math.floor(r() * r() * 1400), question, command: r() < 0.03 })
        act.push(t)
        const nReplies = 2 + Math.floor(r() * 9)
        for (let k = 0; k < nReplies; k++) {
          t += 8_000 + Math.floor(r() * 70_000)
          const model = pick(r, MODELS)
          const sidechain = r() < 0.08
          ds.assistants.push({
            id: `m${++msgId}`, t, session, project, model,
            input: 2 + Math.floor(r() * 40), output: 40 + Math.floor(r() * r() * 2600),
            cacheRead: 18_000 + Math.floor(r() * 90_000), cacheWrite5m: Math.floor(r() * r() * 9000), cacheWrite1h: Math.floor(r() * r() * 4000),
            cacheSplitKnown: true, sidechain, hasUsage: true,
          })
          act.push(t)
          if (r() < 0.78) {
            const [name, kind] = pick(r, TOOLS.map(([n, k, w]) => [[n, k] as [string, ToolEvent['kind']], w]))
            const ev: ToolEvent = { t, name, project, kind }
            if (kind === 'edit' || kind === 'write' || kind === 'read') {
              ev.ext = EXTS[Math.floor(r() * EXTS.length)]
              if (kind !== 'read') ev.fileKey = `${project}/f${Math.floor(r() * 60)}.${ev.ext}`
            }
            if (kind === 'bash') ev.cmd = CMDS[Math.floor(r() * CMDS.length)]
            ds.tools.push(ev)
            if (r() < 0.04) ds.errors.toolErrors++
          }
        }
        // think time before the next prompt; occasionally a long break that ends the active streak
        t += (r() < 0.1 ? 25 : 1) * (40_000 + Math.floor(r() * 240_000))
      }
      ds.activity.set(session, act)
    }
  }
  ds.coverage.parsedRecords = ds.prompts.length + ds.assistants.length * 2
  ds.coverage.lines = ds.coverage.parsedRecords * 3
  ds.coverage.firstTimestamp = ds.prompts[0]?.t ?? null
  ds.coverage.lastTimestamp = ds.prompts[ds.prompts.length - 1]?.t ?? null
  return ds
}

export function demoReport() {
  return computeReport(demoDataset(2026), { year: 2026, source: 'demo', now: new Date(2026, 11, 3) })
}
