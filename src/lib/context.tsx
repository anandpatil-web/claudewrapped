import { createContext, useContext, useMemo } from 'react'
import type { WrappedReport } from '../core/types'
import { classify, oneSentence, type ArchetypeResult } from '../core/derive'
import { estimateCost, type CostEstimate } from '../core/pricing'

export interface Derived {
  archetype: ArchetypeResult
  cost: CostEstimate
  sentence: string
  peakHour: number
  peakWeekday: number
  /** deterministic seed for generative art, derived from aggregate metrics only */
  seed: number
}

export interface WrappedState {
  report: WrappedReport
  derived: Derived
  showNames: boolean
  reduced: boolean
  isDemo: boolean
  projectName: (id: string) => string
}

const Ctx = createContext<WrappedState | null>(null)

export function deriveAll(r: WrappedReport): Derived {
  const archetype = classify(r)
  const maxH = Math.max(...r.hours)
  const maxW = Math.max(...r.weekdays)
  let seed = 2166136261
  const mix = (n: number) => { seed = Math.imul(seed ^ Math.round(n), 16777619) >>> 0 }
  mix(r.counts.prompts); mix(r.tokens.output); mix(r.time.activeMinutes); mix(r.projects.length); mix(r.year)
  r.hours.forEach(mix)
  return {
    archetype,
    cost: estimateCost(r.models),
    sentence: oneSentence(r, archetype.archetype),
    peakHour: maxH > 0 ? r.hours.indexOf(maxH) : -1,
    peakWeekday: maxW > 0 ? r.weekdays.indexOf(maxW) : -1,
    seed,
  }
}

export function WrappedProvider({ report, showNames, reduced, children }: { report: WrappedReport; showNames: boolean; reduced: boolean; children: React.ReactNode }) {
  const derived = useMemo(() => deriveAll(report), [report])
  const value = useMemo<WrappedState>(() => ({
    report, derived, showNames, reduced, isDemo: report.source === 'demo',
    projectName: (id: string) => {
      const p = report.projects.find((x) => x.id === id)
      if (!p) return 'Unknown project'
      return showNames ? p.name : p.alias
    },
  }), [report, derived, showNames, reduced])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useWrapped() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useWrapped outside provider')
  return v
}

export function seeded(seed: number) {
  let s = seed >>> 0 || 1
  return () => {
    s ^= s << 13; s >>>= 0
    s ^= s >>> 17
    s ^= s << 5; s >>>= 0
    return s / 4294967296
  }
}
