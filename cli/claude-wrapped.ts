#!/usr/bin/env node
/**
 * claude-wrapped — local CLI importer.
 *
 * Scans ~/.claude/projects (read-only), aggregates everything locally and writes a sanitised
 * report JSON you can drop into the Claude Wrapped web app. The report contains counts only:
 * no prompt text, code, tool output, environment variables or file paths.
 *
 *   npx https://claudewrapped-beige.vercel.app/cli/claude-wrapped.tgz --year 2026
 *   (or, inside the repo: npm run wrapped -- --year 2026)
 *
 *   Options: [--dir ~/.claude/projects] [--chats claude-export.zip] [--year 2026] [--out report.json] [--threshold 15] [--anonymize]
 */
import { createReadStream, existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { inflateRawSync } from 'node:zlib'
import { homedir } from 'node:os'
import { join, relative, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { Ingestor } from '../src/core/ingest'
import { anonymize, computeReport } from '../src/core/report'
import { readChatExport } from '../src/core/chats'
import { classify, durationLabel, fmtCompact, fmtInt } from '../src/core/derive'

const SITE = 'https://claudewrapped-beige.vercel.app'

function args() {
  const a = process.argv.slice(2)
  const get = (k: string) => {
    const i = a.indexOf(k)
    return i >= 0 ? a[i + 1] : undefined
  }
  if (a.includes('--help') || a.includes('-h')) {
    console.log(`claude-wrapped — build a private Claude Wrapped report from local Claude Code transcripts

Options
  --dir <path>        Claude projects folder (default: ~/.claude/projects)
  --chats <file>      Also include a claude.ai data export (.zip or conversations.json)
  --year <yyyy>       Year to wrap (default: current year, or latest year with data)
  --out <file>        Output file (default: ~/Downloads/claude-wrapped-report-<year>.json,
                      or the current folder if there is no Downloads folder)
  --threshold <min>   Inactivity threshold for active-time estimates (default: 15)
  --anonymize         Replace project names with aliases (Project A, Project B…)
`)
    process.exit(0)
  }
  const dir = get('--dir')?.replace(/^~(?=$|\/)/, homedir()) ?? join(homedir(), '.claude', 'projects')
  const chats = get('--chats')?.replace(/^~(?=$|\/)/, homedir())
  return {
    dir: resolve(dir),
    chats: chats ? resolve(chats) : undefined,
    year: get('--year') ? Number(get('--year')) : undefined,
    out: get('--out')?.replace(/^~(?=$|\/)/, homedir()),
    threshold: get('--threshold') ? Number(get('--threshold')) : 15,
    anonymize: a.includes('--anonymize'),
  }
}

function walk(dir: string, out: string[] = []): string[] {
  let entries
  try {
    entries = readdirSync(dir, { withFileTypes: true })
  } catch {
    return out
  }
  for (const e of entries) {
    const p = join(dir, e.name)
    if (e.isDirectory()) walk(p, out)
    else if (e.isFile() && e.name.endsWith('.jsonl')) out.push(p)
  }
  return out
}

async function main() {
  const opt = args()
  const files = walk(opt.dir)
  if (!files.length && !opt.chats) {
    console.error(`No .jsonl transcripts found in ${opt.dir}`)
    process.exit(1)
  }
  if (opt.chats && !existsSync(opt.chats)) {
    console.error(`Can't find the claude.ai export at ${opt.chats}`)
    process.exit(1)
  }
  const ing = new Ingestor()
  const t0 = Date.now()
  let done = 0
  for (const f of files) {
    // project key is derived from the folder name only; full paths never reach the report
    ing.beginFile({ path: 'projects/' + relative(opt.dir, f) }, statSync(f).size)
    const rl = createInterface({ input: createReadStream(f, { encoding: 'utf8', flags: 'r' }), crlfDelay: Infinity })
    for await (const line of rl) ing.addLine(line)
    done++
    if (process.stderr.isTTY) process.stderr.write(`\r  reading ${done}/${files.length} transcripts…`)
  }
  if (process.stderr.isTTY && files.length) process.stderr.write('\n')
  if (opt.chats) {
    const lists = await readChatExport(new Uint8Array(readFileSync(opt.chats)), async (raw) => new Uint8Array(inflateRawSync(raw)))
    for (const l of lists) ing.addChatExport(l)
  }
  const ds = ing.finish()
  let report = computeReport(ds, { year: opt.year, inactivityMinutes: opt.threshold, source: 'cli' })
  if (opt.anonymize) report = anonymize(report)
  const downloads = join(homedir(), 'Downloads')
  const fallback = `claude-wrapped-report-${report.year}.json`
  const out = resolve(opt.out ?? (existsSync(downloads) ? join(downloads, fallback) : fallback))
  writeFileSync(out, JSON.stringify(report, null, 2))

  const a = classify(report)
  console.log(`
  Claude Wrapped ${report.year}  ·  ${((Date.now() - t0) / 1000).toFixed(1)}s
  ───────────────────────────────────────────
  transcripts      ${fmtInt(ds.coverage.files)} files, ${(ds.coverage.bytes / 1e6).toFixed(0)} MB
  active time      ~${durationLabel(report.time.activeMinutes)} over ${report.time.activeDays} days (estimated)
  prompts          ${fmtInt(report.counts.prompts)}${report.counts.chatPrompts !== undefined ? `  (${fmtInt(report.counts.chatPrompts)} in claude.ai chats)` : ''}
  tokens           ${fmtCompact(report.tokens.total)}
  projects         ${report.projects.length}
  archetype        ${a.archetype.name}

  Report written to ${out}
  Open ${SITE} → Reveal my 2026 → “Import a report” and choose this file.
`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
