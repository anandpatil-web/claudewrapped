/**
 * Public Anthropic API list prices, USD per million tokens (first-party API, standard speed).
 * Cache writes: 5-minute TTL = 1.25× input, 1-hour TTL = 2× input. Cache read prices are listed explicitly
 * because newer models deviate from the usual 0.1× multiplier.
 * Source: Anthropic model & pricing documentation, as of 2026-11. Update `PRICING_AS_OF` when editing.
 */
export const PRICING_AS_OF = '2026-11'

export interface Price {
  input: number
  output: number
  cacheRead: number
}

interface ModelDef {
  match: RegExp
  label: string
  family: 'Opus' | 'Sonnet' | 'Haiku' | 'Fable' | 'Mythos' | 'Other'
  price?: Price
}

const p = (input: number, output: number, cacheRead = input * 0.1): Price => ({ input, output, cacheRead })

// Order matters: first match wins.
const MODELS: ModelDef[] = [
  { match: /fable-5-2/, label: 'Fable 5.2', family: 'Fable', price: p(8, 40, 0.2) },
  { match: /fable-5-1/, label: 'Fable 5.1', family: 'Fable', price: p(10, 50, 0.25) },
  { match: /fable-5(?!-\d)/, label: 'Fable 5', family: 'Fable', price: p(10, 50, 1) },
  { match: /mythos-5-2/, label: 'Mythos 5.2', family: 'Mythos', price: p(8, 40, 0.2) },
  { match: /mythos-5-1/, label: 'Mythos 5.1', family: 'Mythos', price: p(10, 50, 0.25) },
  { match: /mythos-5(?!-\d)/, label: 'Mythos 5', family: 'Mythos', price: p(10, 50, 1) },
  { match: /opus-5-5/, label: 'Opus 5.5', family: 'Opus', price: p(4, 20, 0.2) },
  { match: /opus-5(?!-\d)/, label: 'Opus 5', family: 'Opus', price: p(5, 25) },
  { match: /opus-4-8/, label: 'Opus 4.8', family: 'Opus', price: p(5, 25) },
  { match: /opus-4-7/, label: 'Opus 4.7', family: 'Opus', price: p(5, 25) },
  { match: /opus-4-6/, label: 'Opus 4.6', family: 'Opus', price: p(5, 25) },
  { match: /opus-4-5/, label: 'Opus 4.5', family: 'Opus', price: p(5, 25) },
  { match: /opus-4-1/, label: 'Opus 4.1', family: 'Opus', price: p(15, 75) },
  { match: /opus-4(?!-\d)/, label: 'Opus 4', family: 'Opus', price: p(15, 75) },
  { match: /sonnet-5-5/, label: 'Sonnet 5.5', family: 'Sonnet', price: p(2, 10, 0.1) },
  { match: /sonnet-5(?!-\d)/, label: 'Sonnet 5', family: 'Sonnet', price: p(2, 10) },
  { match: /sonnet-4-6/, label: 'Sonnet 4.6', family: 'Sonnet', price: p(3, 15) },
  { match: /sonnet-4-5/, label: 'Sonnet 4.5', family: 'Sonnet', price: p(3, 15) },
  { match: /sonnet-4(?!-\d)/, label: 'Sonnet 4', family: 'Sonnet', price: p(3, 15) },
  { match: /haiku-5-5/, label: 'Haiku 5.5', family: 'Haiku', price: p(0.1, 0.5, 0.01) },
  { match: /haiku-4-5/, label: 'Haiku 4.5', family: 'Haiku', price: p(1, 5) },
  { match: /3-7-sonnet/, label: 'Sonnet 3.7', family: 'Sonnet', price: p(3, 15) },
  { match: /3-5-haiku/, label: 'Haiku 3.5', family: 'Haiku', price: p(0.8, 4) },
  // Families without reliable pricing still get a readable label
  { match: /opus/, label: 'Opus', family: 'Opus' },
  { match: /sonnet/, label: 'Sonnet', family: 'Sonnet' },
  { match: /haiku/, label: 'Haiku', family: 'Haiku' },
  { match: /fable/, label: 'Fable', family: 'Fable' },
]

export function modelInfo(model: string): { label: string; family: ModelDef['family']; price?: Price } {
  const id = model.toLowerCase()
  for (const m of MODELS) if (m.match.test(id)) return { label: m.label, family: m.family, price: m.price }
  return { label: model, family: 'Other' }
}

export interface CostLine {
  model: string
  label: string
  priced: boolean
  input: number
  output: number
  cacheRead: number
  cacheWrite: number
  total: number
}

export interface CostEstimate {
  lines: CostLine[]
  total: number
  /** share of all tokens that could be priced (0..1) */
  pricedShare: number
  unpricedModels: string[]
}

export function estimateCost(models: {
  model: string; label: string; input: number; output: number; cacheRead: number; cacheWrite5m: number; cacheWrite1h: number
}[]): CostEstimate {
  const lines: CostLine[] = []
  let total = 0, pricedTokens = 0, allTokens = 0
  const unpriced: string[] = []
  for (const m of models) {
    const toks = m.input + m.output + m.cacheRead + m.cacheWrite5m + m.cacheWrite1h
    allTokens += toks
    const info = modelInfo(m.model)
    if (!info.price) {
      if (toks > 0) unpriced.push(m.label)
      lines.push({ model: m.model, label: m.label, priced: false, input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 })
      continue
    }
    const pr = info.price
    const line: CostLine = {
      model: m.model, label: m.label, priced: true,
      input: (m.input / 1e6) * pr.input,
      output: (m.output / 1e6) * pr.output,
      cacheRead: (m.cacheRead / 1e6) * pr.cacheRead,
      cacheWrite: (m.cacheWrite5m / 1e6) * pr.input * 1.25 + (m.cacheWrite1h / 1e6) * pr.input * 2,
      total: 0,
    }
    line.total = line.input + line.output + line.cacheRead + line.cacheWrite
    total += line.total
    pricedTokens += toks
    lines.push(line)
  }
  lines.sort((a, b) => b.total - a.total)
  return { lines, total, pricedShare: allTokens ? pricedTokens / allTokens : 0, unpricedModels: unpriced }
}
