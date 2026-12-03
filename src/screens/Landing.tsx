import { NeuralField } from '../art/NeuralField'
import { FlowField } from '../art/FlowField'
import { WARM } from '../art/palettes'
import { useTimeline } from '../components/kit'

const TICKER = ['prompts', 'late nights', 'tokens', 'side projects', '“one more change”', 'refactors', 'bugs squashed', 'ideas', 'context windows', 'commits', 'detours', 'breakthroughs']

export function Landing({ onStart, onDemo, reduced, hasSaved, onResume }: { onStart: () => void; onDemo: () => void; reduced: boolean; hasSaved: boolean; onResume: () => void }) {
  const ref = useTimeline((tl, q) => {
    tl.from(q('.l1 .w'), { yPercent: 110, stagger: 0.08, duration: 1.4 })
      .from(q('.l2 .w'), { yPercent: 110, stagger: 0.06, duration: 1.4 }, '-=1.1')
      .from(q('.fade'), { opacity: 0, y: 24, stagger: 0.08, duration: 1 }, '-=0.9')
      .from(q('.rule'), { scaleX: 0, transformOrigin: 'left', duration: 1.6 }, '-=1.4')
  }, { reduced })

  return (
    <main ref={ref} className="grain relative flex min-h-[100svh] flex-col overflow-hidden bg-[#e8854f] text-ink">
      <FlowField palette={WARM} seed={3} animate={!reduced} />
      <NeuralField reduced={reduced} />

      <header className="fade relative z-10 flex items-center justify-between px-5 pt-5 md:px-10 md:pt-8">
        <div className="flex items-center gap-2">
          <span className="inline-block h-3 w-3 rounded-full bg-ember" />
          <span className="label">Claude Wrapped ’26</span>
        </div>
        <span className="label hidden opacity-60 sm:block">Unofficial · Not affiliated with Anthropic</span>
      </header>

      <section className="relative z-10 flex flex-1 flex-col justify-center px-5 pb-6 pt-10 md:px-10">
        <h1 className="display text-[clamp(43.5px,10.5vw,168.6px)]">
          <span className="l1 block">
            {['You', 'had', 'a', 'year.'].map((w, i) => (
              <span key={i} className="inline-block overflow-hidden pb-[0.06em] align-bottom"><span className="w inline-block">{w}&nbsp;</span></span>
            ))}
          </span>
          <span className="l2 serif block text-[0.62em] italic leading-[0.95] tracking-[-0.03em] text-ember" style={{ fontWeight: 400 }}>
            {['Claude', 'was', 'there', 'for', 'it.'].map((w, i) => (
              <span key={i} className="inline-block overflow-hidden pb-[0.1em] align-bottom"><span className="w inline-block">{w}&nbsp;</span></span>
            ))}
          </span>
        </h1>

        <div className="rule mt-8 h-px w-full bg-ink/25 md:mt-12" />

        <div className="mt-6 grid gap-8 md:mt-8 md:grid-cols-[1.1fr_1fr] md:items-end">
          <p className="fade max-w-xl text-[clamp(17px,1.6vw,22px)] leading-snug text-ink/85">
            Discover the prompts, projects, late nights and countless ideas that defined your year with AI.
          </p>
          <div className="fade flex flex-col gap-4 md:items-end">
            <div className="flex flex-wrap gap-3">
              <button className="btn bg-ink text-paper hover:bg-ember" onClick={onStart}>
                Reveal my 2026 <span aria-hidden>→</span>
              </button>
              <button className="btn border border-ink/40 text-ink hover:border-ink hover:bg-ink/5" onClick={onDemo}>
                Explore a demo
              </button>
            </div>
            {hasSaved && (
              <button className="label text-left text-ember underline-offset-4 hover:underline md:text-right" onClick={onResume}>
                ↺ Replay your saved Wrapped
              </button>
            )}
            <p className="label flex items-center gap-2 text-ink/70">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden><rect x="4" y="10" width="16" height="11" rx="2" stroke="currentColor" strokeWidth="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" stroke="currentColor" strokeWidth="2" /></svg>
              Your conversations stay on your device.
            </p>
          </div>
        </div>
      </section>

      <div className="fade relative z-10 overflow-hidden border-t border-ink/15 py-3" aria-hidden>
        <div className={`flex w-max gap-10 whitespace-nowrap ${reduced ? '' : 'animate-[marquee_40s_linear_infinite]'}`}>
          {[...TICKER, ...TICKER, ...TICKER].map((t, i) => (
            <span key={i} className="serif text-2xl italic text-ink/60">{t} <span className="not-italic text-ember">✦</span></span>
          ))}
        </div>
      </div>
      <style>{`@keyframes marquee { to { transform: translateX(-33.333%) } }`}</style>
    </main>
  )
}
