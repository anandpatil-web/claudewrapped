/// <reference lib="webworker" />
/**
 * Parses Claude Code transcripts off the main thread. Files are streamed line by line; raw text
 * never leaves this worker — only aggregated reports are posted back.
 */
import { Ingestor } from '../core/ingest'
import { computeReport, yearsIn } from '../core/report'
import type { Dataset } from '../core/types'

export type WorkerIn =
  | { type: 'parse'; files: { file: File; path: string }[] }
  | { type: 'report'; year?: number; threshold: number; timeZone: string }

export type WorkerOut =
  | { type: 'progress'; phase: 'scan' | 'read' | 'tokens' | 'patterns' | 'connect'; filesDone: number; filesTotal: number; bytesDone: number; bytesTotal: number; records: number; prompts: number }
  | { type: 'parsed'; years: { year: number; prompts: number; events: number }[]; files: number; records: number }
  | { type: 'report'; report: ReturnType<typeof computeReport> }
  | { type: 'error'; message: string }

let dataset: Dataset | null = null
const post = (m: WorkerOut) => (self as unknown as Worker).postMessage(m)

async function parse(files: { file: File; path: string }[]) {
  const ing = new Ingestor()
  const bytesTotal = files.reduce((s, f) => s + f.file.size, 0)
  let bytesDone = 0, filesDone = 0, last = 0
  const progress = (phase: 'scan' | 'read' | 'tokens' | 'patterns' | 'connect', force = false) => {
    const now = performance.now()
    if (!force && now - last < 80) return
    last = now
    post({ type: 'progress', phase, filesDone, filesTotal: files.length, bytesDone, bytesTotal, records: ing.ds.coverage.parsedRecords, prompts: ing.ds.prompts.length })
  }
  progress('scan', true)
  for (const { file, path } of files) {
    ing.beginFile({ path }, file.size)
    const reader = file.stream().pipeThrough(new TextDecoderStream()).getReader()
    let buf = ''
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      buf += value
      bytesDone += value.length
      let i: number
      while ((i = buf.indexOf('\n')) >= 0) {
        ing.addLine(buf.slice(0, i))
        buf = buf.slice(i + 1)
      }
      progress('read')
    }
    if (buf) ing.addLine(buf)
    filesDone++
    progress('read')
  }
  bytesDone = bytesTotal
  progress('tokens', true)
  dataset = ing.finish()
  progress('patterns', true)
  const years = yearsIn(dataset)
  progress('connect', true)
  post({ type: 'parsed', years, files: files.length, records: dataset.coverage.parsedRecords })
}

self.onmessage = async (e: MessageEvent<WorkerIn>) => {
  try {
    if (e.data.type === 'parse') await parse(e.data.files)
    else if (e.data.type === 'report') {
      if (!dataset) throw new Error('Nothing imported yet.')
      post({ type: 'report', report: computeReport(dataset, { year: e.data.year, inactivityMinutes: e.data.threshold, timeZone: e.data.timeZone, source: 'browser' }) })
    }
  } catch (err) {
    post({ type: 'error', message: err instanceof Error ? err.message : String(err) })
  }
}
