/** Palettes for the FlowField backdrop: 5 stops from lightest to darkest, plus sparkle colours. */
export interface FlowPalette {
  stops: [string, string, string, string, string]
  /** [light sparkle, accent sparkle] */
  spark: [string, string]
  /** noise thresholds [deep→ribbon, ribbon→bright]; a wider gap means wider light ribbons */
  band?: [number, number]
}

/** The signature look: cream ribbons, terracotta blobs, airbrushed brown. Dark text sits on it. */
export const WARM: FlowPalette = {
  stops: ['#FBE7D0', '#F2C29A', '#E8854F', '#D2602F', '#AE4A22'],
  spark: ['#FFF6EA', '#C9431C'],
  band: [0.27, 0.62],
}

/** Paler warm variant for text-heavy light slides. */
export const WARM_SOFT: FlowPalette = {
  stops: ['#FCF0E2', '#F6DABF', '#F0B990', '#ECA67A', '#E29466'],
  spark: ['#FFFAF3', '#D2552A'],
  band: [0.2, 0.74],
}

/** Coral: lighter, pinker warm bands (cream, blush, coral) behind the pearl on the tokens slide. */
export const CORAL: FlowPalette = {
  stops: ['#FCEBCB', '#F2CDC1', '#F59A7C', '#F47C58', '#EC6A47'],
  spark: ['#FFF8EC', '#D9512C'],
  band: [0.3, 0.6],
}

/** Ember: the same family at night, for light text. */
export const EMBER: FlowPalette = {
  stops: ['#9E3D1A', '#7A2E13', '#4E1C0C', '#2E1008', '#170805'],
  spark: ['#FFE3C4', '#E8743F'],
}

export function mixHex(a: string, b: string, t: number) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16)
  const ch = (sh: number) => Math.round(((pa >> sh) & 255) * (1 - t) + ((pb >> sh) & 255) * t)
  return '#' + [16, 8, 0].map((sh) => ch(sh).toString(16).padStart(2, '0')).join('')
}

export function luminance(hex: string) {
  const n = parseInt(hex.slice(1), 16)
  const lin = (c: number) => { const v = c / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4) }
  return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255)
}

/**
 * Build a palette around a slide's own colour, keeping its foreground legible:
 * light backgrounds (dark text) only get lighter/slightly deeper tints; dark ones stay dark.
 */
export function paletteFrom(bg: string, darkText: boolean): FlowPalette {
  if (darkText) {
    return {
      stops: [mixHex(bg, '#ffffff', 0.55), mixHex(bg, '#ffffff', 0.28), bg, mixHex(bg, '#000000', 0.08), mixHex(bg, '#000000', 0.17)],
      spark: [mixHex(bg, '#ffffff', 0.85), mixHex(bg, '#000000', 0.3)],
    }
  }
  return {
    stops: [mixHex(bg, '#ffffff', 0.2), mixHex(bg, '#ffffff', 0.09), bg, mixHex(bg, '#000000', 0.35), mixHex(bg, '#000000', 0.65)],
    spark: [mixHex(bg, '#ffffff', 0.78), mixHex(bg, '#ffffff', 0.4)],
  }
}

/** Per-slide backdrops, keyed by slide id. */
export const SLIDE_PALETTES: Record<string, FlowPalette> = {
  beginning: WARM,
  time: paletteFrom('#1430ff', false),
  prompts: { stops: ['#3E180B', '#2C1108', '#1B0B06', '#110705', '#0A0505'], spark: ['#F2C29A', '#E8743F'] },
  tokens: CORAL,
  peak: { stops: ['#3A2E8C', '#272063', '#17133F', '#0B0B2B', '#05041A'], spark: ['#FFE7A6', '#8B6CFF'] },
  obsession: paletteFrom('#ff5fa8', true),
  models: WARM_SOFT,
  universe: { stops: ['#1C2142', '#131731', '#0B0E1F', '#070912', '#030408'], spark: ['#E6EBFF', '#7C8CFF'] },
  dna: paletteFrom('#ff4b1f', true),
  streak: paletteFrom('#9ef0c9', true),
  revisions: WARM_SOFT,
  value: paletteFrom('#0f3d2e', false),
  sentence: EMBER,
  card: EMBER,
}
