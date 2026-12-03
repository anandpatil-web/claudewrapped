/** Slides 09–12: coding DNA, streak, revision loop, personality. */
import { useMemo } from 'react'
import { useWrapped } from '../lib/context'
import { Counter, Kicker, Split, useCanvas2D, useTimeline } from '../components/kit'
import { drawArchetype, drawFingerprint } from '../art/generative'
import { MONTHS, dateLabel, durationLabel, fmtInt, pct } from '../core/derive'
import type { SlideProps } from '.'

const PAD = 'absolute inset-0 flex flex-col px-5 pb-8 pt-20 md:px-12 md:pb-12 md:pt-24'

// ───────────────────────── 09 — Coding DNA ─────────────────────────
const DNA_COLORS = ['#0d0c0b', '#efe8da', '#1430ff', '#d4ff3f', '#3a0019', '#ffffff']

export function S09DNA({ active }: SlideProps) {
  const { report, derived, reduced } = useWrapped()
  const langs = report.languages.slice(0, 6)
  const totalL = Math.max(1, langs.reduce((s, l) => s + l.count, 0))
  const shares = langs.length ? langs.map((l) => ({ name: l.name, share: l.count / totalL })) : [{ name: 'Unknown', share: 1 }]
  const canvas = useCanvas2D((ctx, w, h, t) => {
    drawFingerprint(ctx, w, h, shares, DNA_COLORS, derived.seed, t, reduced ? 1 : Math.min(1, t / 2.4))
  }, { running: active && !reduced, deps: [derived.seed] })
  const ref = useTimeline((tl, q) => {
    tl.from(q('.h .w'), { yPercent: 110, stagger: 0.06 }).from(q('.lang'), { opacity: 0, x: -30, stagger: 0.08 }, 0.5).from(q('.chip'), { opacity: 0, scale: 0.6, stagger: 0.04, ease: 'back.out(2)' }, 1)
  }, { reduced, active })

  return (
    <div ref={ref} className={`${PAD} grain bg-tomato text-ink`}>
      <div className="absolute inset-y-0 right-[-12vw] w-[78vw] max-w-[780px] md:right-0 md:w-[56vw]" aria-hidden>
        <canvas ref={canvas} className="h-full w-full" />
      </div>
      <Kicker n="09" className="relative">Your coding DNA</Kicker>
      <h2 className="h relative mt-6 text-[clamp(48px,9vw,130px)]"><Split text="You had" className="display" /><br /><Split text="your favourites." className="serif italic" /></h2>
      <div className="relative mt-auto max-w-md">
        <ol className="space-y-1">
          {langs.length ? langs.map((l, i) => (
            <li key={l.name} className="lang flex items-baseline gap-3 border-b border-ink/25 pb-1">
              <span className="h-3 w-3 shrink-0 translate-y-[-2px] rounded-full border border-ink" style={{ background: DNA_COLORS[i % DNA_COLORS.length] }} />
              <span className={`display ${i === 0 ? 'text-5xl' : 'text-2xl'}`}>{l.name}</span>
              <span className="mono ml-auto text-xs tabular">{pct(l.count / totalL)}</span>
            </li>
          )) : <li className="lang text-sm">No file edits recorded this year — no languages to show.</li>}
        </ol>
        {report.frameworks.length > 0 && (
          <div className="mt-5 flex flex-wrap gap-1.5">
            {report.frameworks.slice(0, 8).map((f) => <span key={f.name} className="chip rounded-full border border-ink px-2.5 py-1 text-xs font-semibold">{f.name}</span>)}
          </div>
        )}
        <div className="mono mt-4 grid grid-cols-2 gap-4 text-xs">
          <div><div className="label opacity-70">most-used tools</div>{report.tools.slice(0, 3).map((t) => <div key={t.name}>{t.name} · {fmtInt(t.count)}</div>)}</div>
          <div><div className="label opacity-70">top commands</div>{report.commands.slice(0, 3).map((t) => <div key={t.name}>{t.name} · {fmtInt(t.count)}</div>)}</div>
        </div>
        <p className="mono mt-3 text-[10px] opacity-70">Languages from extensions of files Claude edited; frameworks from file names and shell commands.</p>
      </div>
    </div>
  )
}

