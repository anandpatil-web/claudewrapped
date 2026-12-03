import { useRef, useState } from 'react'
import { motion } from 'motion/react'
import { fromDataTransfer, fromFileList, splitPicked, type PickedFile } from '../lib/files'

export interface ImportOptions { threshold: number; remember: boolean }

export function ImportSheet({ onClose, onFiles, onReport, error }: {
  onClose: () => void
  onFiles: (files: PickedFile[], opts: ImportOptions, chats?: PickedFile[]) => void
  onReport: (json: unknown, opts: ImportOptions) => void
  error: string | null
}) {
  const [drag, setDrag] = useState(false)
  const [threshold, setThreshold] = useState(15)
  const [remember, setRemember] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const folderRef = useRef<HTMLInputElement>(null)
  const filesRef = useRef<HTMLInputElement>(null)
  const chatRef = useRef<HTMLInputElement>(null)
  const [chats, setChats] = useState<PickedFile[]>([])

  const handle = async (picked: PickedFile[]) => {
    setLocalError(null)
    const { transcripts, reports, chats: newChats } = splitPicked(picked)
    const opts = { threshold, remember }
    const allChats = [...chats, ...newChats.filter((c) => !chats.some((x) => x.path === c.path && x.file.size === c.file.size))]
    if (transcripts.length) return onFiles(transcripts, opts, allChats)
    if (newChats.length) return setChats(allChats) // wait: they may add their Claude Code folder too
    if (reports.length) {
      try {
        return onReport(JSON.parse(await reports[0].file.text()), opts)
      } catch {
        return setLocalError('That JSON file could not be read as a Claude Wrapped report.')
      }
    }
    setLocalError('No .jsonl transcripts, claude.ai export or report found there. Pick the ~/.claude/projects folder itself.')
  }

  // runs the prebuilt, dependency-free CLI packed into this site (see `npm run pack:cli`); nothing to clone
  const cmd = 'npx https://claudewrapped-beige.vercel.app/cli/claude-wrapped.tgz --year 2026'

  return (
    <motion.div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/70 backdrop-blur-[2px] md:items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div
        role="dialog" aria-modal="true" aria-labelledby="import-title"
        className="paper relative max-h-[92svh] w-full max-w-5xl overflow-y-auto rounded-t-[28px] bg-paper p-5 text-ink md:rounded-[28px] md:p-10"
        initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 60, opacity: 0 }} transition={{ type: 'spring', damping: 26, stiffness: 220 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <h2 id="import-title" className="display text-[clamp(27.2px,4.8vw,57.1px)]">Bring your<br /><span className="serif italic text-tomato" style={{ fontWeight: 400 }}>year</span> in.</h2>
          <button onClick={onClose} className="label rounded-full border border-ink/30 px-3 py-2 hover:bg-ink hover:text-paper" aria-label="Close">Close ✕</button>
        </div>

        <div className="mt-8 grid gap-4 md:grid-cols-2">
          <button
            className="group relative flex min-h-[210px] flex-col justify-between rounded-2xl bg-ink p-5 text-left text-paper transition-transform hover:-rotate-[0.6deg]"
            onClick={() => folderRef.current?.click()}
          >
            <span className="label text-lime">Option A · in your browser</span>
            <span>
              <span className="display block text-4xl">Choose your Claude folder</span>
              <span className="mono mt-3 block text-sm text-paper/70">~/.claude/projects</span>
              <span className="mt-2 block text-sm text-paper/55">On macOS the folder is hidden — press <kbd className="mono rounded bg-paper/15 px-1">⌘⇧.</kbd> in the picker to show it. On Windows it’s <span className="mono">%USERPROFILE%\.claude\projects</span>. Files are read here, in this tab, and never uploaded.</span>
            </span>
            <span className="absolute right-5 top-5 text-3xl transition-transform group-hover:translate-x-1">→</span>
          </button>

          <div
            className={`flex min-h-[210px] flex-col justify-between rounded-2xl border-2 border-dashed p-5 transition-colors ${drag ? 'border-tomato bg-tomato/10' : 'border-ink/25'}`}
            onDragOver={(e) => { e.preventDefault(); setDrag(true) }}
            onDragLeave={() => setDrag(false)}
            onDrop={async (e) => { e.preventDefault(); setDrag(false); handle(await fromDataTransfer(e.dataTransfer)) }}
          >
            <span className="label">Or drop it here</span>
            <span>
              <span className="display block text-3xl">Drag the folder, a claude.ai export, or a report</span>
              <button className="mt-3 text-sm underline underline-offset-4" onClick={() => filesRef.current?.click()}>browse for files instead</button>
            </span>
          </div>
        </div>

        <div className={`mt-4 rounded-2xl border p-5 ${chats.length ? 'border-ink bg-ink/[0.04]' : 'border-ink/15'}`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="label">Plus · your claude.ai chats (optional)</span>
            {chats.length > 0 && <button className="label underline underline-offset-4" onClick={() => setChats([])}>remove</button>}
          </div>
          {chats.length === 0 ? (
            <div className="mt-3 flex flex-wrap items-center gap-4">
              <button className="btn border border-ink/40 text-ink hover:bg-ink hover:text-paper" onClick={() => chatRef.current?.click()}>Add claude.ai export</button>
              <span className="max-w-xl text-sm text-ink/60">On claude.ai: Settings → Privacy → <b>Export data</b>. You’ll get an email with a .zip; add it here as is. Chats add prompts, hours and streaks. They have no token or model data.</span>
            </div>
          ) : (
            <div className="mt-3 flex flex-wrap items-center gap-4">
              <span className="mono text-sm">✓ {chats.map((c) => c.file.name).join(', ')} · {(chats.reduce((s, c) => s + c.file.size, 0) / 1e6).toFixed(1)} MB</span>
              <button className="btn bg-ink text-paper hover:bg-ember" onClick={() => onFiles([], { threshold, remember }, chats)}>Wrap my chats only</button>
              <span className="text-sm text-ink/60">or choose your Claude folder above to combine both.</span>
            </div>
          )}
        </div>

        <div className="mt-4 rounded-2xl border border-ink/15 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="label">Option B · terminal (for huge histories)</span>
            <span className="text-sm text-ink/60">Saves a report to your Downloads folder. Then drop that .json above.</span>
          </div>
          <div className="mt-3 flex items-center gap-2 overflow-x-auto rounded-xl bg-ink p-3 text-paper">
            <code className="mono flex-1 whitespace-nowrap text-sm">$ {cmd}</code>
            <button className="label shrink-0 rounded-full bg-paper/10 px-3 py-1.5 hover:bg-lime hover:text-ink" onClick={() => { navigator.clipboard?.writeText(cmd); setCopied(true); setTimeout(() => setCopied(false), 1500) }}>{copied ? 'Copied' : 'Copy'}</button>
          </div>
          <p className="mt-2 text-xs text-ink/55">Paste into any terminal (needs Node.js 18+; nothing to clone). It only reads ~/.claude/projects and writes counts — no prompts, code or paths. <a className="underline underline-offset-2" href="/cli/claude-wrapped.mjs" target="_blank" rel="noreferrer">Read the source</a>.</p>
        </div>

        <details className="mt-4 rounded-2xl border border-ink/15 p-5">
          <summary className="label cursor-pointer">Settings</summary>
          <div className="mt-4 grid gap-5 md:grid-cols-2">
            <label className="block">
              <span className="text-sm font-semibold">Inactivity threshold</span>
              <span className="block text-xs text-ink/60">Gaps longer than this end an active stretch.</span>
              <select value={threshold} onChange={(e) => setThreshold(+e.target.value)} className="mono mt-2 rounded-lg border border-ink/20 bg-transparent px-3 py-2">
                {[5, 10, 15, 20, 30, 45].map((m) => <option key={m} value={m}>{m} minutes{m === 15 ? ' (default)' : ''}</option>)}
              </select>
            </label>
            <label className="flex items-start gap-3">
              <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="mt-1 h-5 w-5 accent-[#ff4b1f]" />
              <span>
                <span className="text-sm font-semibold">Remember my Wrapped on this device</span>
                <span className="block text-xs text-ink/60">Stores only the aggregated numbers in this browser’s local storage — never prompts or code. Off by default; clear any time with Reset.</span>
              </span>
            </label>
          </div>
        </details>

        {(localError || error) && <p role="alert" className="mt-4 rounded-xl bg-tomato/15 p-3 text-sm font-semibold text-[#9b2200]">{localError || error}</p>}

        <p className="label mt-6 flex items-center gap-2 text-ink/55">● Processing happens entirely in this tab. No network requests are made with your data.</p>

        <input ref={folderRef} type="file" className="hidden" multiple {...({ webkitdirectory: '', directory: '' } as any)} onChange={(e) => e.target.files && handle(fromFileList(e.target.files))} />
        <input ref={filesRef} type="file" className="hidden" multiple accept=".jsonl,.json,.zip,application/json,application/zip" onChange={(e) => e.target.files && handle(fromFileList(e.target.files))} />
        <input ref={chatRef} type="file" className="hidden" accept=".zip,.json,application/zip,application/json" onChange={(e) => e.target.files && handle(fromFileList(e.target.files).map((f) => (f.path.toLowerCase().endsWith('.json') ? { ...f, path: 'conversations.json' } : f)))} />
      </motion.div>
    </motion.div>
  )
}
