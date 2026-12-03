/** Slides 01–04: beginning, time together, prompt era, tokens. */
import { useMemo } from 'react'
import * as THREE from 'three'
import { useWrapped } from '../lib/context'
import { Counter, Kicker, Split, useCanvas2D, useTimeline } from '../components/kit'
import { useThree } from '../components/three'
import { MONTHS, fmtCompact, fmtInt, novelsFromTokens } from '../core/derive'
import type { SlideProps } from '.'

const PAD = 'absolute inset-0 flex flex-col px-5 pb-8 pt-20 md:px-12 md:pb-12 md:pt-24'

// ───────────────────────── 01 — The beginning ─────────────────────────
export function S01Beginning({ active }: SlideProps) {
  const { report, reduced } = useWrapped()
  const t = report.firstPrompt ?? report.coverage.yearFirst
  const d = t ? new Date(t) : null
  const fmt = (o: Intl.DateTimeFormatOptions) => (d ? new Intl.DateTimeFormat('en-US', { ...o, timeZone: report.timezone }).format(d) : '—')
  const atCoverageStart = !!(report.firstPrompt && report.coverage.yearFirst && Math.abs(report.firstPrompt - report.coverage.yearFirst) < 86_400_000 && new Date(report.coverage.yearFirst).getMonth() > 0)

  const ref = useTimeline((tl, q) => {
    tl.from(q('.ripple'), { scale: 0, opacity: 0, stagger: 0.25, duration: 2.4, ease: 'expo.out' })
      .from(q('.seed'), { scale: 0, duration: 0.8, ease: 'back.out(3)' }, 0)
      .from(q('.h .w'), { yPercent: 110, stagger: 0.07 }, 0.2)
      .from(q('.big .ch'), { yPercent: 105, rotate: 8, stagger: 0.04, duration: 1.3 }, 0.9)
      .from(q('.meta'), { opacity: 0, y: 16, stagger: 0.1 }, 1.5)
    if (!reduced) tl.to(q('.caret'), { opacity: 0, repeat: -1, yoyo: true, duration: 0.5, ease: 'steps(1)' }, 0)
  }, { reduced, active })

  return (
    <div ref={ref} className={`${PAD} grain text-ink`}>
      <div className="pointer-events-none absolute right-[-18vmin] top-[8%] h-[80vmin] w-[80vmin]" aria-hidden>
        {[1, 0.8, 0.6, 0.42, 0.26].map((s, i) => (
          <span key={i} className="ripple absolute left-1/2 top-1/2 rounded-full border border-ink/30" style={{ width: `${s * 100}%`, height: `${s * 100}%`, transform: 'translate(-50%,-50%)' }} />
        ))}
        <span className="seed absolute left-1/2 top-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ember" />
      </div>
      <Kicker n="01">The beginning</Kicker>
      <h2 className="h relative mt-6 max-w-4xl text-[clamp(34px,5.4vw,76px)] leading-[0.95]">
        <Split text={`In ${report.year},`} className="display" />{' '}
        <Split text="it all started" className="serif italic" />{' '}
        <Split text="with a prompt." className="display" />
      </h2>
      <div className="relative mt-auto">
        <div className="mono mb-3 flex items-center gap-2 text-sm">
          <span className="text-ember">&gt;</span><span className="opacity-70">your first prompt of the year</span><span className="caret inline-block h-4 w-2 bg-ink" />
        </div>
        <div className="big display text-[clamp(61.2px,16.3vw,244.8px)] text-ember">
          <Split text={fmt({ month: 'short', day: 'numeric' }).toUpperCase()} by="char" />
        </div>
        <div className="meta mono mt-4 flex flex-wrap gap-x-8 gap-y-2 text-sm">
          <span>{fmt({ weekday: 'long' })}</span>
          <span>{fmt({ hour: 'numeric', minute: '2-digit' })}</span>
          <span>{report.year}</span>
        </div>
        {atCoverageStart && <p className="meta mt-3 max-w-md text-sm text-ink/60">That’s also where your local history begins — there may have been earlier chapters.</p>}
      </div>
    </div>
  )
}

