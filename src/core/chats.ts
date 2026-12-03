/**
 * claude.ai data export loading (Settings → Privacy → Export data, delivered as a .zip by email).
 * The zip holds `conversations.json` (plus users/projects files we ignore). Returns the parsed
 * conversation arrays; the Ingestor classifies and discards the text.
 */
import { isZip, listZip, readZipEntry, type Inflate } from './zip'

const CONVERSATIONS = /(^|\/)conversations[^/]*\.json$/i

export function looksLikeChatExport(name: string) {
  const n = name.toLowerCase()
  return n.endsWith('.zip') || CONVERSATIONS.test(n)
}

export async function readChatExport(bytes: Uint8Array, inflate: Inflate): Promise<unknown[]> {
  const dec = new TextDecoder()
  const parse = (u8: Uint8Array) => {
    const json = JSON.parse(dec.decode(u8))
    if (!Array.isArray(json) || (json.length && !json.some((c: any) => Array.isArray(c?.chat_messages))))
      throw new Error('That file does not look like a claude.ai export (expected a list of conversations).')
    return json
  }
  if (!isZip(bytes)) return [parse(bytes)]
  const entries = listZip(bytes).filter((e) => CONVERSATIONS.test(e.name) && !e.name.startsWith('__MACOSX'))
  if (!entries.length) throw new Error('No conversations.json inside that zip. Is it the claude.ai data export?')
  const out: unknown[] = []
  for (const e of entries) out.push(parse(await readZipEntry(bytes, e, inflate)))
  return out
}
