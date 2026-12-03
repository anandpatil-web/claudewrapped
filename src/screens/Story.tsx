import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { SLIDES } from '../slides'
import { useWrapped } from '../lib/context'
import { FlowField } from '../art/FlowField'
import { SLIDE_PALETTES, luminance, paletteFrom } from '../art/palettes'
import { Ambient } from '../lib/sound'

// Distinct entrance per slide: the incoming poster is revealed over the outgoing one.
const ENTER: Record<string, { initial: any; animate: any }> = {
  circle: { initial: { clipPath: 'circle(0% at 50% 55%)' }, animate: { clipPath: 'circle(150% at 50% 55%)' } },
  right: { initial: { clipPath: 'inset(0% 0% 0% 100%)' }, animate: { clipPath: 'inset(0% 0% 0% 0%)' } },
  left: { initial: { clipPath: 'inset(0% 100% 0% 0%)' }, animate: { clipPath: 'inset(0% 0% 0% 0%)' } },
  up: { initial: { clipPath: 'inset(100% 0% 0% 0%)' }, animate: { clipPath: 'inset(0% 0% 0% 0%)' } },
  down: { initial: { clipPath: 'inset(0% 0% 100% 0%)' }, animate: { clipPath: 'inset(0% 0% 0% 0%)' } },
  diagonal: { initial: { clipPath: 'polygon(0 0, 0 0, 0 0, 0 0)' }, animate: { clipPath: 'polygon(0 0, 220% 0, 0 220%, 0 0)' } },
  iris: { initial: { clipPath: 'inset(45% 45% 45% 45% round 40px)' }, animate: { clipPath: 'inset(0% 0% 0% 0% round 0px)' } },
  scale: { initial: { opacity: 0, scale: 1.12 }, animate: { opacity: 1, scale: 1 } },
}

