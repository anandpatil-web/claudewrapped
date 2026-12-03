/** Slides 13–15: value of tokens, one sentence, the Wrapped card. */
import { useEffect, useRef, useState } from 'react'
import { toBlob } from 'html-to-image'
import { useWrapped } from '../lib/context'
import { Kicker, Split, useTimeline } from '../components/kit'
import { FORMATS, Poster, type FormatId } from '../components/Poster'
import { fmtCompact, pct } from '../core/derive'
import { PRICING_AS_OF } from '../core/pricing'
import { fontEmbedCSS } from '../lib/fontEmbed'
import type { SlideProps } from '.'

const PAD = 'absolute inset-0 flex flex-col px-5 pb-8 pt-20 md:px-12 md:pb-12 md:pt-24'
const usd = (n: number) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: n >= 100 ? 0 : 2 })

// ───────────────────────── 13 — Value of your tokens ─────────────────────────
export function S13Value({ active }: SlideProps) {
  const { report, derived, reduced } = useWrapped()
  const c = derived.cost
  const lines = c.lines.filter((l) => l.priced && l.total > 0.005).slice(0, 7)
  const ref = useTimeline((tl, q) => {
    tl.from(q('.h .w'), { yPercent: 110, stagger: 0.05 })
      .from(q('.receipt'), { yPercent: -110, duration: 1.8, ease: 'power3.out' }, 0.2)
      .from(q('.item'), { opacity: 0, stagger: 0.12, duration: 0.4 }, 1.2)
      .from(q('.total'), { opacity: 0, scale: 1.4, duration: 0.6, ease: 'back.out(2)' }, 2.2)
      .from(q('.note'), { opacity: 0, y: 12, stagger: 0.1 }, 2.4)
  }, { reduced, active })
  const zig = 'polygon(0 0,100% 0,100% calc(100% - 10px),95% 100%,90% calc(100% - 10px),85% 100%,80% calc(100% - 10px),75% 100%,70% calc(100% - 10px),65% 100%,60% calc(100% - 10px),55% 100%,50% calc(100% - 10px),45% 100%,40% calc(100% - 10px),35% 100%,30% calc(100% - 10px),25% 100%,20% calc(100% - 10px),15% 100%,10% calc(100% - 10px),5% 100%,0 calc(100% - 10px))'

  return (
    <div ref={ref} className={`${PAD} grain bg-[#0f3d2e] text-paper`}>
      <Kicker n="13">The value of your tokens</Kicker>
      <div className="mt-4 grid flex-1 items-center gap-8 md:grid-cols-[1fr_minmax(0,420px)]">
        <div className="order-2 md:order-1">
          <h2 className="h text-[clamp(30px,4.6vw,64px)] leading-[0.98]"><Split text="If you’d paid by the token," className="display" /> <Split text="it would have cost:" className="serif italic text-lime" /></h2>
          <p className="note mt-6 max-w-md text-[15px] leading-snug text-paper/80">This is an <b>API-equivalent estimate</b> at Anthropic’s public list prices ({PRICING_AS_OF}). If you use Claude through a subscription, what you actually spent was your plan price — this isn’t money saved, and it isn’t a bill.</p>
          {c.unpricedModels.length > 0 && <p className="note mono mt-3 text-[11px] text-paper/60">Not priced (no reliable public rate): {c.unpricedModels.join(', ')}. {pct(c.pricedShare)} of tokens included.</p>}
        </div>
        <div className="receipt order-1 mx-auto w-full max-w-[420px] overflow-hidden md:order-2">
          <div className="mono bg-[#fbf8f1] p-6 pb-10 text-[13px] text-ink shadow-[0_30px_60px_rgba(0,0,0,0.35)]" style={{ clipPath: zig }}>
            <div className="text-center"><div className="display text-2xl tracking-normal">CLAUDE WRAPPED</div><div className="text-[11px] opacity-60">API-EQUIVALENT · {report.year}</div></div>
            <div className="my-4 border-t border-dashed border-ink/40" />
            {lines.length ? lines.map((l) => (
              <div key={l.model} className="item mb-2">
                <div className="flex justify-between font-semibold"><span>{l.label}</span><span className="tabular">{usd(l.total)}</span></div>
                <div className="flex justify-between text-[11px] opacity-60"><span>in {usd(l.input)} · out {usd(l.output)}</span><span>cache {usd(l.cacheRead + l.cacheWrite)}</span></div>
              </div>
            )) : <div className="item text-center opacity-60">No priced usage recorded.</div>}
            <div className="my-4 border-t border-dashed border-ink/40" />
            <div className="total flex items-baseline justify-between"><span className="font-semibold">TOTAL</span><span className="display text-4xl tracking-tight">{usd(c.total)}</span></div>
            <div className="mt-3 text-[11px] opacity-60">{fmtCompact(report.tokens.total)} tokens · estimate only · not a bill</div>
            <div className="mt-4 h-8 w-full" style={{ background: 'repeating-linear-gradient(90deg,#0d0c0b 0 2px,transparent 2px 4px,#0d0c0b 4px 5px,transparent 5px 9px)' }} aria-hidden />
          </div>
        </div>
      </div>
    </div>
  )
}