// ───────────────────────── 02 — Time together ─────────────────────────
export function S02Time({ active }: SlideProps) {
  const { report, reduced } = useWrapped()
  const hours = report.time.activeMinutes / 60
  const days = hours / 24
  const byDay = useMemo(() => new Map(report.daily.map((d) => [d.date, d.minutes])), [report])
  const maxMin = Math.max(1, ...report.daily.map((d) => d.minutes))
  const yearDays = useMemo(() => {
    const out: string[] = []
    const start = Date.UTC(report.year, 0, 1)
    for (let i = 0; i < 366; i++) {
      const d = new Date(start + i * 86_400_000)
      if (d.getUTCFullYear() !== report.year) break
      out.push(d.toISOString().slice(0, 10))
    }
    return out
  }, [report.year])

  const canvas = useCanvas2D((ctx, w, h, t) => {
    ctx.clearRect(0, 0, w, h)
    const cx = w * (w > 760 ? 0.68 : 0.5), cy = h * (w > 760 ? 0.52 : 0.42)
    const R = Math.min(w, h) * (w > 760 ? 0.44 : 0.46)
    const turns = 3.2
    const prog = reduced ? 1 : Math.min(1, t / 3.2)
    const rot = reduced ? 0 : t * 0.04
    const n = yearDays.length
    for (let i = 0; i < n * prog; i++) {
      const f = i / n
      const a = f * turns * Math.PI * 2 - Math.PI / 2 + rot
      const r0 = R * (0.12 + 0.88 * f)
      const m = byDay.get(yearDays[i]) ?? 0
      const len = m ? 6 + (m / maxMin) * R * 0.22 : 2
      ctx.strokeStyle = m ? (m / maxMin > 0.6 ? '#d4ff3f' : 'rgba(239,232,218,0.9)') : 'rgba(239,232,218,0.18)'
      ctx.lineWidth = m ? 2 : 1
      ctx.beginPath()
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0)
      ctx.lineTo(cx + Math.cos(a) * (r0 + len), cy + Math.sin(a) * (r0 + len))
      ctx.stroke()
      // month labels on the first day of each month
      if (yearDays[i].endsWith('-01')) {
        ctx.fillStyle = 'rgba(239,232,218,0.55)'
        ctx.font = '600 10px "JetBrains Mono", monospace'
        const lr = r0 - 12
        ctx.fillText(MONTHS[+yearDays[i].slice(5, 7) - 1].slice(0, 3).toUpperCase(), cx + Math.cos(a) * lr - 10, cy + Math.sin(a) * lr + 3)
      }
    }
  }, { running: active && !reduced, deps: [byDay] })

  const ref = useTimeline((tl, q) => {
    tl.from(q('.h .w'), { yPercent: 110, stagger: 0.06 })
      .from(q('.num'), { yPercent: 40, opacity: 0, duration: 1.4 }, 0.3)
      .from(q('.sub > *'), { opacity: 0, x: -20, stagger: 0.12 }, 0.9)
  }, { reduced, active })

  return (
    <div ref={ref} className={`${PAD} grain text-paper`}>
      <canvas ref={canvas} className="absolute inset-0 h-full w-full" aria-hidden />
      <Kicker n="02" className="relative">Time together</Kicker>
      <h2 className="h relative mt-6 max-w-xl text-[clamp(30px,4.6vw,64px)] leading-[0.98]">
        <Split text="You and Claude spent some" className="display" />{' '}
        <Split text="serious time together." className="serif italic text-lime" />
      </h2>
      <div className="relative mt-auto">
        <div className="num display flex items-baseline gap-3 text-[clamp(74.8px,15vw,217.6px)] leading-[0.8]">
          <Counter value={hours} reduced={reduced} format={(n) => fmtInt(n)} />
          <span className="serif text-[0.22em] italic" style={{ fontWeight: 400 }}>hours</span>
        </div>
        <div className="sub mono mt-6 flex flex-wrap gap-x-10 gap-y-3 text-sm">
          <div><div className="label opacity-60">active days</div><div className="tabular text-2xl">{fmtInt(report.time.activeDays)}</div></div>
          <div><div className="label opacity-60">equivalent to</div><div className="tabular text-2xl">{days.toFixed(1)} full 24-hour days</div></div>
          <div><div className="label opacity-60">sessions</div><div className="tabular text-2xl">{fmtInt(report.time.sessions)}</div></div>
        </div>
        <p className="mono mt-5 max-w-lg text-[11px] leading-relaxed text-paper/60">Estimated activity, not screen time: events closer than {report.inactivityMinutes} minutes are joined, parallel sessions merged. Each tick on the spiral is one day.</p>
      </div>
    </div>
  )
}

