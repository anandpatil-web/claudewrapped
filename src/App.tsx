import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence } from 'motion/react'
import type { WrappedReport } from './core/types'
import { parseReport } from './core/report'
import { Landing } from './screens/Landing'
import { ImportSheet, type ImportOptions } from './screens/ImportSheet'
import { Processing, type ProgressState } from './screens/Processing'
import { Reveal } from './screens/Reveal'
import { Methodology } from './screens/Methodology'
import { WrappedProvider } from './lib/context'
import { clearReport, loadReport, saveReport, usePrefersReducedMotion } from './lib/settings'
import type { PickedFile } from './lib/files'
import type { WorkerOut } from './lib/ingest.worker'

// the story (Three.js, GSAP slides, share card) loads only when needed, keeping the landing light
const Story = lazy(() => import('./screens/Story').then((m) => ({ default: m.Story })))

type Phase = 'landing' | 'processing' | 'reveal' | 'story'
const PHASE_STAGE = { scan: 0, read: 1, tokens: 2, patterns: 3, connect: 4 } as const

export default function App() {
  const reduced = usePrefersReducedMotion()
  const [phase, setPhase] = useState<Phase>('landing')
  const [importOpen, setImportOpen] = useState(false)
  const [methodOpen, setMethodOpen] = useState(false)
  const [report, setReport] = useState<WrappedReport | null>(null)
  const [years, setYears] = useState<{ year: number; prompts: number }[]>([])
  const [error, setError] = useState<string | null>(null)
  const [showNames, setShowNames] = useState(true)
  const [saved, setSaved] = useState(() => !!loadReport())
  const [progress, setProgress] = useState<ProgressState>({ stage: 0, filesDone: 0, filesTotal: 0, bytesDone: 0, bytesTotal: 0, records: 0, prompts: 0 })
  const worker = useRef<Worker | null>(null)
  const opts = useRef<ImportOptions>({ threshold: 15, remember: false })
  const reportReady = useRef(false)
  const processingDone = useRef(false)

  const killWorker = () => { worker.current?.terminate(); worker.current = null }

  const reset = useCallback(() => {
    killWorker()
    clearReport()
    setSaved(false)
    setReport(null)
    setYears([])
    setError(null)
    setMethodOpen(false)
    setPhase('landing')
  }, [])

  const accept = (r: WrappedReport) => {
    setReport(r)
    if (opts.current.remember && r.source !== 'demo') { saveReport(r); setSaved(true) }
  }

  const maybeReveal = () => { if (reportReady.current && processingDone.current) setPhase('reveal') }

  const startImport = (files: PickedFile[], o: ImportOptions, chats: PickedFile[] = []) => {
    opts.current = o
    setError(null)
    setImportOpen(false)
    killWorker()
    reportReady.current = false
    processingDone.current = false
    setProgress({ stage: 0, filesDone: 0, filesTotal: files.length + chats.length, bytesDone: 0, bytesTotal: [...files, ...chats].reduce((s, f) => s + f.file.size, 0), records: 0, prompts: 0 })
    setPhase('processing')
    const w = new Worker(new URL('./lib/ingest.worker.ts', import.meta.url), { type: 'module' })
    worker.current = w
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
    w.onmessage = (e: MessageEvent<WorkerOut>) => {
      const m = e.data
      if (m.type === 'progress') setProgress({ stage: PHASE_STAGE[m.phase], filesDone: m.filesDone, filesTotal: m.filesTotal, bytesDone: m.bytesDone, bytesTotal: m.bytesTotal, records: m.records, prompts: m.prompts })
      else if (m.type === 'parsed') {
        setYears(m.years)
        const now = new Date().getFullYear()
        const year = m.years.find((y) => y.year === now && y.prompts > 0)?.year ?? m.years.find((y) => y.prompts > 0)?.year ?? m.years[0]?.year
        w.postMessage({ type: 'report', year, threshold: o.threshold, timeZone: tz })
      } else if (m.type === 'report') {
        accept(m.report)
        reportReady.current = true
        setProgress((p) => ({ ...p, stage: 5 }))
        maybeReveal()
      } else if (m.type === 'error') {
        setError(m.message)
        setPhase('landing')
        setImportOpen(true)
      }
    }
    w.onerror = (e) => { setError(e.message || 'Something went wrong while reading your files.'); setPhase('landing'); setImportOpen(true) }
    w.postMessage({ type: 'parse', files, chats })
  }

  const importReport = (json: unknown, o: ImportOptions) => {
    try {
      opts.current = o
      const r = parseReport(json)
      accept(r)
      setYears(r.availableYears.map((y) => ({ year: y, prompts: y === r.year ? r.counts.prompts : 0 })).filter((y) => y.year === r.year))
      setImportOpen(false)
      setPhase('reveal')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Invalid report')
    }
  }

  const changeYear = (year: number) => {
    worker.current?.postMessage({ type: 'report', year, threshold: opts.current.threshold, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone })
  }

  const startDemo = async () => {
    const { demoReport } = await import('./core/demo')
    opts.current = { threshold: 15, remember: false }
    const r = demoReport()
    setReport(r)
    setYears([{ year: r.year, prompts: r.counts.prompts }])
    setPhase('story')
  }

  useEffect(() => () => killWorker(), [])
  useEffect(() => { window.scrollTo(0, 0) }, [phase])

  const onProcessingDone = useCallback(() => { processingDone.current = true; maybeReveal() }, [])

  return (
    <>
      {phase === 'landing' && (
        <Landing reduced={reduced} onStart={() => setImportOpen(true)} onDemo={startDemo} hasSaved={saved}
          onResume={() => { const r = loadReport(); if (r) { setReport(r); setYears([{ year: r.year, prompts: r.counts.prompts }]); setPhase('reveal') } }} />
      )}
      {phase === 'processing' && <Processing progress={progress} onDone={onProcessingDone} reduced={reduced} />}
      {report && phase === 'reveal' && (
        <Reveal report={report} years={years} onYear={changeYear} onBegin={() => setPhase('story')} onMethod={() => setMethodOpen(true)} onReset={reset} reduced={reduced} />
      )}
      {report && phase === 'story' && (
        <WrappedProvider report={report} showNames={showNames} reduced={reduced}>
          <Suspense fallback={<div className="fixed inset-0 bg-ink" />}>
          <Story onExit={() => setPhase(report.source === 'demo' ? 'landing' : 'reveal')} onMethod={() => setMethodOpen(true)} onToggleNames={() => setShowNames((s) => !s)} onReset={reset} />
          </Suspense>
        </WrappedProvider>
      )}
      <AnimatePresence>
        {importOpen && <ImportSheet key="import" onClose={() => setImportOpen(false)} onFiles={startImport} onReport={importReport} error={error} />}
        {methodOpen && report && <Methodology key="method" report={report} onClose={() => setMethodOpen(false)} onReset={reset} saved={saved} />}
      </AnimatePresence>
    </>
  )
}
