import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { fmtCompact, fmtInt } from '../core/derive'
import { FlowField } from '../art/FlowField'
import { EMBER } from '../art/palettes'

export const STAGES = [
  'Finding your conversations…',
  'Revisiting your late-night sessions…',
  'Counting your tokens…',
  'Discovering your obsessions…',
  'Connecting the dots…',
]

export interface ProgressState {
  stage: number // actual pipeline stage 0..4, 5 = finished
  filesDone: number
  filesTotal: number
  bytesDone: number
  bytesTotal: number
  records: number
  prompts: number
}

/**
 * Cinematic but honest: each line maps to a real pipeline phase. The display may linger on a stage
 * for a beat (so it can be read) but never runs ahead of the actual work, and all numbers are live.
 */
export function Processing({ progress, onDone, reduced }: { progress: ProgressState; onDone: () => void; reduced: boolean }) {
  const [shown, setShown] = useState(0)
  const lastAdvance = useRef(performance.now())
  const lineRef = useRef<HTMLDivElement>(null)
  const dwell = reduced ? 250 : 1100

  useEffect(() => {
    const id = setInterval(() => {
      const now = performance.now()
      if (shown < progress.stage && now - lastAdvance.current > dwell) {
        lastAdvance.current = now
        setShown((s) => Math.min(s + 1, 5))
      }
    }, 60)
    return () => clearInterval(id)
  }, [progress.stage, shown, dwell])

  useEffect(() => {
    if (shown >= 5) onDone()
  }, [shown, onDone])

  useEffect(() => {
    if (reduced || !lineRef.current) return
    const chars = lineRef.current.querySelectorAll('.ch')
    gsap.fromTo(chars, { yPercent: 100, opacity: 0 }, { yPercent: 0, opacity: 1, stagger: 0.018, duration: 0.7, ease: 'expo.out' })
  }, [shown, reduced])

  const pct = progress.bytesTotal ? progress.bytesDone / progress.bytesTotal : progress.stage / 5
  const overall = Math.min(1, (Math.min(shown, 1) * 0.1) + pct * 0.6 + Math.max(0, shown - 1) * 0.075)
  const text = STAGES[Math.min(shown, 4)]

  return (
    <main className="grain relative flex min-h-[100svh] flex-col justify-between overflow-hidden bg-ink px-5 py-6 text-paper md:px-10 md:py-10" aria-live="polite">
      <FlowField palette={EMBER} seed={7} animate={!reduced} />
      <div className="absolute inset-x-0 bottom-0 bg-[#e8743f]/85 mix-blend-screen transition-[height] duration-700 ease-out" style={{ height: `${overall * 100}%` }} aria-hidden />
      <div className="relative z-10 flex items-center justify-between">
        <span className="label">Processing locally</span>
        <span className="label tabular">{String(Math.round(overall * 100)).padStart(2, '0')}%</span>
      </div>

      <div className="relative z-10">
        <div className="label mb-4 text-paper/60">{String(Math.min(shown, 4) + 1).padStart(2, '0')} / 05</div>
        <div ref={lineRef} key={shown} className="display text-[clamp(29.9px,6.1vw,95.2px)] mix-blend-difference">
          {text.split(' ').map((w, i) => (
            <span key={i} className="inline-block overflow-hidden align-bottom">
              {[...w].map((c, j) => <span key={j} className="ch inline-block">{c}</span>)}
              <span className="inline-block">&nbsp;</span>
            </span>
          ))}
        </div>
      </div>

      <div className="mono relative z-10 grid grid-cols-2 gap-4 text-sm text-paper/80 mix-blend-difference md:grid-cols-4">
        <Stat k="transcripts" v={`${fmtInt(progress.filesDone)} / ${fmtInt(progress.filesTotal)}`} />
        <Stat k="read" v={`${fmtCompact(progress.bytesDone)}B`} />
        <Stat k="records parsed" v={fmtInt(progress.records)} />
        <Stat k="your prompts found" v={fmtInt(progress.prompts)} />
      </div>
    </main>
  )
}

function Stat({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <div className="label opacity-60">{k}</div>
      <div className="tabular mt-1 text-lg">{v}</div>
    </div>
  )
}
