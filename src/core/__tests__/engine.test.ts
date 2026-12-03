import { describe, expect, it } from 'vitest'
import { Ingestor, commandWord, humanPromptText, ingestTexts, projectKeyFromPath } from '../ingest'
import { activeIntervals, computeReport, longestStreak, parseReport, totalMs, anonymize } from '../report'
import { estimateCost, modelInfo } from '../pricing'
import { classify, oneSentence, peakCopy } from '../derive'
import { demoReport } from '../demo'

const TZ = 'UTC'
const P = 'projects/-Users-me-code-tidepool/s1.jsonl'

let n = 0
const uid = () => `u-${++n}`
const iso = (h: number, m = 0, day = 10, month = 3) => new Date(Date.UTC(2026, month - 1, day, h, m)).toISOString()

function user(text: any, ts: string, extra: any = {}) {
  return { type: 'user', uuid: uid(), timestamp: ts, sessionId: 's1', cwd: '/Users/me/code/tidepool', version: '2.1.0', message: { role: 'user', content: text }, ...extra }
}
function asst(id: string, ts: string, blocks: any[], usage: any = { input_tokens: 10, output_tokens: 100, cache_read_input_tokens: 1000, cache_creation_input_tokens: 200 }, extra: any = {}) {
  return { type: 'assistant', uuid: uid(), timestamp: ts, sessionId: 's1', cwd: '/Users/me/code/tidepool', message: { id, model: 'claude-opus-5-5', role: 'assistant', content: blocks, usage }, ...extra }
}
const jsonl = (rows: any[]) => rows.map((r) => (typeof r === 'string' ? r : JSON.stringify(r))).join('\n')

describe('human prompt detection', () => {
  it('accepts plain strings and text/image arrays', () => {
    expect(humanPromptText(user('make it more minimal', iso(1)))).toBe('make it more minimal')
    expect(humanPromptText(user([{ type: 'image' }], iso(1)))).toBe('[image]')
    expect(humanPromptText(user([{ type: 'text', text: 'hi' }, { type: 'image' }], iso(1)))).toBe('hi')
  })
  it('rejects tool results, meta, sidechain-free synthetic and command output', () => {
    expect(humanPromptText(user([{ type: 'tool_result', tool_use_id: 'x', content: 'ok' }], iso(1)))).toBeNull()
    expect(humanPromptText(user('hello', iso(1), { isMeta: true }))).toBeNull()
    expect(humanPromptText(user('summary', iso(1), { isCompactSummary: true }))).toBeNull()
    expect(humanPromptText(user('<local-command-stdout>done</local-command-stdout>', iso(1)))).toBeNull()
    expect(humanPromptText(user('<task-notification>x</task-notification>', iso(1)))).toBeNull()
    expect(humanPromptText(user('[Request interrupted by user]', iso(1)))).toBeNull()
    expect(humanPromptText(user('done', iso(1), { origin: { kind: 'task-notification' } }))).toBeNull()
    expect(humanPromptText(user('ok', iso(1), { toolUseResult: { stdout: '' } }))).toBeNull()
  })
})

