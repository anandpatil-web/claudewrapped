/** Slides 05–08: peak hour, longest obsession, favourite model, project universe. */
import { useId, useMemo, useRef, useState } from 'react'
import { mixHex } from '../art/palettes'
import * as THREE from 'three'
import gsap from 'gsap'
import { useWrapped } from '../lib/context'
import { Counter, Kicker, Split, useTimeline } from '../components/kit'
import { useThree } from '../components/three'
import { MONTHS, WEEKDAYS, dateLabel, durationLabel, fmtInt, hourLabel, pct, peakCopy } from '../core/derive'
import type { SlideProps } from '.'

const PAD = 'absolute inset-0 flex flex-col px-5 pb-8 pt-20 md:px-12 md:pb-12 md:pt-24'

// ───────────────────────── 05 — Peak hour ─────────────────────────
export function S05Peak({ active }: SlideProps) {
  const { report, derived, reduced } = useWrapped()
  const peak = derived.peakHour
  const copy = peakCopy(Math.max(0, peak))
  const maxH = Math.max(1, ...report.hours)
  const maxCell = Math.max(1, ...report.heat.flat())
  const handRef = useRef<SVGGElement>(null)

  const ref = useTimeline((tl, q) => {
    tl.from(q('.h .w'), { yPercent: 110, stagger: 0.06 })
      .from(q('.bar'), { scaleY: 0, transformOrigin: '50% 100%', stagger: 0.03, duration: 0.9 }, 0.3)
      .fromTo(handRef.current, { rotate: -180, svgOrigin: '0 0' }, { rotate: (peak / 24) * 360, svgOrigin: '0 0', duration: 2.6, ease: 'elastic.out(1, 0.6)' }, 0.6)
      .from(q('.cell'), { opacity: 0, scale: 0.3, stagger: { amount: 1.2, from: 'random' }, duration: 0.5 }, 0.8)
      .from(q('.meta'), { opacity: 0, y: 20, stagger: 0.1 }, 1.4)
  }, { reduced, active })

  return (
    <div ref={ref} className={`${PAD} grain text-[#ede7ff]`}>
      <Kicker n="05" className="relative">Your peak hour</Kicker>
      <h2 className="h relative mt-6 max-w-3xl text-[clamp(32px,5vw,72px)] leading-[0.96]">
        <Split text={copy.headline} className="display" />
      </h2>
      <div className="relative mt-auto grid items-end gap-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="relative mx-auto aspect-square w-full max-w-[min(520px,56svh)]">
          <svg viewBox="-110 -110 220 220" className="h-full w-full overflow-visible" aria-label={`24 hour activity clock, peak at ${hourLabel(peak)}`}>
            <circle r="56" fill="none" stroke="currentColor" strokeOpacity=".2" />
            {report.hours.map((v, h) => {
              const len = 8 + (v / maxH) * 44
              return (
                <g key={h} transform={`rotate(${(h / 24) * 360})`}>
                  <rect className="bar" x="-3" y={-58 - len} width="6" height={len} rx="3" fill={h === peak ? '#FFD66B' : '#7C5CFF'} opacity={v ? 1 : 0.25} />
                  {h % 6 === 0 && <text y="-30" textAnchor="middle" fontSize="7" fill="currentColor" opacity=".6" fontFamily="JetBrains Mono" transform={`rotate(${-(h / 24) * 360} 0 -32)`}>{hourLabel(h)}</text>}
                </g>
              )
            })}
            <g ref={handRef}>
              <line y1="0" y2="-50" stroke="#FFD66B" strokeWidth="2.5" strokeLinecap="round" />
              <circle r="4" fill="#FFD66B" />
            </g>
          </svg>
          <div className="pointer-events-none absolute bottom-0 left-0">
            <div className="label opacity-60">peak hour</div>
            <div className="display text-[clamp(29.9px,4.8vw,57.1px)] text-[#FFD66B]">{hourLabel(peak)}</div>
          </div>
        </div>
        <div>
          <div className="grid gap-[3px]" style={{ gridTemplateColumns: 'auto repeat(24, minmax(0, 1fr))' }} aria-label="Weekday by hour heatmap">
            {report.heat.map((row, d) => (
              <div key={d} className="contents">
                <span className="mono pr-2 text-[10px] opacity-60">{WEEKDAYS[d].slice(0, 3)}</span>
                {row.map((v, h) => (
                  <span key={h} className="cell aspect-square rounded-[2px]" style={{ background: v ? `rgba(124,92,255,${0.18 + 0.82 * (v / maxCell)})` : 'rgba(237,231,255,0.06)', outline: d === derived.peakWeekday && h === peak ? '1.5px solid #FFD66B' : undefined }} />
                ))}
              </div>
            ))}
          </div>
          <div className="mono mt-1 flex justify-between pl-8 text-[10px] opacity-50"><span>12am</span><span>6am</span><span>12pm</span><span>6pm</span><span>11pm</span></div>
          <div className="meta mt-6 flex flex-wrap gap-x-10 gap-y-3">
            <div><div className="label opacity-60">favourite day</div><div className="display text-4xl">{derived.peakWeekday >= 0 ? `${WEEKDAYS[derived.peakWeekday]}s` : '—'}</div></div>
            <div><div className="label opacity-60">after 10pm</div><div className="display text-4xl">{pct(report.lateNightShare)}</div></div>
          </div>
          <p className="meta serif mt-3 text-xl italic opacity-80">{copy.sub}</p>
        </div>
      </div>
    </div>
  )
}