export function Story({ onExit, onMethod, onToggleNames, onReset }: { onExit: () => void; onMethod: () => void; onToggleNames: () => void; onReset: () => void }) {
  const { reduced, showNames, isDemo, derived } = useWrapped()
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const [runKey, setRunKey] = useState(0)
  const [sound, setSound] = useState(false)
  const [menu, setMenu] = useState(false)
  const elapsed = useRef(0)
  const bars = useRef<(HTMLDivElement | null)[]>([])
  const dir = useRef(1)
  const ambient = useRef<Ambient | null>(null)
  const slide = SLIDES[index]
  const last = index === SLIDES.length - 1

  const go = useCallback((d: number) => {
    setIndex((i) => {
      const n = Math.max(0, Math.min(SLIDES.length - 1, i + d))
      if (n !== i) { dir.current = d; elapsed.current = 0 }
      return n
    })
  }, [])

  const goTo = (i: number) => { dir.current = i > index ? 1 : -1; elapsed.current = 0; setIndex(i) }

  // progress timer (rAF, writes bar widths directly)
  useEffect(() => {
    let raf = 0, prev = performance.now()
    const loop = (now: number) => {
      const dt = now - prev
      prev = now
      if (!paused && !menu && slide.duration && !reduced) elapsed.current += dt
      const p = slide.duration ? Math.min(1, elapsed.current / slide.duration) : 1
      bars.current.forEach((b, i) => { if (b) b.style.transform = `scaleX(${i < index ? 1 : i > index ? 0 : (reduced && slide.duration ? 0 : p)})` })
      if (slide.duration && !reduced && elapsed.current >= slide.duration && !last) { go(1); return }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [index, paused, menu, slide.duration, last, go, reduced])

  useEffect(() => {
    if (sound) ambient.current?.setSlide(index)
  }, [index, sound])
  useEffect(() => () => ambient.current?.dispose(), [])

  const toggleSound = () => {
    if (!ambient.current) ambient.current = new Ambient()
    if (sound) ambient.current.stop()
    else { ambient.current.start(); ambient.current.setSlide(index) }
    setSound(!sound)
  }

  // keyboard
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target; if (t instanceof Element && t.closest('input,select,textarea')) return
      if (e.key === 'ArrowRight') go(1)
      else if (e.key === 'ArrowLeft') go(-1)
      else if (e.key === ' ' || e.key === 'k') { e.preventDefault(); setPaused((p) => !p) }
      else if (e.key === 'Escape') menu ? setMenu(false) : onExit()
      else if (e.key === 'r') { setRunKey((k) => k + 1); elapsed.current = 0 }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go, onExit, menu])

  // tap / hold / swipe
  const down = useRef<{ x: number; y: number; t: number; holdTimer: number; interactive: boolean } | null>(null)
  const onPointerDown = (e: React.PointerEvent) => {
    const el = e.target as HTMLElement
    if (el.closest('button,a,input,select,label,[role=menu]')) return
    // interactive canvases (the project universe) keep drags for themselves; only edge taps navigate
    const interactive = !!el.closest('[data-interactive]')
    const holdTimer = interactive ? 0 : window.setTimeout(() => setPaused(true), 260)
    down.current = { x: e.clientX, y: e.clientY, t: performance.now(), holdTimer, interactive }
  }
  const onPointerUp = (e: React.PointerEvent) => {
    const d = down.current
    down.current = null
    if (!d) return
    clearTimeout(d.holdTimer)
    const dx = e.clientX - d.x, dy = e.clientY - d.y
    const held = performance.now() - d.t > 260
    if (d.interactive) {
      const edge = window.innerWidth * 0.12
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10 && (e.clientX < edge || e.clientX > window.innerWidth - edge)) go(e.clientX < edge ? -1 : 1)
      return
    }
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) return go(dx < 0 ? 1 : -1)
    if (held) return setPaused(false)
    if (Math.abs(dx) < 10 && Math.abs(dy) < 10) go(e.clientX < window.innerWidth * 0.3 ? -1 : 1)
  }

  const enter = reduced ? { initial: { opacity: 0 }, animate: { opacity: 1 } } : ENTER[slide.enter] ?? ENTER.scale
  const Comp = slide.Component
  // the personality slide takes its backdrop from the archetype's own palette
  const arch = derived.archetype.archetype.palette
  const palette = slide.id === 'personality' ? paletteFrom(arch[0], luminance(arch[1]) < 0.3) : SLIDE_PALETTES[slide.id]

  return (
    <div className="fixed inset-0 select-none overflow-hidden bg-ink" onPointerDown={onPointerDown} onPointerUp={onPointerUp} onPointerCancel={() => { if (down.current) clearTimeout(down.current.holdTimer); down.current = null; setPaused(false) }} style={{ touchAction: 'pan-y' }}>
      <AnimatePresence initial={false}>
        <motion.section
          key={`${index}-${runKey}`}
          className="absolute inset-0"
          style={{ background: slide.bg, zIndex: 2 }}
          initial={enter.initial}
          animate={enter.animate}
          exit={reduced ? { opacity: 0 } : { opacity: 1, scale: 0.96, zIndex: 1, transition: { duration: 0.9, ease: [0.7, 0, 0.3, 1] } }}
          transition={{ duration: reduced ? 0.3 : 0.95, ease: [0.76, 0, 0.24, 1] }}
          aria-roledescription="slide"
          aria-label={`${index + 1} of ${SLIDES.length}: ${slide.title}`}
        >
          {palette && <FlowField palette={palette} seed={index + 1} animate={!reduced && !paused && !menu} />}
          <Comp active paused={paused} onReplay={() => { setIndex(0); setRunKey((k) => k + 1); elapsed.current = 0 }} />
        </motion.section>
      </AnimatePresence>

      {/* chrome */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-30 px-3 pt-[max(10px,env(safe-area-inset-top))] md:px-6">
        <div className="flex gap-1" role="progressbar" aria-valuemin={1} aria-valuemax={SLIDES.length} aria-valuenow={index + 1}>
          {SLIDES.map((s, i) => (
            <button key={s.id} className="pointer-events-auto h-3 flex-1 py-1" onClick={() => goTo(i)} aria-label={`Go to slide ${i + 1}: ${s.title}`}>
              <span className="block h-[3px] overflow-hidden rounded-full bg-white/25 mix-blend-difference">
                <span ref={(el) => { bars.current[i] = el as any }} className="block h-full origin-left bg-white" style={{ transform: 'scaleX(0)' }} />
              </span>
            </button>
          ))}
        </div>
        <div className="mt-2 flex items-center justify-between text-white mix-blend-difference">
          <span className="label flex items-center gap-2">Claude Wrapped {isDemo && <span className="rounded-full border border-current px-1.5 py-0.5 text-[9px]">Demo</span>}</span>
          <div className="pointer-events-auto flex items-center gap-1">
            <IconBtn label={paused ? 'Play' : 'Pause'} onClick={() => setPaused((p) => !p)}>{paused ? '▶' : '❚❚'}</IconBtn>
            <IconBtn label={sound ? 'Mute sound' : 'Play ambient sound'} onClick={toggleSound}>{sound ? '♪' : <span className="line-through">♪</span>}</IconBtn>
            <IconBtn label="Menu" onClick={() => setMenu((m) => !m)}>⋯</IconBtn>
            <IconBtn label="Close" onClick={onExit}>✕</IconBtn>
          </div>
        </div>
      </div>

      {menu && (
        <div className="absolute right-3 top-16 z-40 w-64 rounded-2xl bg-paper p-2 text-ink shadow-2xl md:right-6" role="menu">
          <MenuItem onClick={() => { setRunKey((k) => k + 1); elapsed.current = 0; setMenu(false) }}>↺ Replay this slide</MenuItem>
          <MenuItem onClick={() => { setIndex(0); setRunKey((k) => k + 1); elapsed.current = 0; setMenu(false) }}>⟲ Restart from the top</MenuItem>
          <MenuItem onClick={() => { goTo(SLIDES.length - 1); setMenu(false) }}>⇥ Skip to my card</MenuItem>
          <MenuItem onClick={() => { onToggleNames(); setMenu(false) }}>{showNames ? '◐ Hide project names' : '◑ Show project names'}</MenuItem>
          <MenuItem onClick={() => { onMethod(); setMenu(false) }}>ⓘ Coverage & methodology</MenuItem>
          <MenuItem onClick={() => { onReset(); setMenu(false) }}>⌫ Reset & clear data</MenuItem>
        </div>
      )}

      {paused && !menu && (
        <div className="pointer-events-none absolute bottom-6 left-1/2 z-30 -translate-x-1/2 text-white mix-blend-difference">
          <span className="label">Paused · tap ▶ or press space</span>
        </div>
      )}
      <div className="sr-only" aria-live="polite">{`Slide ${index + 1} of ${SLIDES.length}: ${slide.title}`}</div>
    </div>
  )
}

function IconBtn({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button aria-label={label} title={label} onClick={onClick} className="mono grid h-9 w-9 place-items-center rounded-full text-[13px] hover:bg-white/15">
      {children}
    </button>
  )
}
function MenuItem({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return <button role="menuitem" onClick={onClick} className="block w-full rounded-xl px-3 py-2.5 text-left text-sm font-semibold hover:bg-ink hover:text-paper">{children}</button>
}
