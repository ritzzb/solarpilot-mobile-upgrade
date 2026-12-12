import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'

import type { Facing, LayoutResult, Mounting, Pt } from './layout'
import { buildScene, project, shadowPoint, southVector, sunPosition } from './scene3d'

type Props = {
  result: LayoutResult
  polygon: Pt[]
  ppm: number
  mounting: Mounting
  tiltDeg: number
  slopeLenM: number
  facing: Facing
}

const W = 960
const H = 600
const LATITUDE = 20 // central India; the sun path is an average, not a site study

function fmtHour(h: number) {
  let whole = Math.floor(h)
  let mins = Math.round((h - whole) * 60)
  if (mins === 60) { whole += 1; mins = 0 }
  const suffix = whole >= 12 ? 'pm' : 'am'
  return `${whole > 12 ? whole - 12 : whole}:${String(mins).padStart(2, '0')} ${suffix}`
}

export default function View3D({ result, polygon, ppm, mounting, tiltDeg, slopeLenM, facing }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const [angle, setAngle] = useState(30)
  const [hour, setHour] = useState(12)
  const [shadows, setShadows] = useState(true)
  const [playing, setPlaying] = useState(false)
  const dragX = useRef<number | null>(null)
  const reduceMotion = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

  // Play: sweep the sun from 7 am to 5 pm, then start again.
  useEffect(() => {
    if (!playing) return
    const id = window.setInterval(() => setHour((h) => (h >= 17 ? 7 : Math.min(17, h + 0.25))), 100)
    return () => window.clearInterval(id)
  }, [playing])

  function onDown(e: ReactPointerEvent<HTMLCanvasElement>) {
    dragX.current = e.clientX
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  function onMove(e: ReactPointerEvent<HTMLCanvasElement>) {
    if (dragX.current === null) return
    const dx = e.clientX - dragX.current
    dragX.current = e.clientX
    setAngle((a) => (((a + dx * 0.6) % 360) + 360) % 360)
  }
  function onUp() {
    dragX.current = null
  }

  const scene = useMemo(
    () => buildScene({ result, polygon, ppm, mounting, tiltDeg, slopeLenM }),
    [result, polygon, ppm, mounting, tiltDeg, slopeLenM],
  )
  const south = useMemo(() => southVector(facing), [facing])
  const sun = useMemo(() => sunPosition(hour, LATITUDE, south), [hour, south])

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const pj = (x: number, y: number, z: number) => project({ x, y, z }, scene.center, angle)

    // fit the whole model on the canvas
    let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity
    const grow = (u: number, v: number) => {
      minU = Math.min(minU, u); maxU = Math.max(maxU, u)
      minV = Math.min(minV, v); maxV = Math.max(maxV, v)
    }
    for (const g of scene.ground) {
      const a = pj(g.x, g.y, 0)
      const b = pj(g.x, g.y, -scene.thickness)
      grow(a.u, a.v)
      grow(b.u, b.v)
    }
    for (const p of scene.panels) for (const c of p.top) { const q = pj(c.x, c.y, c.z); grow(q.u, q.v) }
    const pad = 36
    const s = Math.min((W - pad * 2) / Math.max(1, maxU - minU), (H - pad * 2) / Math.max(1, maxV - minV))
    const cu = (minU + maxU) / 2
    const cv = (minV + maxV) / 2
    const sc = (x: number, y: number, z: number): [number, number] => {
      const q = pj(x, y, z)
      return [(q.u - cu) * s + W / 2, (q.v - cv) * s + H / 2]
    }
    const poly = (pts: [number, number][], fill: string, stroke?: string, lw = 1) => {
      ctx.beginPath()
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
      ctx.closePath()
      ctx.fillStyle = fill
      ctx.fill()
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke() }
    }

    const sky = ctx.createLinearGradient(0, 0, 0, H)
    sky.addColorStop(0, sun ? '#dff1fb' : '#1b2b3f')
    sky.addColorStop(1, sun ? '#f4faf6' : '#2b3e55')
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, W, H)

    // slab sides, then the top surface
    const g = scene.ground
    const t = -scene.thickness
    for (let i = 0; i < g.length; i++) {
      const a = g[i]
      const b = g[(i + 1) % g.length]
      poly([sc(a.x, a.y, 0), sc(b.x, b.y, 0), sc(b.x, b.y, t), sc(a.x, a.y, t)], '#a9b2aa', '#8d968f')
    }
    poly(g.map((p) => sc(p.x, p.y, 0)), '#d4dad3', '#8d968f', 2)

    // shadows, clipped to the roof/ground area
    if (shadows && sun) {
      ctx.save()
      ctx.beginPath()
      g.forEach((p, i) => { const [x, y] = sc(p.x, p.y, 0); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y) })
      ctx.closePath()
      ctx.clip()
      for (const p of scene.panels) {
        poly(p.top.map((c) => { const q = shadowPoint(c, sun); return sc(q.x, q.y, 0) }), 'rgba(15,36,56,0.28)')
      }
      ctx.restore()
    }

    // far panels first so near ones cover them
    const ordered = scene.panels
      .map((p) => ({ p, d: p.top.reduce((sum, c) => sum + pj(c.x, c.y, 0).depth, 0) }))
      .sort((a, b) => a.d - b.d)
    for (const { p } of ordered) {
      if (scene.legs) {
        ctx.strokeStyle = '#4b5865'
        ctx.lineWidth = Math.max(1, s * 1.6)
        ctx.beginPath()
        for (const c of p.top) {
          const [x1, y1] = sc(c.x, c.y, c.z)
          const [x2, y2] = sc(c.x, c.y, 0)
          ctx.moveTo(x1, y1)
          ctx.lineTo(x2, y2)
        }
        ctx.stroke()
      }
      // a thin dark edge under the glass gives the panel thickness
      poly(p.top.map((c) => sc(c.x, c.y, c.z - 0.05 * ppm)), '#0a2036')
      poly(p.top.map((c) => sc(c.x, c.y, c.z)), '#143b63', 'rgba(255,255,255,0.75)', 1)
    }

    ctx.fillStyle = sun ? '#324a5f' : '#ffffff'
    ctx.font = '600 20px Inter, system-ui, sans-serif'
    ctx.fillText(sun ? `Sun ${Math.round((sun.elev * 180) / Math.PI)}° above the horizon` : 'The sun is down at this hour', 20, 34)
  }, [scene, angle, shadows, sun, ppm])

  return (
    <section className="card view3d" aria-label="3D view">
      <h2>3D view</h2>
      <canvas
        ref={canvasRef}
        className="view3d-canvas"
        width={W}
        height={H}
        role="img"
        aria-label={`3D view of ${result.count} panels. Rotated ${Math.round(angle)} degrees, sun at ${fmtHour(hour)}.`}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      />
      <p className="muted view3d-hint">Drag the picture left or right to rotate it.</p>
      <div className="field">
        <label htmlFor="v3-rot">Rotate: {Math.round(angle)}°</label>
        <input id="v3-rot" type="range" min={0} max={359} value={Math.round(angle)} onChange={(e) => setAngle(Number(e.target.value))} />
      </div>
      <div className="field">
        <label htmlFor="v3-hour">Sun at: {fmtHour(hour)}</label>
        <input id="v3-hour" type="range" min={7} max={17} step={0.25} value={hour} onChange={(e) => { setPlaying(false); setHour(Number(e.target.value)) }} />
      </div>
      <button
        type="button"
        className="btn btn-outline btn-sm view3d-play"
        onClick={() => setPlaying(!playing)}
        disabled={reduceMotion}
        aria-pressed={playing}
        title={reduceMotion ? 'Animation is off because your device asks for reduced motion' : undefined}
      >
        {playing ? '❚❚ Pause the sun' : '▶ Play the sun across the day'}
      </button>
      <label className="check">
        <input type="checkbox" checked={shadows} onChange={(e) => setShadows(e.target.checked)} />
        Show shadows
      </label>
      <small className="muted">
        Sun path is an average for central India (about 20°N). Shadows are indicative, not a shade study.
      </small>
    </section>
  )
}
