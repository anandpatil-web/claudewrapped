import { describe, expect, it } from 'vitest'
import { deflateRawSync, inflateRawSync } from 'node:zlib'
import { Ingestor } from '../ingest'
import { computeReport } from '../report'
import { readChatExport } from '../chats'
import { listZip } from '../zip'

const TZ = 'UTC'
const iso = (h: number, m = 0, day = 10, month = 3, year = 2026) => new Date(Date.UTC(year, month - 1, day, h, m)).toISOString()
const SECRET = 'my secret launch plan for tidepool'

function convo(uuid: string, msgs: [string, 'human' | 'assistant', string][]) {
  return {
    uuid, name: 'A private title', created_at: msgs[0]?.[2], updated_at: msgs[msgs.length - 1]?.[2],
    chat_messages: msgs.map(([id, sender, at], i) => ({
      uuid: id, sender, created_at: at, updated_at: at,
      text: sender === 'human' ? (i === 0 ? SECRET : 'can you make it more minimal?') : 'Sure, here you go.',
      content: [{ type: 'text', text: sender === 'human' ? (i === 0 ? SECRET : 'can you make it more minimal?') : 'Sure, here you go.' }],
      attachments: [], files: [],
    })),
  }
}

const EXPORT = [
  convo('c1', [['m1', 'human', iso(9)], ['m2', 'assistant', iso(9, 1)], ['m3', 'human', iso(9, 5)], ['m4', 'assistant', iso(9, 6)]]),
  convo('c2', [['m5', 'human', iso(23, 0, 11)], ['m6', 'assistant', iso(23, 1, 11)]]),
  convo('c-old', [['m7', 'human', iso(10, 0, 1, 6, 2025)], ['m8', 'assistant', iso(10, 1, 1, 6, 2025)]]),
]

/** Tiny zip writer (deflate) so the reader is tested against real zip bytes. */
function makeZip(files: Record<string, string>): Uint8Array {
  const enc = new TextEncoder()
  const locals: Uint8Array[] = [], centrals: Uint8Array[] = []
  let offset = 0
  for (const [name, text] of Object.entries(files)) {
    const nameB = enc.encode(name), raw = enc.encode(text), comp = new Uint8Array(deflateRawSync(raw))
    const lh = new DataView(new ArrayBuffer(30))
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(8, 8, true)
    lh.setUint32(18, comp.length, true); lh.setUint32(22, raw.length, true); lh.setUint16(26, nameB.length, true)
    const local = new Uint8Array([...new Uint8Array(lh.buffer), ...nameB, ...comp])
    const ch = new DataView(new ArrayBuffer(46))
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(10, 8, true)
    ch.setUint32(20, comp.length, true); ch.setUint32(24, raw.length, true); ch.setUint16(28, nameB.length, true); ch.setUint32(42, offset, true)
    centrals.push(new Uint8Array([...new Uint8Array(ch.buffer), ...nameB]))
    locals.push(local)
    offset += local.length
  }
  const cdSize = centrals.reduce((s, c) => s + c.length, 0)
  const end = new DataView(new ArrayBuffer(22))
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, centrals.length, true); end.setUint16(10, centrals.length, true)
  end.setUint32(12, cdSize, true); end.setUint32(16, offset, true)
  const parts = [...locals, ...centrals, new Uint8Array(end.buffer)]
  const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0))
  let p = 0
  for (const part of parts) { out.set(part, p); p += part.length }
  return out
}
const inflate = async (raw: Uint8Array) => new Uint8Array(inflateRawSync(raw))

function chatOnly(json: unknown, year = 2026) {
  const ing = new Ingestor()
  ing.addChatExport(json)
  return computeReport(ing.finish(), { year, timeZone: TZ, now: new Date('2026-12-01') })
}

describe('claude.ai chat export', () => {
  it('reads conversations.json out of a zip, ignoring other files', async () => {
    const zip = makeZip({ 'users.json': '[]', 'conversations.json': JSON.stringify(EXPORT), 'projects.json': '[]' })
    expect(listZip(zip).map((e) => e.name)).toEqual(['users.json', 'conversations.json', 'projects.json'])
    const lists = await readChatExport(zip, inflate)
    expect(lists).toHaveLength(1)
    expect((lists[0] as any[]).length).toBe(3)
  })

  it('accepts a bare conversations.json and rejects unrelated files', async () => {
    const enc = new TextEncoder()
    expect(await readChatExport(enc.encode(JSON.stringify(EXPORT)), inflate)).toHaveLength(1)
    await expect(readChatExport(enc.encode('{"schema":"x"}'), inflate)).rejects.toThrow(/claude\.ai export/)
    await expect(readChatExport(makeZip({ 'readme.txt': 'hi' }), inflate)).rejects.toThrow(/conversations\.json/)
  })

  it('counts human messages as prompts, replies separately, and filters by year', () => {
    const r = chatOnly(EXPORT)
    expect(r.counts.prompts).toBe(3)
    expect(r.counts.chatPrompts).toBe(3)
    expect(r.counts.chatResponses).toBe(3)
    expect(r.counts.chatConversations).toBe(2)
    expect(r.counts.questions).toBe(1)
    expect(r.time.activeMinutes).toBe(6 + 1) // 09:00–09:06 and 23:00–23:01
    expect(r.time.sessions).toBe(0) // chats are not Claude Code sessions
    expect(r.projects).toHaveLength(0)
    expect(r.longestSession).toBeNull()
    expect(r.lateNightShare).toBeCloseTo(1 / 3)
    expect(r.availableYears).toEqual([2026, 2025])
    expect(chatOnly(EXPORT, 2025).counts.chatPrompts).toBe(1)
  })

  it('dedupes messages when the same export is added twice', () => {
    const ing = new Ingestor()
    ing.addChatExport(EXPORT)
    ing.addChatExport(EXPORT)
    const ds = ing.finish()
    expect(ds.coverage.chat?.duplicateMessages).toBe(8)
    expect(computeReport(ds, { year: 2026, timeZone: TZ }).counts.chatPrompts).toBe(3)
  })

  it('never puts message text or conversation titles in the report', () => {
    const s = JSON.stringify(chatOnly(EXPORT))
    expect(s).not.toContain('secret')
    expect(s).not.toContain('private title')
    expect(s).not.toContain('Sure, here')
  })

  it('merges with Claude Code data without touching its projects', () => {
    const ing = new Ingestor()
    ing.beginFile({ path: 'projects/-Users-me-code-tidepool/s1.jsonl' })
    ing.addLine(JSON.stringify({ type: 'user', uuid: 'u1', timestamp: iso(14), sessionId: 's1', cwd: '/Users/me/code/tidepool', message: { role: 'user', content: 'fix the build' } }))
    ing.addLine(JSON.stringify({ type: 'user', uuid: 'u2', timestamp: iso(14, 10), sessionId: 's1', cwd: '/Users/me/code/tidepool', message: { role: 'user', content: 'thanks' } }))
    ing.addChatExport(EXPORT)
    const r = computeReport(ing.finish(), { year: 2026, timeZone: TZ })
    expect(r.counts.prompts).toBe(5)
    expect(r.counts.chatPrompts).toBe(3)
    expect(r.time.sessions).toBe(1)
    expect(r.projects.map((p) => p.name)).toEqual(['tidepool'])
    expect(r.projects[0].prompts).toBe(2)
    expect(r.time.activeMinutes).toBe(7 + 10)
  })
})