// ───────────────────────── 06 — Longest obsession ─────────────────────────
const BENCH: [number, string][] = [[90, 'a feature film'], [180, 'a long lunch and a nap'], [420, 'a transatlantic flight'], [480, 'a full workday'], [720, 'a solar day at the equator'], [1440, 'an entire day']]

export function S06Obsession({ active }: SlideProps) {
  const { report, reduced, projectName } = useWrapped()
  const s = report.longestSession
  const mins = s?.minutes ?? 0
  const bench = [...BENCH].reverse().find(([m]) => mins >= m)
  const ref = useTimeline((tl, q) => {
    tl.from(q('.num .ch'), { yPercent: 120, stagger: 0.05, duration: 1.4 })
      .from(q('.fill'), { scaleX: 0, transformOrigin: 'left', duration: 2.4, ease: 'power2.inOut' }, 0.3)
      .from(q('.meta'), { opacity: 0, y: 20, stagger: 0.1 }, 1)
    if (!reduced) q('.row').forEach((row, i) => gsap.fromTo(row, { xPercent: i % 2 ? -50 : 0 }, { xPercent: i % 2 ? 0 : -50, duration: 26 + i * 4, ease: 'none', repeat: -1 }))
  }, { reduced, active })

  return (
    <div ref={ref} className={`${PAD} grain text-[#3a0019]`}>
      <div className="pointer-events-none absolute inset-0 flex flex-col justify-center gap-2 overflow-hidden opacity-40" aria-hidden>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="row display flex w-max whitespace-nowrap text-[clamp(38.1px,6.8vw,102px)]" style={{ WebkitTextStroke: '1.5px #3a0019', color: 'transparent' }}>
            {Array.from({ length: 6 }, (_, k) => <span key={k} className="pr-8">Just one more change.</span>)}
          </div>
        ))}
      </div>
      <Kicker n="06" className="relative">Your longest obsession</Kicker>
      <div className="relative mt-auto rounded-[28px] bg-pink/90 p-1 backdrop-blur-[1px]">
        <div className="num display text-[clamp(57.1px,11.6vw,176.8px)] leading-[0.8]"><Split text={durationLabel(mins)} by="char" /></div>
        <div className="mt-5 h-3 w-full overflow-hidden rounded-full bg-[#3a0019]/15"><div className="fill h-full rounded-full bg-[#3a0019]" style={{ width: `${Math.min(100, (mins / 1440) * 100)}%` }} /></div>
        <div className="mono mt-1 flex justify-between text-[10px] opacity-70"><span>0h</span><span>24h</span></div>
        <div className="meta mt-5 flex flex-wrap gap-x-10 gap-y-3">
          <div><div className="label opacity-70">on</div><div className="display text-3xl">{s ? dateLabel(s.date, undefined, { weekday: 'short', month: 'long', day: 'numeric' }) : '—'}</div></div>
          <div><div className="label opacity-70">project</div><div className="display text-3xl">{s ? projectName(s.projectId) : '—'}</div></div>
        </div>
        {bench && <p className="meta serif mt-4 text-2xl italic">Longer than {bench[1]}.</p>}
        <p className="meta mono mt-2 text-[11px] opacity-70">Estimated active time inside one session, breaks over {report.inactivityMinutes} min removed.</p>
      </div>
    </div>
  )
}