describe('ingestion', () => {
  it('deduplicates streamed assistant blocks by message id, keeping max usage', () => {
    const ds = ingestTexts([{ path: P, text: jsonl([
      user('build a landing page', iso(10)),
      asst('msg_1', iso(10, 1), [{ type: 'thinking' }], { input_tokens: 5, output_tokens: 3, cache_read_input_tokens: 100, cache_creation_input_tokens: 50 }),
      asst('msg_1', iso(10, 1), [{ type: 'text', text: 'ok' }], { input_tokens: 5, output_tokens: 3, cache_read_input_tokens: 100, cache_creation_input_tokens: 50 }),
      asst('msg_1', iso(10, 1), [{ type: 'tool_use', id: 't1', name: 'Write', input: { file_path: '/x/src/App.tsx' } }], { input_tokens: 5, output_tokens: 321, cache_read_input_tokens: 100, cache_creation_input_tokens: 50 }),
    ]) }])
    expect(ds.assistants).toHaveLength(1)
    expect(ds.assistants[0].output).toBe(321)
    expect(ds.assistants[0].input).toBe(5)
    expect(ds.coverage.duplicateAssistantBlocks).toBe(2)
    expect(ds.tools).toHaveLength(1)
    expect(ds.tools[0].ext).toBe('tsx')
  })

  it('removes duplicated transcript files (same uuids)', () => {
    const rows = [user('hello', iso(9)), asst('m1', iso(9, 1), [{ type: 'text', text: 'hi' }])]
    const text = jsonl(rows)
    const ds = ingestTexts([{ path: P, text }, { path: 'projects/-Users-me-code-tidepool/copy.jsonl', text }])
    expect(ds.prompts).toHaveLength(1)
    expect(ds.assistants).toHaveLength(1)
    expect(ds.coverage.duplicateRecords).toBe(2)
  })

  it('survives corrupted lines, missing fields and unknown record types', () => {
    const ds = ingestTexts([{ path: P, text: [
      '{"type":"user", broken json',
      'not json at all',
      JSON.stringify({ type: 'summary', summary: 'x' }),
      JSON.stringify({ type: 'user', message: { content: 'no timestamp, no uuid' } }),
      JSON.stringify({ type: 'assistant', message: { id: 'm9', content: [] } }), // no usage, no model
      JSON.stringify({ type: 'user' }), // no message
      '',
    ].join('\n') }])
    expect(ds.coverage.corruptLines).toBe(2)
    expect(ds.prompts).toHaveLength(1)
    expect(ds.coverage.recordsWithoutTimestamp).toBeGreaterThan(0)
    expect(ds.assistants[0].hasUsage).toBe(false)
    expect(ds.coverage.assistantWithoutUsage).toBe(1)
  })

  it('excludes subagent prompts and synthetic/api-error messages from counts', () => {
    const ds = ingestTexts([{ path: P, text: jsonl([
      user('real prompt', iso(9)),
      user('subagent task', iso(9, 1), { isSidechain: true, agentId: 'a1' }),
      asst('m2', iso(9, 2), [{ type: 'text', text: '' }], { input_tokens: 0, output_tokens: 0 }, { isApiErrorMessage: true }),
      { ...asst('m3', iso(9, 2), []), message: { id: 'm3', model: '<synthetic>', content: [], usage: { input_tokens: 0, output_tokens: 0 } } },
      { type: 'system', subtype: 'api_error', uuid: uid(), timestamp: iso(9, 3), sessionId: 's1', retryAttempt: 2 },
    ]) }])
    expect(ds.prompts).toHaveLength(1)
    expect(ds.assistants).toHaveLength(0)
    expect(ds.errors.apiErrors).toBe(2)
    expect(ds.errors.retries).toBe(1)
  })

  it('counts tool errors once and interrupts separately', () => {
    const ds = ingestTexts([{ path: P, text: jsonl([
      user([{ type: 'tool_result', tool_use_id: 't1', is_error: true, content: 'boom' }], iso(9)),
      user([{ type: 'tool_result', tool_use_id: 't1', is_error: true, content: 'boom' }], iso(9)),
      user('[Request interrupted by user]', iso(9, 1)),
    ]) }])
    expect(ds.errors.toolErrors).toBe(1)
    expect(ds.errors.interrupts).toBe(1)
    expect(ds.prompts).toHaveLength(0)
  })

  it('derives project keys from encoded folders and names from the root cwd', () => {
    expect(projectKeyFromPath('projects/-Users-me-code-app/abc.jsonl')).toBe('-Users-me-code-app')
    expect(projectKeyFromPath('-Users-me-code-app/abc/subagents/agent-1.jsonl')).toBe('-Users-me-code-app')
    const ing = new Ingestor()
    ing.beginFile({ path: 'projects/-Users-me-code-app/abc.jsonl' })
    ing.addRecord({ type: 'user', uuid: 'a', timestamp: iso(1), sessionId: 'x', cwd: '/Users/me/code/app/src', message: { content: 'hi' } })
    ing.addRecord({ type: 'user', uuid: 'b', timestamp: iso(2), sessionId: 'x', cwd: '/Users/me/code/app', message: { content: 'hi' } })
    const ds = ing.finish()
    expect(ds.projects.get('-Users-me-code-app')?.name).toBe('app')
  })

  it('extracts command words', () => {
    expect(commandWord('cd app && npm run dev')).toBe('npm')
    expect(commandWord('FOO=1 node x.js | head')).toBe('node')
    expect(commandWord('/usr/bin/git status')).toBe('git')
  })
})

describe('active time', () => {
  const m = (min: number) => min * 60_000
  it('joins events within the threshold and breaks on longer gaps', () => {
    const iv = activeIntervals([0, m(5), m(10), m(40), m(50)], m(15))
    expect(iv).toEqual([{ start: 0, end: m(10) }, { start: m(40), end: m(50) }])
    expect(totalMs(iv)).toBe(m(20))
  })
  it('merges overlapping parallel sessions instead of double counting', () => {
    const a = [0, m(10), m(20)]
    const b = [m(5), m(15), m(25)]
    expect(totalMs(activeIntervals([...a, ...b], m(15)))).toBe(m(25))
  })
  it('respects a configurable threshold', () => {
    expect(totalMs(activeIntervals([0, m(20)], m(15)))).toBe(0)
    expect(totalMs(activeIntervals([0, m(20)], m(30)))).toBe(m(20))
  })
  it('handles empty and unsorted input', () => {
    expect(activeIntervals([], 1)).toEqual([])
    expect(totalMs(activeIntervals([m(10), 0, m(5)], m(15)))).toBe(m(10))
  })
})

describe('streaks', () => {
  it('finds the longest run of consecutive days across month boundaries', () => {
    expect(longestStreak(['2026-01-30', '2026-01-31', '2026-02-01', '2026-02-03'])).toEqual({ length: 3, start: '2026-01-30', end: '2026-02-01' })
    expect(longestStreak([])).toEqual({ length: 0, start: null, end: null })
  })
})

