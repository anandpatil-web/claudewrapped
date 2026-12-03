/**
 * Landing overlay (drawn over the FlowField backdrop): tokens travelling through a loose neural network, carried by flowing ribbons.
 * Pure Canvas 2D — light enough for phones. Pointer gently bends the ribbons.
 */
import { useEffect, useRef } from 'react'
import { useCanvas2D } from '../components/kit'

const WORDS = ['make', 'it', 'better', 'fix', '→', 'why', 'ship', '{ }', '∑', 'again', 'tok', 'ok', 'try', 'more', 'idea', '⌘K', 'yes', 'run', 'npm', 'one more', '?', 'refine', 'what if', '//', '0.75', 'late', 'build']

interface Node { x: number; y: number; layer: number }
interface Token { edge: number; p: number; speed: number; word: string; hue: number }

export function NeuralField({ reduced }: { reduced: boolean }) {
  const pointer = useRef({ x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 })
  const state = useRef<{ nodes: Node[]; edges: [number, number][]; tokens: Token[]; w: number; h: number } | null>(null)

  useEffect(() => {
    const move = (e: PointerEvent) => {
      pointer.current.tx = e.clientX / window.innerWidth
      pointer.current.ty = e.clientY / window.innerHeight
    }
    window.addEventListener('pointermove', move, { passive: true })
    return () => window.removeEventListener('pointermove', move)
  }, [])

  const build = (w: number, h: number) => {
    let s = 7
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647)
    const layers = w < 700 ? 4 : 6
    const nodes: Node[] = []
    for (let l = 0; l < layers; l++) {
      const count = 3 + Math.floor(r() * 4)
      for (let i = 0; i < count; i++) {
        nodes.push({ layer: l, x: (0.06 + (l / (layers - 1)) * 0.88) * w + (r() - 0.5) * 40, y: ((i + 0.5) / count) * h * 0.9 + h * 0.05 + (r() - 0.5) * 60 })
      }
    }
    const edges: [number, number][] = []
    nodes.forEach((a, i) => nodes.forEach((b, j) => { if (b.layer === a.layer + 1 && r() < 0.55) edges.push([i, j]) }))
    const tokens: Token[] = Array.from({ length: w < 700 ? 26 : 54 }, () => ({
      edge: Math.floor(r() * edges.length), p: r(), speed: 0.05 + r() * 0.12, word: WORDS[Math.floor(r() * WORDS.length)], hue: r(),
    }))
    state.current = { nodes, edges, tokens, w, h }
  }

  const ref = useCanvas2D((ctx, w, h, t, dt) => {
    if (!state.current || state.current.w !== w || state.current.h !== h) build(w, h)
    const st = state.current!
    const P = pointer.current
    P.x += (P.tx - P.x) * 0.04
    P.y += (P.ty - P.y) * 0.04
    ctx.clearRect(0, 0, w, h)

    // flowing ribbons
    const ribbons = 9
    for (let k = 0; k < ribbons; k++) {
      ctx.beginPath()
      const baseY = h * (0.15 + (k / ribbons) * 0.8)
      for (let x = -20; x <= w + 20; x += 14) {
        const nx = x / w
        const bend = Math.exp(-((nx - P.x) ** 2) * 18) * (P.y - 0.5) * h * 0.35
        const y = baseY + Math.sin(nx * 5 + t * 0.35 + k * 0.9) * h * 0.06 + Math.sin(nx * 11 - t * 0.5 + k) * h * 0.018 + bend * (1 - k / ribbons)
        x === -20 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)
      }
      ctx.strokeStyle = k % 3 === 0 ? 'rgba(74,18,6,0.22)' : k % 3 === 1 ? 'rgba(255,246,234,0.35)' : 'rgba(74,18,6,0.08)'
      ctx.lineWidth = k % 3 === 0 ? 1.4 : 1
      ctx.stroke()
    }

    // network edges
    ctx.lineWidth = 1
    for (const [a, b] of st.edges) {
      const A = st.nodes[a], B = st.nodes[b]
      ctx.beginPath()
      ctx.moveTo(A.x, A.y)
      const mx = (A.x + B.x) / 2
      ctx.bezierCurveTo(mx, A.y, mx, B.y, B.x, B.y)
      ctx.strokeStyle = 'rgba(74,18,6,0.10)'
      ctx.stroke()
    }
    for (const n of st.nodes) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 1.3 + n.x * 0.01 + n.y * 0.02)
      ctx.beginPath()
      ctx.arc(n.x, n.y, 2 + pulse * 2, 0, Math.PI * 2)
      ctx.fillStyle = `rgba(74,18,6,${0.18 + pulse * 0.25})`
      ctx.fill()
    }

    // tokens travelling along edges
    ctx.font = '500 11px "JetBrains Mono", monospace'
    ctx.textBaseline = 'middle'
    for (const tk of st.tokens) {
      tk.p += tk.speed * dt
      if (tk.p > 1) {
        // hop to an edge that starts where this one ended
        const end = st.edges[tk.edge][1]
        const next = st.edges.map((e, i) => [e, i] as const).filter(([e]) => e[0] === end)
        tk.edge = next.length ? next[Math.floor((tk.hue * 997 + t) % next.length)][1] : Math.floor((tk.hue * 7919 + t * 13) % st.edges.length)
        tk.p = 0
      }
      const [a, b] = st.edges[tk.edge]
      const A = st.nodes[a], B = st.nodes[b]
      const u = tk.p, iu = 1 - u, mx = (A.x + B.x) / 2
      const x = iu ** 3 * A.x + 3 * iu * iu * u * mx + 3 * iu * u * u * mx + u ** 3 * B.x
      const y = iu ** 3 * A.y + 3 * iu * iu * u * A.y + 3 * iu * u * u * B.y + u ** 3 * B.y
      const alpha = Math.sin(u * Math.PI)
      const tw = ctx.measureText(tk.word).width + 12
      ctx.fillStyle = tk.hue < 0.18 ? `rgba(13,12,11,${alpha * 0.9})` : tk.hue < 0.3 ? `rgba(255,246,234,${alpha * 0.92})` : `rgba(74,18,6,${alpha * 0.1})`
      ctx.beginPath()
      ctx.roundRect(x - tw / 2, y - 9, tw, 18, 9)
      ctx.fill()
      ctx.fillStyle = tk.hue < 0.18 ? `rgba(255,246,234,${alpha})` : tk.hue < 0.3 ? `rgba(74,18,6,${alpha})` : `rgba(74,18,6,${alpha * 0.7})`
      ctx.fillText(tk.word, x - tw / 2 + 6, y + 0.5)
    }
  }, { running: !reduced, maxDpr: 1.5 })

  return <canvas ref={ref} className="absolute inset-0 h-full w-full" aria-hidden />
}