// ───────────────────────── 07 — Favourite Claude ─────────────────────────
const FAMILY_STYLE: Record<string, { color: string }> = {
  Opus: { color: '#FF6A3D' },
  Sonnet: { color: '#5B78FF' },
  Haiku: { color: '#36C98C' },
  Fable: { color: '#9B78FF' },
  Mythos: { color: '#3B3532' },
  Other: { color: '#A39C91' },
}

/** One face per slot, so models from the same family still read as different characters. */
const INK = '#17110d'
const FACES: { eyes: JSX.Element; mouth: JSX.Element }[] = [
  { // joy: domed eyes, wide smile
    eyes: <><path d="M31 43a7 7 0 0 1 14 0Z" fill={INK} /><path d="M55 43a7 7 0 0 1 14 0Z" fill={INK} /></>,
    mouth: <path d="M37 54Q50 66 63 54" stroke={INK} strokeWidth="4.2" fill="none" strokeLinecap="round" />,
  },
  { // content: happy closed eyes
    eyes: <><path d="M31 43Q38 34 45 43" stroke={INK} strokeWidth="4" fill="none" strokeLinecap="round" /><path d="M55 43Q62 34 69 43" stroke={INK} strokeWidth="4" fill="none" strokeLinecap="round" /></>,
    mouth: <path d="M42 54Q50 61 58 54" stroke={INK} strokeWidth="3.8" fill="none" strokeLinecap="round" />,
  },
  { // cool: half-lidded eyes, smirk
    eyes: <><path d="M30 37h16a8 8 0 0 1-16 0Z" fill={INK} /><path d="M54 37h16a8 8 0 0 1-16 0Z" fill={INK} /></>,
    mouth: <path d="M43 57Q52 61 60 53" stroke={INK} strokeWidth="3.8" fill="none" strokeLinecap="round" />,
  },
  { // wonder: shiny round eyes, little smile
    eyes: <><ellipse cx="38" cy="40" rx="6" ry="7" fill={INK} /><ellipse cx="62" cy="40" rx="6" ry="7" fill={INK} /><circle cx="40.5" cy="37.5" r="1.8" fill="#fff" /><circle cx="64.5" cy="37.5" r="1.8" fill="#fff" /></>,
    mouth: <path d="M45 55Q50 59 55 55" stroke={INK} strokeWidth="3.6" fill="none" strokeLinecap="round" />,
  },
  { // sleepy: heavy lids, calm mouth
    eyes: <><path d="M31 40h14" stroke={INK} strokeWidth="4" strokeLinecap="round" /><path d="M55 40h14" stroke={INK} strokeWidth="4" strokeLinecap="round" /><path d="M33 41a5 4 0 0 0 10 0Z" fill={INK} /><path d="M57 41a5 4 0 0 0 10 0Z" fill={INK} /></>,
    mouth: <path d="M44 56h12" stroke={INK} strokeWidth="3.8" strokeLinecap="round" />,
  },
]

/** A soft, glowing orb: lit gradient body, blurred edges and halo, crisp ink face. */
function Character({ family, size, i }: { family: string; size: number; i: number }) {
  const id = useId().replace(/:/g, '')
  const base = mixHex((FAMILY_STYLE[family] ?? FAMILY_STYLE.Other).color, '#ffffff', Math.min(0.36, i * 0.09))
  const face = FACES[i % FACES.length]
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className="char overflow-visible" style={{ animationDelay: `${i * 0.3}s` }}>
      <defs>
        <radialGradient id={`b${id}`} cx="40%" cy="30%" r="75%">
          <stop offset="0" stopColor={mixHex(base, '#ffffff', 0.55)} />
          <stop offset="0.45" stopColor={base} />
          <stop offset="1" stopColor={mixHex(base, '#000000', 0.22)} />
        </radialGradient>
        <filter id={`h${id}`} x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="9" /></filter>
        <filter id={`s${id}`} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.2" /></filter>
        <filter id={`l${id}`} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="4" /></filter>
      </defs>
      <ellipse cx="50" cy="60" rx="44" ry="42" fill={base} opacity="0.55" filter={`url(#h${id})`} />
      <circle cx="50" cy="50" r="40" fill={`url(#b${id})`} filter={`url(#s${id})`} />
      <ellipse cx="40" cy="30" rx="16" ry="10" fill="#fff" opacity="0.4" filter={`url(#l${id})`} />
      <g className="eyes" style={{ transformOrigin: '50px 40px', animationDelay: `${i * 0.7}s` }}>{face.eyes}</g>
      {face.mouth}
    </svg>
  )
}

