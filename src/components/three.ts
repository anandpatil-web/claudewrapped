/** Minimal Three.js lifecycle helper: renderer, resize, pause, full disposal. */
import { useEffect, useRef } from 'react'
import * as THREE from 'three'

export interface ThreeCtx {
  renderer: THREE.WebGLRenderer
  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  canvas: HTMLCanvasElement
  size: { w: number; h: number }
}

export function useThree(
  setup: (c: ThreeCtx) => { tick?: (t: number, dt: number) => void; dispose?: () => void; resize?: (w: number, h: number) => void } | void,
  opts: { running: boolean; deps?: unknown[] },
) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: false })
    } catch {
      return // no WebGL: the slide's typography still carries the story
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75))
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 200)
    const size = { w: 1, h: 1 }
    const ctx: ThreeCtx = { renderer, scene, camera, canvas, size }
    const api = setup(ctx) || {}
    const resize = () => {
      const r = canvas.getBoundingClientRect()
      size.w = Math.max(1, r.width); size.h = Math.max(1, r.height)
      renderer.setSize(size.w, size.h, false)
      camera.aspect = size.w / size.h
      camera.updateProjectionMatrix()
      api.resize?.(size.w, size.h)
      if (!opts.running) { api.tick?.(3, 0); renderer.render(scene, camera) }
    }
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)
    resize()
    let raf = 0, last = performance.now(), t = 0
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now; t += dt
      api.tick?.(t, dt)
      renderer.render(scene, camera)
      raf = requestAnimationFrame(loop)
    }
    if (opts.running) raf = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      api.dispose?.()
      scene.traverse((o: any) => {
        o.geometry?.dispose?.()
        if (Array.isArray(o.material)) o.material.forEach((m: any) => m.dispose())
        else o.material?.dispose?.()
      })
      renderer.dispose()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opts.running, ...(opts.deps ?? [])])
  return ref
}
