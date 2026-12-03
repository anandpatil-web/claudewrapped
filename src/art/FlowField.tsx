/**
 * FlowField — the airbrushed backdrop used behind every screen.
 *
 * A single full-screen fragment shader:
 *  - a domain-warped noise field is cut into three organic shapes (deep blob, light ribbon, bright blob)
 *    with crisp-but-soft edges, like cut paper;
 *  - each shape is shaded with a stippled "airbrush" gradient (pixel noise dithers the gradient, not the colour);
 *  - concave four-point sparkles (astroid curves) float on top and gently twinkle.
 * Colours come from a 5-stop palette (lightest → darkest), so each slide can keep its own hue.
 */
import { useEffect, useRef } from 'react'
import type { FlowPalette } from './palettes'

const VERT = `attribute vec2 a; void main(){ gl_Position = vec4(a, 0.0, 1.0); }`

const FRAG = `
#extension GL_OES_standard_derivatives : enable
precision highp float;
uniform vec2 uRes; uniform float uTime; uniform float uSeed; uniform float uDpr;
uniform vec3 uC0; uniform vec3 uC1; uniform vec3 uC2; uniform vec3 uC3; uniform vec3 uC4;
uniform vec3 uSparkL; uniform vec3 uSparkA;
uniform vec4 uStars[5];
uniform vec2 uBand; // thresholds: below x = deep blob, above y = bright blob, between = light ribbon

float hash(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p){
  vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p){
  float v = 0.0; float a = 0.55; mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 3; i++) { v += a * vnoise(p); p = m * p; a *= 0.45; }
  return v;
}

void main(){
  float s = min(uRes.x, uRes.y);
  vec2 p = (gl_FragCoord.xy - 0.5 * uRes) / s * 1.05;
  float t = uTime * 0.03;
  vec2 sd = vec2(uSeed * 1.71, uSeed * 2.93);

  // domain warp → big, slow, organic shapes
  vec2 q = vec2(fbm(p + sd + vec2(0.0, t)), fbm(p + sd.yx + vec2(5.2, 1.3) - vec2(t, 0.0)));
  float n = fbm(p * 0.8 + 2.4 * q + sd * 0.5 + vec2(t * 0.6, -t * 0.4));
  n = clamp((n - 0.5) * 2.0 + 0.5, 0.0, 1.0);

  // airbrush stipple: per-pixel noise (in CSS pixels, so it reads the same on retina)
  vec2 gp = floor(gl_FragCoord.xy / max(1.0, uDpr * 0.75));
  float g = hash(gp) - 0.5;
  float g2 = hash(gp + 71.3) - 0.5;

  float t1 = uBand.x;
  float t2 = uBand.y;
  float aa = max(fwidth(n) * 1.25, 0.0015); // ~1px edge: crisp like cut paper, never jagged

  float dD = clamp((t1 - n) / t1, 0.0, 1.0);
  vec3 deep = mix(uC3, uC4, smoothstep(0.0, 0.75, dD + g * 0.28));

  float dR = clamp((n - t1) / (t2 - t1), 0.0, 1.0);
  float mid = 1.0 - abs(dR - 0.55) * 1.9;
  vec3 ribbon = mix(uC1, uC0, smoothstep(0.05, 0.7, mid + g * 0.3));

  float dB = clamp((n - t2) / (1.0 - t2), 0.0, 1.0);
  vec3 bright = mix(uC2, uC3, smoothstep(0.08, 0.85, dB + g * 0.3));
  bright = mix(uC1, bright, smoothstep(0.0, 0.22, dB + g * 0.18));

  // cut-paper edges, slightly speckled like sprayed paint
  vec3 col = mix(deep, ribbon, smoothstep(t1 - aa, t1 + aa, n + g * 0.012));
  col = mix(col, bright, smoothstep(t2 - aa, t2 + aa, n + g * 0.012));

  // sparkles: concave four-point stars (astroids)
  for (int i = 0; i < 5; i++) {
    vec4 st = uStars[i];
    if (st.z <= 0.0) continue;
    float ph = float(i) * 1.9;
    vec2 c = st.xy * uRes + vec2(sin(uTime * 0.21 + ph), cos(uTime * 0.17 + ph)) * s * 0.006;
    float r = st.z * s * (0.94 + 0.06 * sin(uTime * 0.9 + ph));
    vec2 d = abs(gl_FragCoord.xy - c) / r;
    float a = sqrt(d.x) + sqrt(d.y);
    float edge = 1.6 * uDpr / r;
    float m = 1.0 - smoothstep(1.0 - edge, 1.0 + edge, a + g * 0.03);
    vec3 sc = st.w < 0.5 ? uSparkL : uSparkA;
    float glow = st.w < 0.5 ? 0.18 * exp(-length(gl_FragCoord.xy - c) / (r * 0.9)) : 0.0;
    col = mix(col, sc, glow);
    col = mix(col, mix(sc, sc * 0.94 + 0.06, g * 0.5 + 0.5), m);
  }

  col += g2 * 0.03;
  gl_FragColor = vec4(col, 1.0);
}`

