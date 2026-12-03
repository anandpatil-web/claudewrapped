import { useEffect, useState } from 'react'
import type { WrappedReport } from '../core/types'
import { parseReport } from '../core/report'

const KEY = 'claude-wrapped:report'

/** Only the aggregated report is ever stored, and only after explicit consent. */
export function saveReport(r: WrappedReport) {
  try { localStorage.setItem(KEY, JSON.stringify(r)) } catch { /* storage unavailable */ }
}
export function loadReport(): WrappedReport | null {
  try {
    const s = localStorage.getItem(KEY)
    return s ? parseReport(JSON.parse(s)) : null
  } catch { return null }
}
export function clearReport() {
  try { localStorage.removeItem(KEY) } catch { /* ignore */ }
}

export function usePrefersReducedMotion() {
  const q = '(prefers-reduced-motion: reduce)'
  const [v, setV] = useState(() => typeof matchMedia !== 'undefined' && matchMedia(q).matches)
  useEffect(() => {
    const m = matchMedia(q)
    const h = () => setV(m.matches)
    m.addEventListener('change', h)
    return () => m.removeEventListener('change', h)
  }, [])
  return v
}
