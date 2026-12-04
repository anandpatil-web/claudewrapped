# Claude Wrapped 2026

A cinematic, Spotify-Wrapped-style retrospective of your year with **Claude Code** (and, optionally, your **claude.ai** chats), built from the transcripts Claude Code already keeps on your machine.

> Unofficial fan project. Not affiliated with or endorsed by Anthropic.

**Your conversations stay on your device.** Parsing happens in your browser (in a Web Worker) or in a local CLI. Nothing is uploaded, no AI service is called, there is no backend, and nothing is stored unless you tick "Remember on this device".

**Try it: https://claudewrapped-beige.vercel.app**

## Get your own Wrapped (no install)

1. Open the site on the computer where you use Claude Code.
2. Click **Reveal my 2026** and choose your `~/.claude/projects` folder. On macOS it's hidden: press <kbd>⌘</kbd><kbd>⇧</kbd><kbd>.</kbd> in the picker. On Windows it's `%USERPROFILE%\.claude\projects`.
3. Your browser reads the files locally and plays your story. Nothing is uploaded.

**Use claude.ai too?** Request your data on claude.ai (Settings → Privacy → **Export data**). You'll get an email with a `.zip`. Add it on the import screen ("Add claude.ai export"), on its own or together with your Claude Code folder. Chats add prompts, active time, hours and streaks. They have no token, model or tool data, so those slides stay Claude Code only.

Prefer the terminal, or have a very large history? With Node.js 18+:

```bash
npx https://claudewrapped-beige.vercel.app/cli/claude-wrapped.tgz --year 2026
```

That saves `claude-wrapped-report-2026.json` to your Downloads folder. Drop it on the site's import screen.

---

## Develop locally

```bash
npm install
npm run dev        # http://localhost:5173
```

Then either:

- **Reveal my 2026**: pick your `~/.claude/projects` folder (on macOS press <kbd>⌘</kbd><kbd>⇧</kbd><kbd>.</kbd> in the picker to show hidden folders), or drag the folder or individual `.jsonl` files onto the drop zone.
- **Explore a demo**: a seeded, clearly labelled synthetic year that runs through the same metric engine.

Other scripts:

| Command | What it does |
|---|---|
| `npm test` | Unit tests for the parser, dedupe, metrics, pricing and derivations (Vitest) |
| `npm run typecheck` | TypeScript, no emit |
| `npm run build` | Typecheck + production build into `dist/`, then rebuilds the CLI bundle |
| `npm run build:cli` | Bundles the CLI into `bin/claude-wrapped.mjs` (no runtime dependencies) |
| `npm run preview` | Serve the production build |
| `npm run wrapped` | Runs the CLI from source (below) |

Requires Node 20.19+ or 22.12+ (Vite 8).

## Two ways to bring your data

### A. Import in the browser

The hosted site never touches your file system on its own. You choose files with the browser's own picker or by dragging and dropping. The files are streamed line by line into a Web Worker, aggregated, and discarded. Only the aggregated report stays in memory.

### B. The CLI importer

For very large histories, or if you would rather not hand a folder to a browser at all:

```bash
npx https://claudewrapped-beige.vercel.app/cli/claude-wrapped.tgz --year 2026   # anyone, from any folder
npm run wrapped -- --year 2026                        # inside this repo, from source
```

`npx` fetches a small package the site itself serves (`/cli/claude-wrapped.tgz`, packed by `npm run pack:cli` during the build) and runs the prebuilt `bin/claude-wrapped.mjs` inside it: a single file with no dependencies, readable at `/cli/claude-wrapped.mjs`. After changing anything in `cli/` or `src/core/`, run `npm run build:cli` and commit the updated bundle.

| Flag | Default | Meaning |
|---|---|---|
| `--dir <path>` | `~/.claude/projects` | Where to read transcripts from (read-only) |
| `--chats <file>` | none | Also include a claude.ai data export (`.zip` or `conversations.json`) |
| `--year <yyyy>` | latest year with prompts | Which year to report on |
| `--out <file>` | `~/Downloads/claude-wrapped-report-<year>.json` | Where to write the report (current folder if there is no Downloads) |
| `--threshold <min>` | `15` | Inactivity gap that ends an active stretch |
| `--anonymize` | off | Replace project names with `Project 1`, `Project 2`, … |

The output is a **sanitised, aggregated** JSON report (`claude-wrapped/report@1`): counts, histograms, model and tool tallies, and project names (unless you pass `--anonymize`). It contains **no prompt text, no responses, no file paths and no code**. Drop it on the site's import sheet to see your story.

The CLI never writes to `~/.claude`.

