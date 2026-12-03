/** The shareable Wrapped card, rendered at exact export pixel sizes. */
import { useEffect, useState } from 'react'
import { drawArchetype } from '../art/generative'
import { fmtCompact, fmtInt } from '../core/derive'
import { useWrapped } from '../lib/context'

const DISPLAY = '"Unbounded", "Bricolage Grotesque", system-ui, sans-serif'

export const FORMATS = {
  story: { w: 1080, h: 1920, label: 'Story', hint: '1080 × 1920 · Instagram Story' },
  post: { w: 1080, h: 1350, label: 'Post', hint: '1080 × 1350 · Instagram post' },
  wide: { w: 1600, h: 900, label: 'Wide', hint: '1600 × 900 · X & LinkedIn' },
} as const
export type FormatId = keyof typeof FORMATS

export interface PosterOptions {
  format: FormatId
  showProject: boolean
}

function useArtDataUrl(w: number, h: number) {
  const { derived } = useWrapped()
  const a = derived.archetype.archetype
  const [url, setUrl] = useState<string>('')
  useEffect(() => {
    const c = document.createElement('canvas')
    c.width = w; c.height = h
    const ctx = c.getContext('2d')!
    drawArchetype(ctx, w, h, a.id, a.palette, derived.seed, 3.3)
    setUrl(c.toDataURL('image/png'))
  }, [w, h, a.id, derived.seed, a.palette])
  return url
}

export function Poster({ format, showProject, id }: PosterOptions & { id?: string }) {
  const { report, derived, projectName, isDemo } = useWrapped()
  const F = FORMATS[format]
  const u = Math.min(F.w, F.h) / 1080
  const wide = format === 'wide'
  const a = derived.archetype.archetype
  const [bg, ink, a1, a2] = a.palette
  const artW = wide ? Math.round(F.w * 0.42) : F.w
  const artH = wide ? F.h : Math.round(F.h * (format === 'story' ? 0.36 : 0.3))
  const art = useArtDataUrl(artW, artH)
  const fav = report.models[0]?.label ?? '—'
  const top = report.projects[0]
  const stats: [string, string][] = [
    ['Est. active hours', fmtInt(report.time.activeMinutes / 60)],
    ['Prompts', fmtInt(report.counts.prompts)],
    ['Tokens', fmtCompact(report.tokens.total)],
    ['Projects explored', fmtInt(report.projects.length)],
    ['Favourite model', fav],
  ]
  if (showProject && top) stats.push(['Top project', projectName(top.id)])

  return (
    <div id={id} style={{ width: F.w, height: F.h, background: bg, color: ink, display: 'flex', flexDirection: wide ? 'row' : 'column', overflow: 'hidden', position: 'relative', fontFamily: '"Bricolage Grotesque", system-ui, sans-serif' }}>
      {art && <img src={art} alt="" style={{ width: artW, height: artH, display: 'block', flexShrink: 0 }} />}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', padding: `${56 * u}px ${64 * u}px ${52 * u}px` }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontFamily: '"JetBrains Mono", monospace', fontSize: 20 * u, letterSpacing: '0.14em', textTransform: 'uppercase' }}>
          <span>Claude Wrapped</span>
          <span style={{ background: ink, color: bg, borderRadius: 999, padding: `${6 * u}px ${14 * u}px` }}>{isDemo ? 'Demo data' : report.year}</span>
        </div>
        <div style={{ fontFamily: DISPLAY, fontSize: (wide ? 140 : format === 'story' ? 180 : 150) * u, fontWeight: 700, lineHeight: 0.9, letterSpacing: '-0.04em', marginTop: 28 * u, color: a1 }}>{report.year}</div>
        <div style={{ fontFamily: '"Instrument Serif", serif', fontStyle: 'italic', fontSize: 40 * u, marginTop: 24 * u, color: a2 === '#FFFFFF' ? ink : ink, opacity: 0.85 }}>I was</div>
        <div style={{ fontFamily: DISPLAY, fontSize: (wide ? 56 : 64) * u, fontWeight: 700, lineHeight: 1, letterSpacing: '-0.03em' }}>{a.name}</div>
        <div style={{ marginTop: 'auto', display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: 36 * u, rowGap: 22 * u }}>
          {stats.map(([k, v]) => (
            <div key={k} style={{ borderTop: `${3 * u}px solid ${ink}`, paddingTop: 10 * u, minWidth: 0 }}>
              <div style={{ fontFamily: '"JetBrains Mono", monospace', fontSize: 17 * u, letterSpacing: '0.12em', textTransform: 'uppercase', opacity: 0.75 }}>{k}</div>
              <div style={{ fontFamily: DISPLAY, fontSize: (wide ? 36 : 42) * u, fontWeight: 700, letterSpacing: '-0.03em', lineHeight: 1.05, marginTop: 6 * u, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{v}</div>
            </div>
          ))}
        </div>
        <div style={{ marginTop: 32 * u, display: 'flex', justifyContent: 'space-between', fontFamily: '"JetBrains Mono", monospace', fontSize: 15 * u, opacity: 0.6, letterSpacing: '0.06em' }}>
          <span>Unofficial · estimated from local transcripts</span>
          <span>✳</span>
        </div>
      </div>
    </div>
  )
}