describe('computeReport', () => {
  const rows = [
    user('fix this bug please', iso(23, 0)),
    asst('a1', iso(23, 5), [{ type: 'tool_use', id: 'e1', name: 'Edit', input: { file_path: '/p/a.py' } }]),
    user('make it more minimal?', iso(23, 10)),
    asst('a2', iso(23, 12), [{ type: 'tool_use', id: 'b1', name: 'Bash', input: { command: 'npx vite build' } }]),
    user('next year', new Date(Date.UTC(2027, 0, 2, 10)).toISOString()),
  ]
  const ds = ingestTexts([{ path: P, text: jsonl(rows) }])
  const r = computeReport(ds, { year: 2026, timeZone: TZ, now: new Date(Date.UTC(2026, 11, 1)) })

  it('filters to the chosen year', () => {
    expect(r.year).toBe(2026)
    expect(r.availableYears).toEqual([2027, 2026])
    expect(r.counts.prompts).toBe(2)
    expect(r.counts.responses).toBe(2)
  })
  it('computes active time, hours and late-night share', () => {
    expect(r.time.activeMinutes).toBe(12)
    expect(r.time.activeDays).toBe(1)
    expect(r.hours[23]).toBe(2)
    expect(r.lateNightShare).toBe(1)
  })
  it('aggregates tokens and models', () => {
    expect(r.tokens.output).toBe(200)
    expect(r.tokens.cacheRead).toBe(2000)
    expect(r.models[0].label).toBe('Opus 5.5')
  })
  it('detects languages, frameworks, revisions and questions', () => {
    expect(r.languages[0].name).toBe('Python')
    expect(r.frameworks.map((f) => f.name)).toContain('Vite')
    expect(r.revisions.map((x) => x.id).sort()).toEqual(['fix', 'minimal'])
    expect(r.counts.questions).toBe(1)
  })
  it('never contains prompt text or file paths', () => {
    const s = JSON.stringify(r)
    expect(s).not.toContain('fix this bug')
    expect(s).not.toContain('/p/a.py')
    expect(s).not.toContain('/Users/me')
  })
  it('round-trips through JSON and validates', () => {
    expect(parseReport(JSON.parse(JSON.stringify(r))).year).toBe(2026)
    expect(() => parseReport({ hello: 1 })).toThrow()
  })
  it('anonymizes project names', () => {
    expect(anonymize(r).projects[0].name).toMatch(/^Project /)
  })
})

describe('empty state', () => {
  it('produces a valid, zeroed report from no data', () => {
    const r = computeReport(ingestTexts([]), { timeZone: TZ, now: new Date(Date.UTC(2026, 5, 1)) })
    expect(r.year).toBe(2026)
    expect(r.counts.prompts).toBe(0)
    expect(r.time.activeMinutes).toBe(0)
    expect(r.longestSession).toBeNull()
    expect(r.busiestDay).toBeNull()
    expect(r.coverage.notes.join(' ')).toMatch(/No human-authored prompts/)
    const a = classify(r)
    expect(a.archetype.id).toBe('explorer')
    expect(oneSentence(r, a.archetype)).toMatch(/just getting started/)
  })
})

describe('pricing', () => {
  it('maps model ids to labels and prices', () => {
    expect(modelInfo('claude-opus-5-5').label).toBe('Opus 5.5')
    expect(modelInfo('claude-opus-5').label).toBe('Opus 5')
    expect(modelInfo('claude-haiku-4-5-20251001').label).toBe('Haiku 4.5')
    expect(modelInfo('gpt-x').family).toBe('Other')
  })
  it('computes API-equivalent cost with cache multipliers', () => {
    const c = estimateCost([{ model: 'claude-opus-5-5', label: 'Opus 5.5', input: 1e6, output: 1e6, cacheRead: 1e6, cacheWrite5m: 1e6, cacheWrite1h: 1e6 }])
    // 4 + 20 + 0.2 + 5 + 8
    expect(c.total).toBeCloseTo(37.2, 5)
    expect(c.pricedShare).toBe(1)
  })
  it('excludes unpriced models and reports them', () => {
    const c = estimateCost([{ model: 'mystery', label: 'mystery', input: 10, output: 10, cacheRead: 0, cacheWrite5m: 0, cacheWrite1h: 0 }])
    expect(c.total).toBe(0)
    expect(c.unpricedModels).toEqual(['mystery'])
  })
})

describe('derive', () => {
  it('adapts peak-hour copy', () => {
    expect(peakCopy(1).headline).toMatch(/sleeping/)
    expect(peakCopy(14).headline).not.toMatch(/sleeping/)
  })
  it('is deterministic for the demo', () => {
    const a = demoReport()
    const b = demoReport()
    expect(a.counts).toEqual(b.counts)
    expect(classify(a).archetype.id).toBe(classify(b).archetype.id)
    expect(a.source).toBe('demo')
    expect(a.counts.prompts).toBeGreaterThan(1000)
    expect(a.streak.length).toBeGreaterThanOrEqual(30)
  })
})