// ───────────────────────── 03 — Prompt era ─────────────────────────
const MAX_PTS = 16000
export function S03Prompts({ active }: SlideProps) {
  const { report, reduced } = useWrapped()
  const chatP = report.counts.chatPrompts ?? 0
  const P = report.counts.prompts, Rp = report.counts.responses + (report.counts.chatResponses ?? 0)
  const total = P + Rp
  const scale = total > MAX_PTS ? total / MAX_PTS : 1
  const nP = Math.max(0, Math.round(P / scale)), nR = Math.max(0, Math.round(Rp / scale))

  const canvas = useThree(({ scene, camera }) => {
    camera.position.set(0, 0, 9)
    const N = nP + nR
    const pos = new Float32Array(N * 3)
    const attr = new Float32Array(N * 4) // radius, angle, speed, kind
    let s = 1
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647)
    for (let i = 0; i < N; i++) {
      const kind = i < nP ? 1 : 0
      const rad = kind ? 0.4 + Math.pow(r(), 0.7) * 2.2 : 1.2 + Math.pow(r(), 0.6) * 3.8
      attr.set([rad, r() * Math.PI * 2, 0.15 + r() * 0.35, kind], i * 4)
      pos.set([0, (r() - 0.5) * (kind ? 0.6 : 1.6) * (1 + rad * 0.15), 0], i * 3)
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    geo.setAttribute('aData', new THREE.BufferAttribute(attr, 4))
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uGrow: { value: reduced ? 1 : 0 }, uPx: { value: Math.min(window.devicePixelRatio, 1.75) } },
      vertexShader: `
        attribute vec4 aData; uniform float uTime; uniform float uGrow; uniform float uPx; varying float vKind; varying float vA;
        void main(){
          float rad = aData.x * (0.2 + 0.8 * uGrow);
          float ang = aData.y + uTime * aData.z / (0.6 + aData.x * 0.4);
          vec3 p = vec3(cos(ang) * rad, position.y + sin(ang * 2.0 + uTime) * 0.05, sin(ang) * rad * 0.55);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          vKind = aData.w; vA = uGrow;
          gl_PointSize = (aData.w > 0.5 ? 4.2 : 3.2) * uPx * (8.0 / -mv.z);
        }`,
      fragmentShader: `
        varying float vKind; varying float vA;
        void main(){
          float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard;
          vec3 c = vKind > 0.5 ? vec3(0.83, 1.0, 0.25) : vec3(1.0, 0.37, 0.66);
          gl_FragColor = vec4(c, (1.0 - d * 2.0) * (vKind > 0.5 ? 0.95 : 0.8) * vA);
        }`,
    })
    const pts = new THREE.Points(geo, mat)
    pts.rotation.x = 0.5
    scene.add(pts)
    return {
      tick: (t) => {
        mat.uniforms.uTime.value = t
        if (!reduced) mat.uniforms.uGrow.value = Math.min(1, t / 2.6)
        pts.rotation.z = Math.sin(t * 0.1) * 0.1
      },
      resize: (w, h) => { camera.position.z = w < h ? 13 : 9; pts.position.x = w > 760 ? 1.6 : 0; pts.position.y = w > 760 ? 0 : 0.8 },
    }
  }, { running: active && !reduced, deps: [nP, nR] })

  const ratio = P ? Rp / P : 0
  const ref = useTimeline((tl, q) => {
    tl.from(q('.h .w'), { yPercent: 110, stagger: 0.08 }).from(q('.stat'), { opacity: 0, y: 30, stagger: 0.18 }, 0.6)
  }, { reduced, active })

  return (
    <div ref={ref} className={`${PAD} grain text-paper`}>
      <canvas ref={canvas} className="absolute inset-0 h-full w-full" aria-hidden />
      <Kicker n="03" className="relative">Your prompt era</Kicker>
      <h2 className="h relative mt-6 text-[clamp(52px,10vw,150px)]">
        <Split text="You had a lot" className="display" /><br />
        <Split text="to say." className="serif italic text-pink" />
      </h2>
      <div className="relative mt-auto grid max-w-3xl gap-6 sm:grid-cols-2">
        <div className="stat">
          <div className="display text-[clamp(40.8px,6.8vw,88.4px)] text-lime"><Counter value={P} reduced={reduced} /></div>
          <div className="label mt-2">prompts you wrote · <span className="inline-block h-2 w-2 rounded-full bg-lime align-middle" /></div>
        </div>
        <div className="stat">
          <div className="display text-[clamp(40.8px,6.8vw,88.4px)] text-pink"><Counter value={Rp} reduced={reduced} delay={0.3} /></div>
          <div className="label mt-2">responses from Claude · <span className="inline-block h-2 w-2 rounded-full bg-pink align-middle" /></div>
        </div>
        <p className="stat serif text-2xl italic text-paper/80 sm:col-span-2">
          {ratio >= 1.5 ? `Claude answered ${ratio.toFixed(0)} times for every prompt you wrote — one ask, a whole chain of work.` : 'A real back-and-forth: you and Claude kept almost perfect pace.'}
        </p>
        {chatP > 0 && (
          <p className="stat mono text-sm text-paper/75 sm:col-span-2">{P - chatP > 0 ? `${fmtInt(P - chatP)} in Claude Code · ` : 'All '}{fmtInt(chatP)} in {fmtInt(report.counts.chatConversations ?? 0)} claude.ai chats</p>
        )}
        <p className="stat mono text-[11px] text-paper/50 sm:col-span-2">{scale > 1 ? `1 dot ≈ ${scale.toFixed(1)} messages.` : '1 dot = 1 message.'} Tool results, subagent chatter and system messages aren’t counted as prompts.</p>
      </div>
    </div>
  )
}