// ───────────────────────── 14 — One sentence ─────────────────────────
export function S14Sentence({ active }: SlideProps) {
  const { derived, reduced } = useWrapped()
  const ref = useTimeline((tl, q) => {
    tl.from(q('.w'), { opacity: 0.06, stagger: 0.09, duration: 0.6, ease: 'power2.out' }).from(q('.sig'), { opacity: 0 }, '-=0.2')
  }, { reduced, active })
  const words = derived.sentence.split(' ')
  return (
    <div ref={ref} className={`${PAD} grain bg-ink text-paper`}>
      <Kicker n="14">Your year in one sentence</Kicker>
      <p className="serif mt-auto max-w-6xl text-[clamp(34px,5.6vw,92px)] leading-[1.02]" aria-label={derived.sentence}>
        {words.map((w, i) => (
          <span key={i} aria-hidden className={`w inline-block ${/\d/.test(w) ? 'display not-italic text-tomato' : i % 7 === 3 ? 'italic' : ''}`}>{w}&nbsp;</span>
        ))}
      </p>
      <div className="sig label mt-8 text-paper/50">— written from your numbers, not by an AI</div>
    </div>
  )
}

// ───────────────────────── 15 — Your Wrapped card ─────────────────────────
export function S15Card({ onReplay }: SlideProps) {
  const { report, isDemo } = useWrapped()
  const [format, setFormat] = useState<FormatId>('story')
  const [showProject, setShowProject] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0.3)
  const F = FORMATS[format]

  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect()
      setScale(Math.min(r.width / F.w, r.height / F.h))
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [F.w, F.h])

  const render = async () => {
    const node = document.getElementById('poster-export')
    if (!node) throw new Error('Card not ready')
    await document.fonts?.ready
    const css = await fontEmbedCSS()
    const opts = { width: F.w, height: F.h, pixelRatio: 1, cacheBust: true, ...(css ? { fontEmbedCSS: css } : {}) }
    try {
      const b = await toBlob(node, opts)
      if (b) return b
    } catch { /* retry without web-font embedding */ }
    const b = await toBlob(node, { ...opts, skipFonts: true })
    if (!b) throw new Error('Could not render image')
    return b
  }
  const name = `claude-wrapped-${report.year}-${format}${isDemo ? '-demo' : ''}.png`

  const download = async () => {
    setBusy('download'); setMsg(null)
    try {
      const blob = await render()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url; a.download = name
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 2000)
      setMsg('Saved to your downloads.')
    } catch (e) { setMsg(e instanceof Error ? e.message : 'Export failed') }
    setBusy(null)
  }
  const canShare = typeof navigator !== 'undefined' && !!navigator.share
  const share = async () => {
    setBusy('share'); setMsg(null)
    try {
      const blob = await render()
      const file = new File([blob], name, { type: 'image/png' })
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: `My Claude Wrapped ${report.year}` })
      else await navigator.share({ title: `My Claude Wrapped ${report.year}`, text: 'My year with Claude Code, wrapped.' })
    } catch (e) { if ((e as Error).name !== 'AbortError') setMsg('Sharing isn’t available here — try Download.') }
    setBusy(null)
  }

  return (
    <div className="absolute inset-0 grid grid-rows-[1fr_auto] gap-4 bg-[#141311] px-4 pb-5 pt-20 text-paper md:grid-cols-[1fr_360px] md:grid-rows-1 md:px-12 md:pb-10 md:pt-24">
      <div ref={box} className="relative min-h-0">
        <div className="absolute left-1/2 top-1/2 shadow-[0_40px_80px_rgba(0,0,0,0.5)]" style={{ width: F.w, height: F.h, transform: `translate(-50%,-50%) scale(${scale})`, transformOrigin: 'center' }}>
          <Poster format={format} showProject={showProject} />
        </div>
      </div>
      <div className="flex flex-col gap-4 md:justify-center">
        <div>
          <Kicker n="15">Your Wrapped card</Kicker>
          <h2 className="display mt-3 hidden text-5xl md:block">Take it <span className="serif italic text-tomato" style={{ fontWeight: 400 }}>with you.</span></h2>
        </div>
        <div className="flex gap-1 rounded-full bg-paper/10 p-1" role="radiogroup" aria-label="Card format">
          {(Object.keys(FORMATS) as FormatId[]).map((f) => (
            <button key={f} role="radio" aria-checked={format === f} onClick={() => setFormat(f)} className={`flex-1 rounded-full px-3 py-2 text-sm font-bold ${format === f ? 'bg-paper text-ink' : 'hover:bg-paper/10'}`}>{FORMATS[f].label}</button>
          ))}
        </div>
        <div className="mono -mt-2 text-[11px] text-paper/55">{F.hint}</div>
        <label className="flex items-center gap-3 text-sm">
          <input type="checkbox" checked={showProject} onChange={(e) => setShowProject(e.target.checked)} className="h-4 w-4 accent-[#ff4b1f]" />
          Include my top project’s name
        </label>
        <p className="-mt-2 text-xs text-paper/50">Off by default. Prompts and personal details are never on the card.</p>
        <div className="flex gap-2">
          <button className="btn flex-1 bg-paper text-ink hover:bg-lime" onClick={download} disabled={!!busy}>{busy === 'download' ? 'Rendering…' : 'Download PNG'}</button>
          {canShare && <button className="btn flex-1 border border-paper/30 hover:border-paper" onClick={share} disabled={!!busy}>{busy === 'share' ? 'Preparing…' : 'Share'}</button>}
        </div>
        {msg && <p className="text-sm text-lime" role="status">{msg}</p>}
        <button className="label text-left text-paper/60 hover:text-paper" onClick={onReplay}>↺ Replay from the start</button>
      </div>
      {/* full-size, unscaled copy used for export */}
      <div aria-hidden style={{ position: 'fixed', left: -100000, top: 0, pointerEvents: 'none' }}>
        <Poster id="poster-export" format={format} showProject={showProject} />
      </div>
    </div>
  )
}