export function S07Models({ active }: SlideProps) {
  const { report, reduced } = useWrapped()
  const total = Math.max(1, report.models.reduce((s, m) => s + m.messages, 0))
  const top = report.models.slice(0, 5)
  const fav = top[0]
  const ref = useTimeline((tl, q) => {
    tl.from(q('.h .w'), { yPercent: 110, stagger: 0.06 })
      .from(q('.fav .ch'), { yPercent: 110, stagger: 0.04, duration: 1.3 }, 0.3)
      .from(q('.slot'), { y: 160, opacity: 0, stagger: 0.12, ease: 'back.out(1.6)', duration: 1.2 }, 0.6)
      .from(q('.barfill'), { scaleX: 0, transformOrigin: 'left', stagger: 0.08 }, 1)
  }, { reduced, active })

  return (
    <div ref={ref} className={`${PAD} grain text-ink`}>
      <style>{reduced ? '' : `.char{animation:bob 3.2s ease-in-out infinite}.eyes{animation:blink 4.5s infinite}
        @keyframes bob{0%,100%{transform:translateY(0) rotate(-2deg)}50%{transform:translateY(-8%) rotate(3deg)}}
        @keyframes blink{0%,92%,100%{transform:scaleY(1)}95%{transform:scaleY(.1)}}`}</style>
      <Kicker n="07">Your favourite Claude</Kicker>
      <h2 className="h mt-6 text-[clamp(30px,4.6vw,62px)]"><Split text="Some models" className="display" /> <Split text="just get you." className="serif italic" /></h2>
      <div className="fav display mt-4 text-[clamp(43.5px,8.8vw,136px)]" style={{ color: FAMILY_STYLE[fav?.family ?? 'Other']?.color }}>
        <Split text={fav ? fav.label : '—'} by="char" />
      </div>
      <div className="mt-auto flex flex-wrap items-end gap-x-4 gap-y-6 sm:flex-nowrap">
        {top.map((m, i) => {
          const share = m.messages / total
          return (
            <div key={m.model} className="slot flex min-w-0 flex-col items-center text-center" style={{ flex: `${Math.max(0.6, share * 6)} 1 0` }}>
              <Character family={m.family} size={Math.round(58 + Math.sqrt(share) * 180)} i={i} />
              <div className="mt-2 text-sm font-bold">{m.label}</div>
              <div className="mono text-xs opacity-60">{pct(share)}</div>
            </div>
          )
        })}
      </div>
      <div className="mt-6 grid gap-1.5">
        {report.models.slice(0, 6).map((m) => (
          <div key={m.model} className="grid grid-cols-[90px_1fr_70px] items-center gap-3 text-xs">
            <span className="font-semibold">{m.label}</span>
            <span className="h-2 overflow-hidden rounded-full bg-ink/10"><span className="barfill block h-full rounded-full" style={{ width: `${(m.messages / total) * 100}%`, background: FAMILY_STYLE[m.family]?.color }} /></span>
            <span className="mono text-right tabular">{fmtInt(m.messages)}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

// ───────────────────────── 08 — Project universe ─────────────────────────
const PLANET_COLORS = ['#FF4B1F', '#D4FF3F', '#FF5FA8', '#7C5CFF', '#9EF0C9', '#FFD66B', '#1430FF', '#EFE8DA']

export function S08Universe({ active }: SlideProps) {
  const { report, reduced, projectName } = useWrapped()
  const projects = report.projects
  const shown = projects.slice(0, 18)
  const [sel, setSel] = useState<number | null>(null)
  const [hover, setHover] = useState<number | null>(null)
  const selRef = useRef<number | null>(null)
  selRef.current = sel
  const maxMin = Math.max(1, ...shown.map((p) => p.activeMinutes))
  const revisited = useMemo(() => [...projects].sort((a, b) => b.days - a.days)[0], [projects])

  const canvas = useThree(({ scene, camera, canvas, size }) => {
    camera.position.set(0, 7, 15)
    camera.lookAt(0, 0, 0)
    scene.add(new THREE.AmbientLight(0xffffff, 0.35))
    const sunLight = new THREE.PointLight(0xffe6c7, 180, 0, 1.6)
    scene.add(sunLight)
    const sun = new THREE.Mesh(new THREE.SphereGeometry(0.55, 32, 32), new THREE.MeshBasicMaterial({ color: 0xfff1d6 }))
    scene.add(sun)
    const halo = new THREE.Mesh(new THREE.SphereGeometry(0.9, 32, 32), new THREE.MeshBasicMaterial({ color: 0xff4b1f, transparent: true, opacity: 0.18 }))
    scene.add(halo)
    // star dust for the long tail of smaller projects
    const dustN = 900
    const dp = new Float32Array(dustN * 3)
    for (let i = 0; i < dustN; i++) { const a = Math.random() * Math.PI * 2, r = 3 + Math.random() * 30; dp.set([Math.cos(a) * r, (Math.random() - 0.5) * 8, Math.sin(a) * r], i * 3) }
    const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3))
    scene.add(new THREE.Points(dg, new THREE.PointsMaterial({ color: 0xefe8da, size: 0.05, transparent: true, opacity: 0.5 })))

    const system = new THREE.Group()
    scene.add(system)
    const planets: { mesh: THREE.Mesh; radius: number; speed: number; phase: number; base: number }[] = []
    shown.forEach((p, i) => {
      const radius = 1.6 + i * 0.62
      const base = 0.14 + Math.sqrt(p.activeMinutes / maxMin) * 0.62
      const color = new THREE.Color(PLANET_COLORS[i % PLANET_COLORS.length])
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(base, 32, 32), new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.1, emissive: color, emissiveIntensity: 0.12 }))
      mesh.userData.index = i
      if (i < 3) {
        const ring = new THREE.Mesh(new THREE.RingGeometry(base * 1.4, base * 1.9, 48), new THREE.MeshBasicMaterial({ color: 0xefe8da, side: THREE.DoubleSide, transparent: true, opacity: 0.45 }))
        ring.rotation.x = Math.PI / 2.4
        mesh.add(ring)
      }
      const orbit = new THREE.Mesh(new THREE.RingGeometry(radius - 0.006, radius + 0.006, 128), new THREE.MeshBasicMaterial({ color: 0xefe8da, transparent: true, opacity: 0.12, side: THREE.DoubleSide }))
      orbit.rotation.x = Math.PI / 2
      system.add(orbit, mesh)
      planets.push({ mesh, radius, speed: 0.5 / Math.pow(radius, 1.1), phase: (i * 2.399) % (Math.PI * 2), base })
    })

    const ray = new THREE.Raycaster()
    const ndc = new THREE.Vector2()
    let dragging = false, lastX = 0, rotY = 0, targetRotY = 0, downX = 0
    const pick = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect()
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
      ray.setFromCamera(ndc, camera)
      const hit = ray.intersectObjects(planets.map((p) => p.mesh), false)[0]
      return hit ? (hit.object.userData.index as number) : null
    }
    const onDown = (e: PointerEvent) => { dragging = true; lastX = e.clientX; downX = e.clientX }
    const onMove = (e: PointerEvent) => {
      if (dragging) { targetRotY += (e.clientX - lastX) * 0.006; lastX = e.clientX }
      const idx = pick(e)
      setHover(idx)
      canvas.style.cursor = idx !== null ? 'pointer' : 'grab'
    }
    const onUp = (e: PointerEvent) => {
      dragging = false
      if (Math.abs(e.clientX - downX) < 6) setSel(pick(e))
    }
    canvas.addEventListener('pointerdown', onDown)
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    return {
      tick: (t) => {
        rotY += (targetRotY - rotY) * 0.08
        system.rotation.y = rotY
        halo.scale.setScalar(1 + Math.sin(t * 2) * 0.06)
        planets.forEach((p, i) => {
          const a = p.phase + t * p.speed * (reduced ? 0 : 1)
          p.mesh.position.set(Math.cos(a) * p.radius, Math.sin(a * 2) * 0.08 * p.radius, Math.sin(a) * p.radius)
          p.mesh.rotation.y = t * 0.6
          const target = selRef.current === i ? 1.5 : 1
          p.mesh.scale.setScalar(p.mesh.scale.x + (target - p.mesh.scale.x) * 0.1)
        })
      },
      resize: (w, h) => {
        const portrait = w < h
        camera.position.set(0, portrait ? 13 : 7.5, portrait ? 22 : 16)
        camera.lookAt(0, 0, 0)
        system.position.x = w > 900 ? 3.5 : 0
        void size
      },
      dispose: () => {
        canvas.removeEventListener('pointerdown', onDown)
        window.removeEventListener('pointermove', onMove)
        window.removeEventListener('pointerup', onUp)
      },
    }
  }, { running: active, deps: [shown.length] })

  const ref = useTimeline((tl, q) => {
    tl.from(q('.h .w'), { yPercent: 110, stagger: 0.06 }).from(q('.side > *'), { opacity: 0, x: -24, stagger: 0.08 }, 0.6)
  }, { reduced, active })
  const focus = sel ?? hover
  const fp = focus !== null ? shown[focus] : null
  const maxMonth = Math.max(1, ...report.monthly.projects)

  return (
    <div ref={ref} className={`${PAD} text-paper`}>
      <canvas ref={canvas} data-interactive className="absolute inset-0 h-full w-full touch-none" aria-label="Interactive project universe: drag to rotate, tap a planet" />
      <div className="pointer-events-none relative">
        <Kicker n="08">Your project universe</Kicker>
        <h2 className="h mt-6 max-w-xl text-[clamp(30px,4.4vw,60px)] leading-[0.98]"><Split text="One idea became another." className="display" /> <Split text="And another." className="serif italic text-tomato" /></h2>
      </div>
      <div className="side pointer-events-none relative mt-auto max-w-sm">
        <div className="display text-[clamp(49px,8.2vw,108.8px)] leading-[0.8]"><Counter value={projects.length} reduced={reduced} /></div>
        <div className="label mt-2">distinct projects</div>
        <ol className="mt-5 space-y-1.5 text-sm">
          {shown.slice(0, 5).map((p, i) => (
            <li key={p.id} className="flex items-center gap-3">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: PLANET_COLORS[i % PLANET_COLORS.length] }} />
              <span className="font-semibold">{projectName(p.id)}</span>
              <span className="mono ml-auto text-xs opacity-60">{durationLabel(p.activeMinutes)}</span>
            </li>
          ))}
        </ol>
        {revisited && <p className="mt-4 text-sm"><span className="opacity-60">Most revisited:</span> <b>{projectName(revisited.id)}</b> <span className="opacity-60">· {revisited.days} separate days</span></p>}
        <div className="mt-4 flex h-10 items-end gap-1" aria-label="Projects active per month">
          {report.monthly.projects.map((n, i) => (
            <div key={i} className="flex flex-1 flex-col items-center gap-1">
              <div className="w-full rounded-sm bg-paper/70" style={{ height: `${(n / maxMonth) * 28 + 2}px` }} title={`${MONTHS[i]}: ${n}`} />
              <span className="mono text-[8px] opacity-50">{MONTHS[i][0]}</span>
            </div>
          ))}
        </div>
        <p className="mono mt-3 text-[10px] text-paper/45">Planet size = estimated active time. Activity, not outcomes — transcripts can’t tell us what shipped.</p>
      </div>
      {fp && (
        <div className="pointer-events-none absolute right-4 top-24 z-10 w-60 rounded-2xl bg-paper p-4 text-ink md:right-12">
          <div className="label opacity-60">{focus! < 3 ? `#${focus! + 1} by activity` : 'project'}</div>
          <div className="display mt-1 text-3xl">{projectName(fp.id)}</div>
          <div className="mono mt-3 grid grid-cols-2 gap-2 text-xs">
            <span>{durationLabel(fp.activeMinutes)}<br /><span className="opacity-50">active</span></span>
            <span>{fmtInt(fp.prompts)}<br /><span className="opacity-50">prompts</span></span>
            <span>{fp.days}<br /><span className="opacity-50">days</span></span>
            <span>{fp.sessions}<br /><span className="opacity-50">sessions</span></span>
          </div>
        </div>
      )}
      <div className="label pointer-events-none absolute bottom-4 right-5 opacity-50 md:right-12">drag · tap a planet</div>
    </div>
  )
}