// ───────────────────────── 04 — Token millionaire ─────────────────────────
export function S04Tokens({ active }: SlideProps) {
  const { report, reduced } = useWrapped()
  const tk = report.tokens
  const novels = novelsFromTokens(tk.output)
  const magnitude = tk.total >= 1e9 ? 'billions' : tk.total >= 1e6 ? 'millions' : 'thousands'
  const targetScale = 0.45 + Math.min(1, Math.log10(Math.max(10, tk.total)) / 10) * 0.55

  const canvas = useThree(({ scene, camera }) => {
    camera.position.set(0, 0, 6)
    const geo = new THREE.IcosahedronGeometry(1.4, 48)
    const uniforms = { uTime: { value: 0 }, uAmp: { value: 0.035 + Math.min(0.03, (tk.output / Math.max(1, tk.total)) * 6) }, uGrow: { value: reduced ? 1 : 0 } }
    const NOISE = `
      vec3 hash(vec3 p){ p = vec3(dot(p,vec3(127.1,311.7,74.7)), dot(p,vec3(269.5,183.3,246.1)), dot(p,vec3(113.5,271.9,124.6))); return -1.0 + 2.0*fract(sin(p)*43758.5453); }
      float noise(vec3 p){ vec3 i=floor(p); vec3 f=fract(p); vec3 u=f*f*(3.0-2.0*f);
        return mix(mix(mix(dot(hash(i),f),dot(hash(i+vec3(1,0,0)),f-vec3(1,0,0)),u.x), mix(dot(hash(i+vec3(0,1,0)),f-vec3(0,1,0)),dot(hash(i+vec3(1,1,0)),f-vec3(1,1,0)),u.x),u.y),
                   mix(mix(dot(hash(i+vec3(0,0,1)),f-vec3(0,0,1)),dot(hash(i+vec3(1,0,1)),f-vec3(1,0,1)),u.x), mix(dot(hash(i+vec3(0,1,1)),f-vec3(0,1,1)),dot(hash(i+vec3(1,1,1)),f-vec3(1,1,1)),u.x),u.y),u.z); }`
    // a soft, gently wobbling pearl: warped contour bands of coral and cream over blush, airbrush grain on top
    const solid = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      uniforms,
      vertexShader: `
        uniform float uTime; uniform float uAmp; uniform float uGrow; varying vec3 vPos; varying vec3 vN; varying vec3 vView;
        ${NOISE}
        void main(){
          float n = noise(position * 0.9 + vec3(uTime * 0.18));
          vec3 p = position * (1.0 + n * uAmp) * (0.15 + 0.85 * uGrow);
          vPos = position;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          vN = normalize(normalMatrix * normal);
          vView = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform float uTime; varying vec3 vPos; varying vec3 vN; varying vec3 vView;
        ${NOISE}
        float h2(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
        void main(){
          vec3 q = vPos * 0.75;
          vec3 w = q + 0.9 * vec3(noise(q + uTime * 0.07), noise(q + 4.1 - uTime * 0.06), noise(q + 8.3));
          float ndv = max(dot(normalize(vN), vView), 0.0);
          // mostly concentric rings (from the view angle), bent by slow noise
          float f = noise(w * 0.9 + vec3(0.0, uTime * 0.05, 0.0)) * 1.1 + (1.0 - ndv) * 1.7;
          float g = h2(gl_FragCoord.xy) - 0.5;
          float band = fract(f + g * 0.04);
          vec3 blush = vec3(0.945, 0.80, 0.765);
          vec3 coral = vec3(0.97, 0.46, 0.33);
          vec3 cream = vec3(0.995, 0.925, 0.77);
          // each band: wide blush → soft cream glow → coral line → fade back to blush
          vec3 col = blush;
          col = mix(col, cream, smoothstep(0.38, 0.62, band) * (1.0 - smoothstep(0.7, 0.8, band)) * 0.9);
          col = mix(col, coral, smoothstep(0.66, 0.8, band) * (1.0 - smoothstep(0.82, 1.0, band)) * 0.8);
          // rim: coral edge with a thin cream line just inside, like the lit edge of a soap bubble
          float fr = 1.0 - ndv;
          col = mix(col, cream, smoothstep(0.55, 0.72, fr) * (1.0 - smoothstep(0.75, 0.86, fr)) * 0.7);
          col = mix(col, coral, smoothstep(0.78, 0.97, fr) * 0.85);
          col += g * 0.06;
          gl_FragColor = vec4(col, 1.0);
        }`,
    }))
    const group = new THREE.Group()
    group.add(solid)
    scene.add(group)
    return {
      tick: (t) => {
        uniforms.uTime.value = t
        if (!reduced) uniforms.uGrow.value = Math.min(1, 1 - Math.pow(1 - Math.min(1, t / 3.5), 3))
        group.scale.setScalar(targetScale)
        group.rotation.y = t * 0.12
        group.rotation.x = Math.sin(t * 0.15) * 0.2
      },
      resize: (w, h) => {
        // portrait: tuck a smaller sculpture into the gap between headline and the big number
        const portrait = w < h
        group.position.set(w > 760 ? 2.3 : 1.25, w > 760 ? 0.1 : 1.6, 0)
        camera.position.z = portrait ? 15 : 6.5
      },
    }
  }, { running: active && !reduced, deps: [tk.total] })

  const ref = useTimeline((tl, q) => {
    tl.from(q('.h .w'), { yPercent: 110, stagger: 0.05 }).from(q('.cell'), { opacity: 0, y: 30, stagger: 0.1 }, 0.8).from(q('.total'), { scale: 0.6, opacity: 0, transformOrigin: 'left bottom', duration: 1.5 }, 0.4)
  }, { reduced, active })

  const cells: [string, number, string][] = [
    ['Input', tk.input, 'fresh text sent to Claude'],
    ['Output', tk.output, 'written by Claude'],
    ['Cache read', tk.cacheRead, 'context re-read from cache'],
    ['Cache write', tk.cacheWrite, 'context stored for reuse'],
  ]
  return (
    <div ref={ref} className={`${PAD} grain text-ink`}>
      <canvas ref={canvas} className="absolute inset-0 h-full w-full" aria-hidden />
      <Kicker n="04" className="relative">Token millionaire</Kicker>
      <h2 className="h relative mt-6 max-w-2xl text-[clamp(30px,4.6vw,62px)] leading-[0.98]">
        <Split text={`You consumed ${magnitude} of tokens.`} className="display" />{' '}
        <Split text="And somehow still had questions." className="serif italic" />
      </h2>
      <div className="relative mt-auto">
        <div className="total display text-[clamp(65.3px,12.9vw,190.4px)] leading-[0.8]"><Counter value={tk.total} reduced={reduced} format={fmtCompact} /></div>
        <div className="label mt-2">tokens in total</div>
        <div className="mt-6 grid max-w-3xl grid-cols-2 gap-x-6 gap-y-4 md:grid-cols-4">
          {cells.map(([k, v, s]) => (
            <div key={k} className="cell border-t-2 border-ink pt-2">
              <div className="label">{k}</div>
              <div className="display text-3xl md:text-4xl"><Counter value={v} reduced={reduced} format={fmtCompact} delay={0.6} /></div>
              <div className="text-xs opacity-70">{s}</div>
            </div>
          ))}
        </div>
        {novels >= 0.1 && (
          <p className="cell mt-5 max-w-xl text-sm">
            <span className="serif text-xl italic">Claude’s output alone ≈ {novels >= 10 ? fmtInt(novels) : novels.toFixed(1)} novels.</span>
            <span className="mono mt-1 block text-[11px] opacity-70">Output tokens × 0.75 words ÷ 90,000 words per novel. Cache reads are large because context is re-read every step.</span>
          </p>
        )}
      </div>
    </div>
  )
}

