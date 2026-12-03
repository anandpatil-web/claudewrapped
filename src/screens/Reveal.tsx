import type { WrappedReport } from '../core/types'
import { dateLabel, fmtInt } from '../core/derive'
import { useTimeline } from '../components/kit'
import { FlowField } from '../art/FlowField'
import { WARM_SOFT } from '../art/palettes'

export function Reveal({ report, years, onYear, onBegin, onMethod, onReset, reduced }: {
  report: WrappedReport
  years: { year: number; prompts: number }[]
  onYear: (y: number) => void
  onBegin: () => void
  onMethod: () => void
  onReset: () => void
  reduced: boolean
}) {
  const c = report.coverage
  const empty = report.counts.prompts === 0 && report.time.activeMinutes === 0
  const ref = useTimeline((tl, q) => {
    tl.from(q('.r'), { yPercent: 120, stagger: 0.1, duration: 1.3 })
      .from(q('.f'), { opacity: 0, y: 20, stagger: 0.06, duration: 0.9 }, '-=0.8')
  }, { reduced, deps: [report.year] })

  return (
    <main ref={ref} className="grain relative isolate flex min-h-[100svh] flex-col justify-between overflow-hidden bg-paper px-5 py-6 text-ink md:px-10 md:py-10">
      <FlowField palette={WARM_SOFT} seed={5} animate={!reduced} className="absolute inset-0 -z-10 h-full w-full" />
      <div className="f flex items-center justify-between">
        <span className="label">Your data, at a glance</span>
        <button className="label underline-offset-4 hover:underline" onClick={onMethod}>Coverage & methodology</button>
      </div>

      <div>
        <div className="f label mb-4">{!c.chat ? 'Your transcripts cover' : c.files ? 'Your Claude Code and claude.ai history covers' : 'Your claude.ai chats cover'}</div>
        <h1 className="display text-[clamp(32.6px,7.1vw,115.6px)]">
          <span className="block overflow-hidden"><span className="r block">{dateLabel(c.yearFirst, report.timezone)}</span></span>
          <span className="block overflow-hidden"><span className="r serif block italic text-tomato" style={{ fontWeight: 400 }}>to</span></span>
          <span className="block overflow-hidden"><span className="r block">{dateLabel(c.yearLast, report.timezone, { month: 'long', day: 'numeric', year: 'numeric' })}</span></span>
        </h1>
        {c.yearFirst && new Date(c.yearFirst).getMonth() > 0 && (
          <p className="f mt-5 max-w-xl text-ink/70">Claude Code keeps a limited local history, so anything before this date isn’t in your files. Your Wrapped only tells the part of the year it can see.</p>
        )}
      </div>

      <div className="f grid gap-6 md:grid-cols-[1fr_auto] md:items-end">
        <div className="mono grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
          {c.chat
            ? <div><div className="label opacity-60">chats + transcripts</div><div className="tabular text-lg">{fmtInt(report.counts.chatConversations ?? 0)} + {fmtInt(c.files)}</div></div>
            : <div><div className="label opacity-60">transcripts</div><div className="tabular text-lg">{fmtInt(c.files)}</div></div>}
          <div><div className="label opacity-60">records</div><div className="tabular text-lg">{fmtInt(c.parsedRecords)}</div></div>
          <div><div className="label opacity-60">duplicates removed</div><div className="tabular text-lg">{fmtInt(c.duplicateRecords)}</div></div>
          <div><div className="label opacity-60">your prompts</div><div className="tabular text-lg">{fmtInt(report.counts.prompts)}</div></div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {years.length > 1 && (
            <label className="label flex items-center gap-2">
              Year
              <select className="mono rounded-full border border-ink/25 bg-transparent px-3 py-2" value={report.year} onChange={(e) => onYear(+e.target.value)}>
                {years.map((y) => <option key={y.year} value={y.year}>{y.year} · {fmtInt(y.prompts)} prompts</option>)}
              </select>
            </label>
          )}
          <button className="btn border border-ink/25 hover:border-ink" onClick={onReset}>Start over</button>
          <button className="btn bg-ink text-paper hover:bg-tomato disabled:opacity-40" onClick={onBegin} disabled={empty}>
            {empty ? 'Nothing to wrap yet' : <>Begin <span aria-hidden>→</span></>}
          </button>
        </div>
      </div>
      {empty && <p className="f mt-4 text-sm text-ink/70">We couldn’t find any human prompts or activity for {report.year}. Try another year, or check that you selected the <span className="mono">projects</span> folder.</p>}
    </main>
  )
}