// ───────────────────────── 10 — Building streak ─────────────────────────
export function S10Streak({ active }: SlideProps) {
  const { report, reduced } = useWrapped()
  const byDay = useMemo(() => new Map(report.daily.map((d) => [d.date, d])), [report])
  const max = Math.max(1, ...report.daily.map((d) => d.minutes))
  const months = useMemo(() => Array.from({ length: 12 }, (_, m) => {
    const days = new Date(Date.UTC(report.year, m + 1, 0)).getUTCDate()
    const first = new Date(Date.UTC(report.year, m, 1)).getUTCDay()
    return { m, first, days: Array.from({ length: days }, (_, i) => `${report.year}-${String(m + 1).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`) }
  }), [report.year])
  const inStreak = (d: string) => !!report.streak.start && d >= report.streak.start && d <= (report.streak.end ?? '')
  const ref = useTimeline((tl, q) => {
    tl.from(q('.h .w'), { yPercent: 110, stagger: 0.06 })
      .from(q('.day'), { scale: 0, opacity: 0, stagger: { amount: 1.8, grid: 'auto', from: 'start' }, duration: 0.4, ease: 'back.out(2)' }, 0.3)
      .from(q('.streak'), { scale: 0.5, opacity: 0, transformOrigin: 'left bottom', duration: 1.4 }, 1.2)
      .from(q('.meta'), { opacity: 0, y: 16, stagger: 0.1 }, 1.6)
  }, { reduced, active })

  return (
    <div ref={ref} className={`${PAD} grain bg-mint text-[#062a1c]`}>
      <Kicker n="10">Your building streak</Kicker>
      <h2 className="h mt-6 text-[clamp(30px,4.6vw,62px)]"><Split text="Consistency" className="display" /> <Split text="looks good on you." className="serif italic" /></h2>
      <div className="mt-6 grid flex-1 grid-cols-4 content-center gap-x-3 gap-y-4 sm:grid-cols-6 lg:grid-cols-12">
        {months.map(({ m, first, days }) => (
          <div key={m}>
            <div className="label mb-1 text-[9px] opacity-70">{MONTHS[m].slice(0, 3)}</div>
            <div className="grid grid-cols-7 gap-[2px]">
              {Array.from({ length: first }, (_, i) => <span key={`e${i}`} />)}
              {days.map((d) => {
                const v = byDay.get(d)
                const k = v ? Math.max(v.minutes / max, v.prompts ? 0.15 : 0) : 0
                return <span key={d} className="day aspect-square rounded-[2px]" title={`${d}${v ? ` · ${durationLabel(v.minutes)}` : ''}`}
                  style={{ background: inStreak(d) ? '#ff4b1f' : k ? `rgba(6,42,28,${0.2 + k * 0.8})` : 'rgba(6,42,28,0.07)' }} />
              })}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-4 grid items-end gap-6 md:grid-cols-[auto_1fr]">
        <div>
          <div className="streak display text-[clamp(96px,16vw,230px)] leading-[0.8]"><Counter value={report.streak.length} reduced={reduced} /><span className="serif text-[0.3em] italic" style={{ fontWeight: 400 }}> days in a row</span></div>
          {report.streak.start && <div className="mono mt-2 text-xs">{dateLabel(report.streak.start)} → {dateLabel(report.streak.end)} <span className="inline-block h-2 w-2 rounded-sm bg-tomato align-middle" /></div>}
        </div>
        <div className="flex flex-wrap gap-x-10 gap-y-3 md:justify-end">
          <div className="meta"><div className="label opacity-70">most active month</div><div className="display text-3xl">{report.mostActiveMonth !== null ? MONTHS[report.mostActiveMonth] : '—'}</div></div>
          <div className="meta"><div className="label opacity-70">busiest day</div><div className="display text-3xl">{report.busiestDay ? dateLabel(report.busiestDay.date) : '—'}</div><div className="mono text-xs">{report.busiestDay ? `${durationLabel(report.busiestDay.minutes)} · ${fmtInt(report.busiestDay.prompts)} prompts` : ''}</div></div>
        </div>
      </div>
    </div>
  )
}

// ───────────────────────── 11 — The revision loop ─────────────────────────
export function S11Revisions({ active }: SlideProps) {
  const { report, reduced } = useWrapped()
  // only patterns the data actually supports: at least 3 prompts, or 1% of prompts
  const min = Math.max(3, Math.round(report.counts.prompts * 0.01))
  const items = report.revisions.filter((r) => r.count >= min).slice(0, 6)
  const maxC = Math.max(1, ...items.map((i) => i.count))
  const ref = useTimeline((tl, q) => {
    tl.from(q('.h .w'), { yPercent: 110, stagger: 0.05 })
      .from(q('.line'), { xPercent: -30, opacity: 0, stagger: 0.12, duration: 1.2 }, 0.4)
      .from(q('.strike'), { scaleX: 0, transformOrigin: 'left', stagger: 0.12, duration: 0.8, ease: 'power3.inOut' }, 1.2)
      .from(q('.again'), { opacity: 0, y: 30, duration: 1 }, 2)
  }, { reduced, active })

  return (
    <div ref={ref} className={`${PAD} grain paper bg-[#f7f5f0] text-ink`}>
      <Kicker n="11">The revision loop</Kicker>
      <h2 className="h mt-6 max-w-3xl text-[clamp(30px,4.6vw,62px)] leading-[0.98]"><Split text="Make it better." className="display" /> <Split text="Now make it better again." className="serif italic text-tomato" /></h2>
      <div className="mt-auto space-y-1">
        {items.length ? items.map((it, i) => (
          <div key={it.id} className="line flex items-baseline gap-4 overflow-hidden">
            <span className="relative inline-block whitespace-nowrap display" style={{ fontSize: `clamp(26px, ${2.4 + (it.count / maxC) * 5.4}vw, ${40 + (it.count / maxC) * 80}px)`, color: i === 0 ? '#ff4b1f' : undefined }}>
              “{it.label}”
              {i > 0 && <span className="strike absolute left-0 top-[55%] h-[0.06em] w-full bg-ink/80" />}
            </span>
            <span className="mono ml-auto shrink-0 text-sm tabular">×{fmtInt(it.count)}</span>
          </div>
        )) : <p className="serif text-3xl italic">No recurring instruction showed up often enough to call it a pattern. You said it once and meant it.</p>}
      </div>
      <p className="again mono mt-6 max-w-xl text-[11px] text-ink/60">Matched locally with simple keyword rules; a prompt can match more than one pattern. Shown only when a pattern appears in at least {min} prompts. Your prompts are never displayed or stored.</p>
    </div>
  )
}

// ───────────────────────── 12 — Personality ─────────────────────────
export function S12Personality({ active }: SlideProps) {
  const { derived, reduced } = useWrapped()
  const a = derived.archetype.archetype
  const [bg, ink, a1] = a.palette
  const canvas = useCanvas2D((ctx, w, h, t) => drawArchetype(ctx, w, h, a.id, a.palette, derived.seed, t), { running: active && !reduced, deps: [a.id] })
  const ref = useTimeline((tl, q) => {
    tl.from(q('.art'), { clipPath: 'circle(0% at 50% 50%)', duration: 1.8, ease: 'expo.inOut' })
      .from(q('.pre'), { opacity: 0, y: 10 }, 0.6)
      .from(q('.name .ch'), { yPercent: 110, stagger: 0.03, duration: 1.2 }, 0.8)
      .from(q('.meta'), { opacity: 0, y: 20, stagger: 0.1 }, 1.4)
  }, { reduced, active })

  return (
    <div ref={ref} className={`${PAD} grain`} style={{ background: bg, color: ink }}>
      <div className="art absolute inset-x-0 top-0 h-[52%] md:inset-y-0 md:left-auto md:right-0 md:h-full md:w-[48%]" style={{ clipPath: 'circle(100% at 50% 50%)' }}>
        <canvas ref={canvas} className="h-full w-full" aria-hidden />
      </div>
      <Kicker n="12" className="relative">Your AI personality</Kicker>
      <div className="relative mt-auto md:max-w-[50%]">
        <div className="pre serif text-2xl italic" style={{ color: a1 }}>You are</div>
        <h2 className="name display text-[clamp(56px,9vw,140px)]"><Split text={a.name} by="char" /></h2>
        <p className="meta serif mt-3 text-2xl italic">{a.tagline}</p>
        <p className="meta mt-3 max-w-lg text-[15px] leading-snug opacity-85">{a.description}</p>
        <div className="mt-6 grid grid-cols-3 gap-4">
          {derived.archetype.stats.map((s) => (
            <div key={s.label} className="meta border-t-2 pt-2" style={{ borderColor: ink }}>
              <div className="display text-2xl md:text-4xl">{s.value}</div>
              <div className="label mt-1 text-[9px] opacity-75">{s.label}</div>
            </div>
          ))}
        </div>
        <p className="meta mono mt-4 text-[10px] opacity-60">Rule-based: highest of eight behavioural scores. See methodology for every score.</p>
      </div>
    </div>
  )
}
