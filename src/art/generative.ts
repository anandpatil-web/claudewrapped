/**
 * Generative artwork. Every function is deterministic for a given seed + time, so the same
 * report always yields the same piece (and the share card matches the slide).
 */
import type { ArchetypeId } from '../core/derive'
import { seeded } from '../lib/context'

type Ctx = CanvasRenderingContext2D
export type Palette = [string, string, string, string]

/** Smooth value noise, good enough for organic wobble. */
const noiseCache = new Map<number, (x: number, y: number) => number>()
export function noise2(seed: number) {
  const hit = noiseCache.get(seed)
  if (hit) return hit
  const fn = makeNoise(seed)
  noiseCache.set(seed, fn)
  return fn
}
function makeNoise(seed: number) {
  const r = seeded(seed)
  const perm = Array.from({ length: 256 }, (_, i) => i).sort(() => r() - 0.5)
  const grad = perm.map(() => r() * Math.PI * 2)
  const g = (ix: number, iy: number, x: number, y: number) => {
    const a = grad[(perm[(ix & 255)] + iy) & 255]
    return Math.cos(a) * (x - ix) + Math.sin(a) * (y - iy)
  }
  const f = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)
  return (x: number, y: number) => {
    const x0 = Math.floor(x), y0 = Math.floor(y)
    const sx = f(x - x0), sy = f(y - y0)
    const n0 = g(x0, y0, x, y) + sx * (g(x0 + 1, y0, x, y) - g(x0, y0, x, y))
    const n1 = g(x0, y0 + 1, x, y) + sx * (g(x0 + 1, y0 + 1, x, y) - g(x0, y0 + 1, x, y))
    return n0 + sy * (n1 - n0)
  }
}