## What gets measured, and how

All of this is also shown in the in-app **Methodology** panel, alongside coverage stats for your import.

- **Prompts**: human-typed user messages only. Tool results, meta/system injections, compaction summaries, task notifications, `<local-command-stdout>` output and interrupt markers are excluded. Slash commands count separately.
- **Deduplication**:
  - Records repeated across files (resumed or copied transcripts) are deduped by `uuid`.
  - Claude Code writes one assistant record per content block, all sharing a `message.id`, with growing `usage`. These are merged into one message, keeping the maximum token counts.
  - Tool calls are deduped by `tool_use` id.
- **claude.ai chats** (optional data export): your messages count as prompts and every message timestamp feeds active time, hours, heatmap and streaks. Messages are deduped by `uuid`. Conversations are not counted as Claude Code sessions or projects. Text is classified by the same revision rules and then dropped; titles are never read into the report.
- **Subagents** (`isSidechain`) count toward tokens and tools but not toward your prompts. `<synthetic>` placeholder messages are ignored.
- **Corrupt or partial lines** are skipped and counted. Missing fields degrade gracefully.
- **Active time** (*estimated*): all event timestamps across all sessions are merged into one timeline, and any gap longer than the inactivity threshold (15 min by default) ends a stretch. Parallel sessions are therefore never double-counted.
- **Projects** are keyed by Claude Code's project folder. The display name is the basename of the shallowest working directory. Throwaway scratch workspaces are folded into "Scratch sessions".
- **Languages** come from the extensions of files Claude read, edited or wrote. **Frameworks** come from filenames (e.g. `vite.config.ts`) and shell commands.
- **Revision loop**: prompt text is matched, in memory only, against 12 regex families ("fix", "make it better", "more minimal", …). Only the category counts leave the parser. The raw text never does.
- **API-equivalent cost**: tokens × Anthropic's public per-token list prices (as of 2026-11), including cache reads and 5-minute/1-hour cache writes. It is clearly labelled as an estimate: it is **not** what a subscriber paid and is **not** "money saved". Models without a reliable public price are listed as unpriced.
- **Archetype**: a transparent, rule-based score across eight archetypes (Midnight Builder, Serial Prototyper, Relentless Refiner, Debugging Detective, Architect, Experimenter, Shipping Machine, Pixel Perfectionist). The scores and reasons are visible in Methodology.
- **One-sentence summary**: assembled deterministically from your numbers. No language model is involved.

## Privacy model

- No network calls with your data. The only other requests are Google Fonts (typography) and Vercel Web Analytics on the hosted site: an anonymous, cookieless page-view count that never includes your files or report.
- Parsing in a Web Worker. Raw file contents are never kept after aggregation.
- Persistence is opt-in (`localStorage`, aggregated report only), and **Reset** wipes it.
- The share card hides project names by default and never includes prompts.
- The original Claude files are opened read-only.

## Deploying

It is a static Vite app with no environment variables:

```bash
npm run build      # outputs dist/
```

On **Vercel**, import the project and keep the defaults (framework: Vite, output: `dist`). `vercel.json` adds security headers. Any static host works.

## Project structure

```
cli/claude-wrapped.ts        CLI importer → sanitised report JSON
src/core/                    Pure, framework-free engine (shared by browser + CLI)
  ingest.ts                  JSONL → Dataset (dedupe, prompt detection, tools, errors, chat exports)
  chats.ts, zip.ts           claude.ai export loading (tiny dependency-free zip reader)
  report.ts                  Dataset → WrappedReport (active time, streaks, heatmaps…)
  derive.ts                  Archetype, copy, one-sentence summary, formatters
  pricing.ts                 Public list prices + cost estimate
  taxonomy.ts                Languages, frameworks, tool kinds, revision patterns
  demo.ts                    Seeded synthetic dataset
  __tests__/                 Vitest suite
src/lib/                     Worker, file picking, settings, sound, font embedding
src/screens/                 Landing, Import, Processing, Reveal, Story, Methodology
src/slides/                  The 15 story slides
src/art/, src/components/    Generative canvases, Three.js hooks, share poster
```

## Controls

Tap the right or left side (or swipe) to move between slides. Hold to pause. Use <kbd>←</kbd>/<kbd>→</kbd> to navigate, <kbd>Space</kbd> to pause, <kbd>R</kbd> to replay and <kbd>Esc</kbd> to exit. Sound is off by default. Reduced-motion preferences are respected.

## Tech

React 18 · TypeScript · Vite 8 · Tailwind CSS v4 · GSAP · Three.js · Motion · html-to-image · Vitest · tsx
