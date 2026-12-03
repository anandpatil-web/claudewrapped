/** Small shared building blocks: animated counters, split text, GSAP timeline hook, canvas loop. */
import { useEffect, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import gsap from 'gsap'
import { fmtInt } from '../core/derive'

/** Build a GSAP timeline scoped to a container. Reduced motion jumps straight to the end state. */
export function useTimeline(
  build: (tl: gsap.core.Timeline, q: (sel: string) => Element[]) => void,
  opts: { reduced: boolean; active?: boolean; deps?: unknown[] },
) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (!ref.current || opts.active === false) return
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: 'expo.out', duration: 1.1 } })
      build(tl, gsap.utils.selector(ref.current))
      if (opts.reduced) tl.progress(1)
    }, ref)
    return () => ctx.revert()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opts.active, opts.reduced, ...(opts.deps ?? [])])
  return ref
}

/** Animated number. Formats with the provided formatter; counts up with GSAP on mount. */
export function Counter({ value, format = fmtInt, delay = 0, duration = 2.2, reduced, className, style }: {
  value: number; format?: (n: number) => string; delay?: number; duration?: number; reduced: boolean; className?: string; style?: CSSProperties
}) {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (reduced || !Number.isFinite(value)) {
      el.textContent = format(value)
      return
    }
    const o = { v: 0 }
    el.textContent = format(0)
    const tw = gsap.to(o, { v: value, duration, delay, ease: 'power3.out', onUpdate: () => { el.textContent = format(o.v) } })
    return () => { tw.kill() }
  }, [value, delay, duration, reduced, format])
  return <span ref={ref} className={`tabular ${className ?? ''}`} style={style} aria-label={format(value)} />
}

/** Split a string into word / char spans for kinetic typography. */
export function Split({ text, by = 'word', className, charClass = 'ch', wordClass = 'w' }: { text: string; by?: 'word' | 'char'; className?: string; charClass?: string; wordClass?: string }) {
  const words = text.split(' ')
  return (
    <span className={className} aria-label={text}>
      {words.map((w, i) => (
        <span key={i} aria-hidden className="inline-block overflow-hidden align-bottom" style={{ paddingBottom: '0.08em', marginBottom: '-0.08em' }}>
          {by === 'word' ? (
            <span className={`${wordClass} inline-block will-change-transform`}>{w}{i < words.length - 1 ? ' ' : ''}</span>
          ) : (
            <span className={`${wordClass} inline-block`}>
              {[...w].map((c, j) => <span key={j} className={`${charClass} inline-block will-change-transform`}>{c}</span>)}
              {i < words.length - 1 ? ' ' : ''}
            </span>
          )}
        </span>
      ))}
    </span>
  )
}

/** requestAnimationFrame loop on a 2D canvas with DPR + resize handling. */
export function useCanvas2D(
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number, t: number, dt: number) => void,
  opts: { running: boolean; deps?: unknown[]; maxDpr?: number },
) {
  const ref = useRef<HTMLCanvasElement>(null)
  const drawRef = useRef(draw)
  drawRef.current = draw
  useEffect(() => {
    const c = ref.current
    if (!c) return
    const ctx = c.getContext('2d')!
    let w = 0, h = 0, raf = 0, last = performance.now(), t = 0
    const dpr = Math.min(window.devicePixelRatio || 1, opts.maxDpr ?? 1.75)
    const resize = () => {
      const r = c.getBoundingClientRect()
      w = r.width; h = r.height
      c.width = Math.max(1, Math.round(w * dpr)); c.height = Math.max(1, Math.round(h * dpr))
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      if (!opts.running) drawRef.current(ctx, w, h, t, 0)
    }
    const ro = new ResizeObserver(resize)
    ro.observe(c)
    resize()
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now; t += dt
      drawRef.current(ctx, w, h, t, dt)
      raf = requestAnimationFrame(loop)
    }
    if (opts.running) raf = requestAnimationFrame(loop)
    else drawRef.current(ctx, w, h, 4, 0)
    return () => { cancelAnimationFrame(raf); ro.disconnect() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opts.running, ...(opts.deps ?? [])])
  return ref
}

export function Kicker({ n, children, className = '' }: { n: string; children: ReactNode; className?: string }) {
  return (
    <div className={`label flex items-center gap-3 ${className}`}>
      <span className="tabular">{n}</span>
      <span className="h-px w-8 bg-current opacity-60" />
      <span>{children}</span>
    </div>
  )
}

export function DemoBadge() {
  return <span className="label rounded-full border border-current px-2 py-1 text-[10px]">Demo data</span>
}