export function drawArchetype(ctx: Ctx, w: number, h: number, id: ArchetypeId, pal: Palette, seed: number, t: number) {
  const [bg, ink, a1, a2] = pal
  const r = seeded(seed)
  const n = noise2(seed)
  const cx = w / 2, cy = h / 2, R = Math.min(w, h) * 0.42
  ctx.save()
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, w, h)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  switch (id) {
    case 'prototyper': {
      // a dense field of sketches: shapes appearing, some abandoned (outlined), some filled
      const cols = 9, rows = Math.max(6, Math.round((9 * h) / w)), cw = w / cols, ch = h / rows
      for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
        const k = r(), x = i * cw + cw / 2, y = j * ch + ch / 2, s = Math.min(cw, ch) * (0.25 + 0.2 * Math.sin(t * 1.5 + i * 0.7 + j))
        ctx.save()
        ctx.translate(x, y)
        ctx.rotate(r() * Math.PI + t * 0.2 * (k - 0.5))
        const filled = k > 0.55
        ctx.fillStyle = k > 0.85 ? a2 : k > 0.7 ? ink : a1
        ctx.strokeStyle = ink
        ctx.lineWidth = 2
        ctx.beginPath()
        if (k < 0.33) ctx.arc(0, 0, s, 0, Math.PI * 2)
        else if (k < 0.66) ctx.rect(-s, -s, s * 2, s * 2)
        else { ctx.moveTo(0, -s); ctx.lineTo(s, s); ctx.lineTo(-s, s); ctx.closePath() }
        filled ? ctx.fill() : ctx.stroke()
        ctx.restore()
      }
      break
    }
    case 'midnight': {
      // moon, star field and a slow window-light grid
      for (let i = 0; i < 220; i++) {
        const x = r() * w, y = r() * h * 0.75, tw = 0.4 + 0.6 * Math.abs(Math.sin(t * (0.5 + r()) + i))
        ctx.fillStyle = i % 9 === 0 ? a2 : ink
        ctx.globalAlpha = tw * 0.9
        ctx.fillRect(x, y, i % 13 === 0 ? 3 : 1.5, i % 13 === 0 ? 3 : 1.5)
      }
      ctx.globalAlpha = 1
      ctx.fillStyle = a2
      ctx.beginPath(); ctx.arc(w * 0.7, h * 0.28, R * 0.38, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = bg
      ctx.beginPath(); ctx.arc(w * 0.7 + R * 0.16, h * 0.28 - R * 0.08, R * 0.34, 0, Math.PI * 2); ctx.fill()
      // skyline of glowing windows
      const bw = w / 14
      for (let i = 0; i < 14; i++) {
        const bh = h * (0.18 + r() * 0.32)
        ctx.fillStyle = '#05051a'
        ctx.fillRect(i * bw, h - bh, bw - 3, bh)
        for (let y = h - bh + 8; y < h - 6; y += 12) for (let x = i * bw + 5; x < (i + 1) * bw - 8; x += 9) {
          const on = n(x * 0.05, y * 0.05 + t * 0.15) > 0.12
          if (on) { ctx.fillStyle = r() > 0.5 ? a1 : a2; ctx.fillRect(x, y, 4, 6) }
        }
      }
      break
    }
    case 'perfectionist': {
      // concentric precise circles, one slightly corrected each frame
      for (let i = 22; i > 0; i--) {
        const rr = (R * i) / 22
        ctx.strokeStyle = i === 22 - (Math.floor(t * 2) % 22) ? a1 : ink
        ctx.lineWidth = i % 5 === 0 ? 2.5 : 1
        ctx.beginPath()
        const wob = (i % 5 === 0 ? 0 : 1.5) * Math.sin(t * 2 + i)
        ctx.ellipse(cx, cy, rr + wob, rr - wob, 0, 0, Math.PI * 2)
        ctx.stroke()
      }
      ctx.strokeStyle = a2
      ctx.lineWidth = 2
      ctx.beginPath(); ctx.moveTo(cx - R * 1.1, cy); ctx.lineTo(cx + R * 1.1, cy); ctx.moveTo(cx, cy - R * 1.1); ctx.lineTo(cx, cy + R * 1.1); ctx.stroke()
      ctx.fillStyle = a1
      ctx.beginPath(); ctx.arc(cx + Math.cos(t) * R, cy + Math.sin(t) * R, 7, 0, Math.PI * 2); ctx.fill()
      break
    }
    case 'architect': {
      // isometric blocks rising from a plan grid
      const s = Math.min(w, h) / 16
      const iso = (x: number, y: number, z: number) => [cx + (x - y) * s * 0.87, cy + h * 0.1 + (x + y) * s * 0.5 - z * s]
      ctx.strokeStyle = ink
      ctx.globalAlpha = 0.25
      for (let i = -6; i <= 6; i++) {
        let [x1, y1] = iso(i, -6, 0), [x2, y2] = iso(i, 6, 0)
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke()
        ;[x1, y1] = iso(-6, i, 0); [x2, y2] = iso(6, i, 0)
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke()
      }
      ctx.globalAlpha = 1
      const blocks: [number, number, number][] = []
      for (let i = 0; i < 16; i++) blocks.push([Math.floor(r() * 10) - 5, Math.floor(r() * 10) - 5, 1 + r() * 5])
      blocks.sort((a, b) => a[0] + a[1] - (b[0] + b[1]))
      blocks.forEach(([x, y, hgt], i) => {
        const z = hgt * (0.6 + 0.4 * Math.sin(t * 0.8 + i))
        const top = [iso(x, y, z), iso(x + 1, y, z), iso(x + 1, y + 1, z), iso(x, y + 1, z)]
        const left = [iso(x, y + 1, 0), iso(x, y + 1, z), iso(x + 1, y + 1, z), iso(x + 1, y + 1, 0)]
        const right = [iso(x + 1, y, 0), iso(x + 1, y, z), iso(x + 1, y + 1, z), iso(x + 1, y + 1, 0)]
        const poly = (pts: number[][], fill: string) => { ctx.beginPath(); pts.forEach(([px, py], k) => (k ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = 1.2; ctx.stroke() }
        poly(left, i % 4 === 0 ? a2 : a1)
        poly(right, ink)
        poly(top, bg)
      })
      break
    }
    case 'detective': {
      // scanning rings over a field of "bugs" — found ones light up
      const bugs = Array.from({ length: 90 }, () => [r() * w, r() * h, r()])
      const sx = cx + Math.cos(t * 0.6) * R * 0.6, sy = cy + Math.sin(t * 0.9) * R * 0.5
      for (const [x, y, k] of bugs) {
        const d = Math.hypot(x - sx, y - sy)
        const found = d < R * 0.45
        ctx.fillStyle = found ? a1 : ink
        ctx.globalAlpha = found ? 1 : 0.35
        ctx.save(); ctx.translate(x, y); ctx.rotate(k * 6)
        ctx.fillRect(-4, -2, 8, 4)
        ctx.fillRect(-1, -6, 2, 12)
        ctx.restore()
      }
      ctx.globalAlpha = 1
      for (let i = 0; i < 5; i++) {
        ctx.strokeStyle = i === 0 ? a2 : a1
        ctx.lineWidth = i === 0 ? 4 : 1.2
        ctx.beginPath(); ctx.arc(sx, sy, R * (0.45 + i * 0.12 + ((t * 0.3) % 0.12)), 0, Math.PI * 2); ctx.stroke()
      }
      ctx.strokeStyle = a2; ctx.lineWidth = 8
      ctx.beginPath(); ctx.moveTo(sx + R * 0.33, sy + R * 0.33); ctx.lineTo(sx + R * 0.7, sy + R * 0.7); ctx.stroke()
      break
    }
    case 'explorer': {
      // branching paths that wander outward
      ctx.lineWidth = 1.6
      const walk = (x: number, y: number, ang: number, len: number, depth: number) => {
        if (depth > 7 || len < 4) return
        ctx.beginPath(); ctx.moveTo(x, y)
        let px = x, py = y
        const steps = 18
        for (let i = 0; i < steps; i++) {
          ang += n(px * 0.004 + t * 0.05, py * 0.004) * 0.5
          px += Math.cos(ang) * len / steps * 3
          py += Math.sin(ang) * len / steps * 3
          ctx.lineTo(px, py)
        }
        ctx.strokeStyle = depth < 2 ? a1 : depth < 4 ? ink : a2
        ctx.stroke()
        ctx.fillStyle = a1
        if (depth === 6) { ctx.beginPath(); ctx.arc(px, py, 3, 0, Math.PI * 2); ctx.fill() }
        walk(px, py, ang - 0.5, len * 0.78, depth + 1)
        walk(px, py, ang + 0.55, len * 0.72, depth + 1)
      }
      for (let k = 0; k < 3; k++) walk(cx, cy, (k / 3) * Math.PI * 2 + t * 0.05, R * 0.38, 0)
      break
    }
    case 'automation': {
      // interlocking gears + a repeating signal wave
      const gear = (x: number, y: number, rad: number, teeth: number, rot: number, fill: string) => {
        ctx.save(); ctx.translate(x, y); ctx.rotate(rot)
        ctx.beginPath()
        for (let i = 0; i < teeth * 2; i++) {
          const a = (i / (teeth * 2)) * Math.PI * 2
          const rr = i % 2 ? rad : rad * 1.14
          ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr)
          ctx.lineTo(Math.cos(a + Math.PI / teeth) * rr, Math.sin(a + Math.PI / teeth) * rr)
        }
        ctx.closePath(); ctx.fillStyle = fill; ctx.fill()
        ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(0, 0, rad * 0.35, 0, Math.PI * 2); ctx.fill()
        ctx.restore()
      }
      gear(cx - R * 0.35, cy - R * 0.1, R * 0.45, 12, t * 0.6, a1)
      gear(cx + R * 0.42, cy + R * 0.25, R * 0.32, 9, -t * 0.6 * (12 / 9) + 0.17, a2)
      gear(cx + R * 0.35, cy - R * 0.6, R * 0.2, 6, t * 0.6 * 2, ink)
      ctx.strokeStyle = ink; ctx.lineWidth = 2
      for (let k = 0; k < 3; k++) {
        ctx.beginPath()
        for (let x = 0; x <= w; x += 6) {
          const y = h * (0.82 + k * 0.05) + Math.sign(Math.sin(x * 0.03 - t * 3 + k)) * 10
          x ? ctx.lineTo(x, y) : ctx.moveTo(x, y)
        }
        ctx.stroke()
      }
      break
    }
    case 'deepfocus': {
      // one continuous spiral line descending into the centre
      ctx.lineWidth = 2
      const turns = 14
      ctx.beginPath()
      for (let i = 0; i <= turns * 120; i++) {
        const a = (i / 120) * Math.PI * 2 + t * 0.3
        const rr = R * 1.15 * (1 - i / (turns * 120))
        const wob = n(Math.cos(a) * 1.5, Math.sin(a) * 1.5 + t * 0.1) * 10
        const x = cx + Math.cos(a) * (rr + wob), y = cy + Math.sin(a) * (rr + wob)
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)
      }
      ctx.strokeStyle = ink
      ctx.stroke()
      ctx.fillStyle = a1
      ctx.beginPath(); ctx.arc(cx, cy, 10 + 3 * Math.sin(t * 2), 0, Math.PI * 2); ctx.fill()
      ctx.strokeStyle = a2; ctx.lineWidth = 3
      ctx.beginPath(); ctx.arc(cx, cy, R * 1.2, t * 0.5, t * 0.5 + 1.2); ctx.stroke()
      break
    }
  }
  ctx.restore()
}

