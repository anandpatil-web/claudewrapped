import { motion } from 'motion/react'
import type { WrappedReport } from '../core/types'
import { deriveAll } from '../lib/context'
import { ARCHETYPES, WORDS_PER_NOVEL, WORDS_PER_TOKEN, dateLabel, fmtInt, pct } from '../core/derive'
import { PRICING_AS_OF } from '../core/pricing'

export function Methodology({ report, onClose, onReset, saved }: { report: WrappedReport; onClose: () => void; onReset: () => void; saved: boolean }) {
  const d = deriveAll(report)
  const c = report.coverage
  const versions = c.versions.length ? `${c.versions[0]} – ${c.versions[c.versions.length - 1]}` : 'unknown'
  return (
    <motion.div className="fixed inset-0 z-[60] flex justify-end bg-ink/60" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.aside
        role="dialog" aria-modal="true" aria-labelledby="method-title"
        className="paper h-full w-full max-w-xl overflow-y-auto bg-paper p-6 text-ink md:p-10"
        initial={{ x: 80 }} animate={{ x: 0 }} exit={{ x: 80 }} transition={{ type: 'spring', damping: 30, stiffness: 260 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between">
          <h2 id="method-title" className="display text-5xl">Coverage &<br /><span className="serif italic" style={{ fontWeight: 400 }}>methodology</span></h2>
          <button className="label rounded-full border border-ink/30 px-3 py-2 hover:bg-ink hover:text-paper" onClick={onClose}>Close ✕</button>
        </div>
        {report.source === 'demo' && <p className="mt-4 rounded-xl bg-tomato/15 p-3 text-sm font-semibold">You are viewing synthetic demo data. None of these numbers belong to a real person.</p>}

        <Section title="Data coverage">
          <Row k="Year" v={String(report.year)} />
          <Row k="Range in your files" v={`${dateLabel(c.yearFirst, report.timezone, { month: 'short', day: 'numeric' })} – ${dateLabel(c.yearLast, report.timezone, { month: 'short', day: 'numeric', year: 'numeric' })}`} />
          <Row k="Transcript files" v={fmtInt(c.files)} />
          <Row k="Records parsed" v={fmtInt(c.parsedRecords)} />
          <Row k="Duplicate records removed" v={fmtInt(c.duplicateRecords)} />
          <Row k="Streamed reply blocks merged" v={fmtInt(c.duplicateAssistantBlocks)} />
          <Row k="Unreadable lines skipped" v={fmtInt(c.corruptLines)} />
          {c.chat && <>
            <Row k="claude.ai conversations (this year)" v={fmtInt(report.counts.chatConversations ?? 0)} />
            <Row k="claude.ai prompts / replies (this year)" v={`${fmtInt(report.counts.chatPrompts ?? 0)} / ${fmtInt(report.counts.chatResponses ?? 0)}`} />
            <Row k="claude.ai export range" v={`${dateLabel(c.chat.firstTimestamp, report.timezone, { month: 'short', day: 'numeric', year: 'numeric' })} – ${dateLabel(c.chat.lastTimestamp, report.timezone, { month: 'short', day: 'numeric', year: 'numeric' })}`} />
          </>}
          <Row k="Claude Code versions" v={versions} />
          <Row k="Time zone" v={report.timezone} />
          <Row k="Source" v={report.source === 'cli' ? 'CLI report' : report.source === 'demo' ? 'Synthetic demo' : 'Browser import'} />
          {c.notes.map((n, i) => <p key={i} className="mt-2 text-sm text-ink/70">• {n}</p>)}
        </Section>

        <Section title="How the numbers are made">
          <P><b>Prompts</b> are messages you typed (text, images or slash commands). Tool results, subagent instructions, system reminders, compaction summaries and interruptions are excluded.</P>
          <P><b>claude.ai chats</b> (when you add the data export) contribute your messages as prompts and every message time to active time, hours, heatmap and streaks. Each conversation is its own session but isn’t counted as a Claude Code session, project or longest session. The export holds no token counts, models or tool calls, so those slides stay Claude Code only. Message text is classified in this tab and then dropped.</P>
          <P><b>Responses</b> are unique assistant messages. Claude Code writes each reply once per content block; those blocks are merged by message id so nothing is counted twice. Subagent replies ({fmtInt(report.counts.subagentResponses)}) are counted separately.</P>
          <P><b>Estimated active time</b>: every timestamp from every session is merged onto one timeline. Consecutive events less than {report.inactivityMinutes} minutes apart form an active stretch; longer gaps are breaks. Parallel sessions are therefore never double counted. This is an estimate of activity, not screen time.</P>
          <P><b>Tokens</b> come from the usage block of each unique reply: input, output, cache reads and cache writes are reported separately. Cache reads dominate in agentic coding because context is re-read on every step.</P>
          <P><b>Book equivalents</b> assume {WORDS_PER_TOKEN} words per token and {fmtInt(WORDS_PER_NOVEL)} words per novel, applied to output tokens only.</P>
          <P><b>API-equivalent value</b> multiplies tokens by Anthropic’s public per-model list prices (as of {PRICING_AS_OF}; cache writes at 1.25× or 2× input, cache reads at the listed rate). Models without reliable pricing are left out ({pct(d.cost.pricedShare)} of tokens priced). It is not what you paid, and not money saved.</P>
          <P><b>Languages</b> come from the extensions of files Claude wrote or edited; <b>frameworks</b> from file names and shell commands; <b>revision patterns</b> from keyword rules run on your prompts in this tab — only the counts are kept.</P>
        </Section>

        <Section title="Your archetype, explained">
          <P>Each archetype is scored from 0 to 1 with a simple rule. The highest score wins.</P>
          <div className="mt-3 space-y-2">
            {d.archetype.scores.map((s) => (
              <div key={s.id}>
                <div className="flex justify-between text-sm"><span className="font-semibold">{ARCHETYPES[s.id].name}</span><span className="mono tabular">{s.score.toFixed(2)}</span></div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-ink/10"><div className="h-full bg-tomato" style={{ width: `${s.score * 100}%` }} /></div>
                <div className="mt-1 text-xs text-ink/60">{s.reason}</div>
              </div>
            ))}
          </div>
        </Section>

        <Section title="Privacy">
          <P>Transcripts are parsed in a Web Worker inside this tab. The app makes no network requests with your data and sends nothing to AI services. Prompt text, code, file paths and tool output never leave the worker — only the aggregated report you see here.</P>
          <P>{saved ? 'Your aggregated report is currently saved in this browser.' : 'Nothing is saved: closing the tab forgets everything.'}</P>
          <button className="btn mt-3 bg-ink text-paper hover:bg-tomato" onClick={onReset}>Reset & clear imported data</button>
        </Section>
      </motion.aside>
    </motion.div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-10 border-t border-ink/15 pt-5">
      <h3 className="label mb-3">{title}</h3>
      {children}
    </section>
  )
}
const Row = ({ k, v }: { k: string; v: string }) => (
  <div className="flex justify-between gap-4 border-b border-ink/10 py-2 text-sm"><span className="text-ink/65">{k}</span><span className="mono tabular text-right">{v}</span></div>
)
const P = ({ children }: { children: React.ReactNode }) => <p className="mt-3 text-sm leading-relaxed text-ink/80">{children}</p>
