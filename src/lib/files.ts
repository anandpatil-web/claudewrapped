/** Collect transcript files from a folder picker, file picker or drag & drop — all local, nothing uploaded. */
export interface PickedFile { file: File; path: string }

export function fromFileList(list: FileList | File[]): PickedFile[] {
  return Array.from(list).map((f) => ({ file: f, path: (f as any).webkitRelativePath || f.name }))
}

export async function fromDataTransfer(dt: DataTransfer): Promise<PickedFile[]> {
  const out: PickedFile[] = []
  const entries = Array.from(dt.items).map((i) => (i as any).webkitGetAsEntry?.()).filter(Boolean)
  if (!entries.length) return fromFileList(dt.files)
  const walk = async (entry: any, prefix: string): Promise<void> => {
    if (entry.isFile) {
      const file: File = await new Promise((res, rej) => entry.file(res, rej))
      out.push({ file, path: prefix + entry.name })
    } else if (entry.isDirectory) {
      const reader = entry.createReader()
      for (;;) {
        const batch: any[] = await new Promise((res, rej) => reader.readEntries(res, rej))
        if (!batch.length) break
        for (const child of batch) await walk(child, `${prefix}${entry.name}/`)
      }
    }
  }
  for (const e of entries) await walk(e, '')
  return out
}

export function splitPicked(files: PickedFile[]) {
  return {
    transcripts: files.filter((f) => f.path.toLowerCase().endsWith('.jsonl')),
    reports: files.filter((f) => f.path.toLowerCase().endsWith('.json')),
  }
}