function hexToRgb(h: string): [number, number, number] {
  const v = h.replace('#', '')
  const n = parseInt(v.length === 3 ? v.split('').map((c) => c + c).join('') : v, 16)
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}

function compile(gl: WebGLRenderingContext, type: number, src: string) {
  const sh = gl.createShader(type)!
  gl.shaderSource(sh, src)
  gl.compileShader(sh)
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) || 'shader compile failed')
  return sh
}

export function FlowField({ palette, seed = 1, animate = true, className = 'absolute inset-0 h-full w-full' }: {
  palette: FlowPalette
  seed?: number
  /** false renders one still frame (reduced motion, paused or off-screen) */
  animate?: boolean
  className?: string
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const anim = useRef(animate)
  anim.current = animate
  const pal = useRef(palette)
  pal.current = palette
  const drawRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false, premultipliedAlpha: false, powerPreference: 'low-power' })
    if (!gl) return // the parent's flat background colour shows instead
    gl.getExtension('OES_standard_derivatives')
    let prog: WebGLProgram
    try {
      prog = gl.createProgram()!
      gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VERT))
      gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FRAG))
      gl.linkProgram(prog)
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('link failed')
    } catch (e) {
      console.warn('FlowField disabled:', e)
      return
    }
    gl.useProgram(prog)
    const buf = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const loc = gl.getAttribLocation(prog, 'a')
    gl.enableVertexAttribArray(loc)
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
    const U = (n: string) => gl.getUniformLocation(prog, n)
    const u = { res: U('uRes'), band: U('uBand'), time: U('uTime'), seed: U('uSeed'), dpr: U('uDpr'), stars: U('uStars'), sL: U('uSparkL'), sA: U('uSparkA'), c: [0, 1, 2, 3, 4].map((i) => U(`uC${i}`)) }

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
    const resize = () => {
      const r = canvas.getBoundingClientRect()
      const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr))
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
      gl.viewport(0, 0, w, h)
    }
    const start = performance.now() - seed * 7000 // different slides start at different points of the flow
    let raf = 0, last = 0
    const draw = (now = performance.now()) => {
      const p = pal.current
      p.stops.forEach((hex, i) => gl.uniform3fv(u.c[i], hexToRgb(hex)))
      gl.uniform3fv(u.sL, hexToRgb(p.spark[0]))
      gl.uniform3fv(u.sA, hexToRgb(p.spark[1]))
      gl.uniform4fv(u.stars, new Float32Array(starsFor(seed).flat()))
      gl.uniform2f(u.res, canvas.width, canvas.height)
      gl.uniform1f(u.time, (now - start) / 1000)
      gl.uniform1f(u.seed, seed)
      gl.uniform1f(u.dpr, dpr)
      gl.uniform2f(u.band, p.band?.[0] ?? 0.34, p.band?.[1] ?? 0.56)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
    drawRef.current = () => draw()
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop)
      if (!anim.current || now - last < 33) return // ~30fps is plenty for a slow flow
      last = now
      draw(now)
    }
    const ro = new ResizeObserver(() => { resize(); draw() })
    ro.observe(canvas)
    resize()
    draw()
    raf = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      drawRef.current = null
      gl.deleteProgram(prog)
      gl.deleteBuffer(buf)
      // free the GPU context only once the canvas is really gone; a remount (React dev mode, seed change)
      // reuses the same canvas and would otherwise get a dead context back
      setTimeout(() => { if (!canvas.isConnected) gl.getExtension('WEBGL_lose_context')?.loseContext() }, 0)
    }
  }, [seed])

  // repaint a still frame when the palette changes while paused
  useEffect(() => { drawRef.current?.() }, [palette])

  return <canvas ref={ref} className={className} aria-hidden />
}

/** Deterministic sparkle layout per seed: [x, y, size, kind] with x/y in 0..1 (y up), size relative to the short side. */
function starsFor(seed: number): number[][] {
  let s = (Math.floor(seed * 9973) ^ 0x5bd1e995) >>> 0
  const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 }
  return [
    [0.7 + r() * 0.2, 0.56 + r() * 0.18, 0.085 + r() * 0.04, 0], // kept below the top bar's controls
    [0.62 + r() * 0.25, 0.3 + r() * 0.25, 0.06 + r() * 0.03, 0],
    [0.86 + r() * 0.1, 0.48 + r() * 0.12, 0.035 + r() * 0.012, 1],
    [0.08 + r() * 0.2, 0.12 + r() * 0.25, 0.032 + r() * 0.012, 1],
    [0.3 + r() * 0.3, 0.8 + r() * 0.08, r() < 0.5 ? 0.022 : 0, 0],
  ]
}