/** Fingerprint whorl whose ridges are coloured by language share. */
export function drawFingerprint(ctx: Ctx, w: number, h: number, shares: { name: string; share: number }[], colors: string[], seed: number, t: number, progress = 1) {
  const n = noise2(seed)
  const cx = w / 2, cy = h / 2, R = Math.min(w, h) * 0.46
  const rings = 34
  ctx.clearRect(0, 0, w, h)
  ctx.lineCap = 'round'
  for (let i = 1; i <= Math.round(rings * progress); i++) {
    const base = (i / rings) * R
    // choose colour from cumulative share
    const f = i / rings
    let acc = 0, ci = shares.length - 1
    for (let k = 0; k < shares.length; k++) { acc += shares[k].share; if (f <= acc + 1e-9) { ci = k; break } }
    ctx.strokeStyle = colors[ci % colors.length]
    ctx.lineWidth = 2.2
    // ridges break into segments like a real print
    const gapA = n(i * 0.3, 1.7) * Math.PI * 2
    ctx.beginPath()
    for (let s = 0; s <= 220; s++) {
      const a = (s / 220) * Math.PI * 2
      if (Math.abs(((a - gapA + Math.PI * 3) % (Math.PI * 2)) - Math.PI) < 0.12 + (i % 4) * 0.05) { ctx.stroke(); ctx.beginPath(); continue }
      const wob = n(Math.cos(a) * 2 + i * 0.12, Math.sin(a) * 2 + t * 0.08) * R * 0.08
      const ell = 1 + 0.18 * Math.sin(a * 2 + 0.6)
      const x = cx + Math.cos(a) * (base + wob) * 0.82
      const y = cy + Math.sin(a) * (base + wob) * ell
      s === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)
    }
    ctx.stroke()
  }
}
