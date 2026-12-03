/**
 * Minimal, dependency-free ZIP reader: just enough to pull `conversations.json` out of a
 * claude.ai data export. Reads the central directory (ZIP64 aware), supports stored and
 * deflated entries. Inflating is injected so the same code runs in the browser
 * (DecompressionStream) and in Node (zlib).
 */
export type Inflate = (raw: Uint8Array) => Promise<Uint8Array>

export interface ZipEntry { name: string; method: number; compressedSize: number; size: number; offset: number }

export function isZip(buf: Uint8Array) {
  return buf.length >= 4 && buf[0] === 0x50 && buf[1] === 0x4b && (buf[2] === 3 || buf[2] === 5) && (buf[3] === 4 || buf[3] === 6)
}

export function listZip(buf: Uint8Array): ZipEntry[] {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength)
  // end of central directory: last 22..65557 bytes
  let eocd = -1
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break }
  }
  if (eocd < 0) throw new Error('This zip file looks damaged (no central directory).')
  let count = dv.getUint16(eocd + 10, true)
  let cdOffset = dv.getUint32(eocd + 16, true)
  if (cdOffset === 0xffffffff || count === 0xffff) {
    const loc = eocd - 20
    if (loc >= 0 && dv.getUint32(loc, true) === 0x07064b50) {
      const z64 = Number(dv.getBigUint64(loc + 8, true))
      if (dv.getUint32(z64, true) === 0x06064b50) {
        count = Number(dv.getBigUint64(z64 + 32, true))
        cdOffset = Number(dv.getBigUint64(z64 + 48, true))
      }
    }
  }
  const out: ZipEntry[] = []
  const dec = new TextDecoder()
  let p = cdOffset
  for (let n = 0; n < count && p + 46 <= buf.length; n++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break
    const method = dv.getUint16(p + 10, true)
    let compressedSize = dv.getUint32(p + 20, true)
    let size = dv.getUint32(p + 24, true)
    const nameLen = dv.getUint16(p + 28, true), extraLen = dv.getUint16(p + 30, true), commentLen = dv.getUint16(p + 32, true)
    let offset = dv.getUint32(p + 42, true)
    const name = dec.decode(buf.subarray(p + 46, p + 46 + nameLen))
    // ZIP64 extended information extra field
    let e = p + 46 + nameLen
    const end = e + extraLen
    while (e + 4 <= end) {
      const id = dv.getUint16(e, true), len = dv.getUint16(e + 2, true)
      if (id === 0x0001) {
        let q = e + 4
        if (size === 0xffffffff) { size = Number(dv.getBigUint64(q, true)); q += 8 }
        if (compressedSize === 0xffffffff) { compressedSize = Number(dv.getBigUint64(q, true)); q += 8 }
        if (offset === 0xffffffff) { offset = Number(dv.getBigUint64(q, true)) }
      }
      e += 4 + len
    }
    out.push({ name, method, compressedSize, size, offset })
    p = end + commentLen
  }
  return out
}

export async function readZipEntry(buf: Uint8Array, entry: ZipEntry, inflate: Inflate): Promise<Uint8Array> {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength)
  const h = entry.offset
  if (dv.getUint32(h, true) !== 0x04034b50) throw new Error(`Damaged zip entry: ${entry.name}`)
  const start = h + 30 + dv.getUint16(h + 26, true) + dv.getUint16(h + 28, true)
  const raw = buf.subarray(start, start + entry.compressedSize)
  if (entry.method === 0) return raw
  if (entry.method === 8) return inflate(raw)
  throw new Error(`Unsupported zip compression (method ${entry.method}) for ${entry.name}`)
}

/** Browser inflate via the built-in DecompressionStream. */
export const browserInflate: Inflate = async (raw) => {
  const ds = new DecompressionStream('deflate-raw')
  const stream = new Blob([raw as BlobPart]).stream().pipeThrough(ds)
  return new Uint8Array(await new Response(stream).arrayBuffer())
}
