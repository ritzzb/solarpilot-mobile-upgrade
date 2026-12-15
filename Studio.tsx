import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react'

import { useAuth } from './auth'
import { saveDesign } from './designs'
import {
  PANEL_PRESETS,
  computeLayout,
  dist,
  estimateStructure,
  polygonArea,
  yearlyKwh,
  type Facing,
  type LayoutResult,
  type Mounting,
  type Orientation,
  type Pt,
} from './layout'
import { buildFrame, renderSatellite, TILE_CREDIT, type LatLng } from './mapArea'
import { Link, useRoute } from './router'
import { buildQuote } from './quote'
import QuoteCard from './QuoteCard'
import { saveHandoff } from './studio3d/handoff'
import View3D from './View3D'

// Leaflet is only downloaded when someone opens the map.
const MapPicker = lazy(() => import('./MapPicker'))

import './Studio.css'

type Step = 'start' | 'map' | 'mark' | 'scale' | 'layout'
type SiteType = 'rooftop' | 'farm' | 'commercial'
type ScaleMethod = 'line' | 'area'

type Cfg = {
  panelIdx: number // -1 = custom
  customWatts: number
  customL: number
  customW: number
  mounting: Mounting
  tiltDeg: number
  setbackM: number
  gapM: number
  orientation: Orientation
  facing: Facing
  laneEvery: number
  laneWidthM: number
}

const SITES: { id: SiteType; icon: string; title: string; text: string }[] = [
  { id: 'rooftop', icon: '⌂', title: 'Home rooftop', text: 'Terrace, flat RCC or sloped roof' },
  { id: 'commercial', icon: '▦', title: 'Commercial roof', text: 'Shop, factory shed, school, hospital' },
  { id: 'farm', icon: '☘', title: 'Farm or open land', text: 'Ground-mount rows with tractor lanes' },
]

function defaultsFor(site: SiteType): Cfg {
  const common = {
    panelIdx: 0,
    customWatts: 550,
    customL: 2.279,
    customW: 1.134,
    gapM: 0.02,
    orientation: 'auto' as Orientation,
    facing: 'south-down' as Facing,
    laneEvery: 0,
    laneWidthM: 3,
  }
  if (site === 'farm') {
    return { ...common, mounting: 'ground', tiltDeg: 20, setbackM: 1.5, laneEvery: 8 }
  }
  if (site === 'commercial') {
    return { ...common, mounting: 'tilted', tiltDeg: 10, setbackM: 1 }
  }
  return { ...common, mounting: 'tilted', tiltDeg: 15, setbackM: 0.5 }
}

const MAX_SIDE = 1600
const MAX_BYTES = 12 * 1024 * 1024

// ---------- safe image loading ----------

async function sniffImage(file: File): Promise<boolean> {
  const head = new Uint8Array(await file.slice(0, 12).arrayBuffer())
  const jpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff
  const png = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47
  const webp =
    head[0] === 0x52 && head[1] === 0x49 && head[2] === 0x46 && head[3] === 0x46 &&
    head[8] === 0x57 && head[9] === 0x45 && head[10] === 0x42 && head[11] === 0x50
  return jpeg || png || webp
}

/** Validates the file, then redraws it onto a fresh canvas. This strips EXIF/GPS data
 *  and means the original file is never stored or uploaded. */
async function loadPhoto(file: File): Promise<HTMLCanvasElement> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Please choose a JPG, PNG or WebP photo.')
  }
  if (file.size > MAX_BYTES) throw new Error('That photo is larger than 12 MB. Please choose a smaller one.')
  if (!(await sniffImage(file))) throw new Error('That file does not look like a real photo.')

  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale))
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Your browser could not process the photo.')
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    return canvas
  } catch (err) {
    if (err instanceof Error && err.message.startsWith('Your browser')) throw err
    throw new Error('That photo could not be opened. Try another one.')
  } finally {
    URL.revokeObjectURL(url)
  }
}

// ---------- drawing ----------

type PaintState = {
  bg: HTMLCanvasElement | null
  size: { w: number; h: number }
  ppm: number | null
  polygon: Pt[]
  scalePts: Pt[]
  scaleMeters: number
  step: Step
  mounting: Mounting
  result: LayoutResult | null
  handles: boolean
}

function paint(canvas: HTMLCanvasElement, s: PaintState, k: number) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const { w, h } = s.size
  ctx.clearRect(0, 0, w, h)

  if (s.bg) {
    ctx.drawImage(s.bg, 0, 0, w, h)
  } else {
    ctx.fillStyle = '#eef3f0'
    ctx.fillRect(0, 0, w, h)
    if (s.ppm) {
      const gridM = s.ppm >= 15 ? 1 : s.ppm >= 4 ? 5 : 10
      const stepPx = gridM * s.ppm
      ctx.strokeStyle = 'rgba(16,42,67,0.08)'
      ctx.lineWidth = Math.max(1, k * 0.8)
      ctx.beginPath()
      for (let x = 0; x <= w; x += stepPx) {
        ctx.moveTo(x, 0)
        ctx.lineTo(x, h)
      }
      for (let y = 0; y <= h; y += stepPx) {
        ctx.moveTo(0, y)
        ctx.lineTo(w, y)
      }
      ctx.stroke()
    }
  }

  const poly = s.polygon
  if (poly.length >= 2) {
    ctx.beginPath()
    poly.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)))
    if (poly.length >= 3) {
      ctx.closePath()
      ctx.fillStyle = s.step === 'layout' ? 'rgba(22,163,106,0.10)' : 'rgba(22,163,106,0.22)'
      ctx.fill()
    }
    ctx.strokeStyle = '#16a36a'
    ctx.lineWidth = 3 * k
    ctx.setLineDash(s.step === 'layout' ? [10 * k, 7 * k] : [])
    ctx.stroke()
    ctx.setLineDash([])
  }

  if (s.result && s.step === 'layout') {
    const tilted = s.mounting !== 'flush'
    for (const p of s.result.panels) {
      const c = p.corners
      ctx.beginPath()
      ctx.moveTo(c[0].x, c[0].y)
      ctx.lineTo(c[1].x, c[1].y)
      ctx.lineTo(c[2].x, c[2].y)
      ctx.lineTo(c[3].x, c[3].y)
      ctx.closePath()
      ctx.fillStyle = '#143b63'
      ctx.fill()
      const shortSide = Math.min(dist(c[0], c[1]), dist(c[1], c[2]))
      if (shortSide > 16 * k) {
        // cell lines
        ctx.strokeStyle = 'rgba(160,205,245,0.45)'
        ctx.lineWidth = Math.max(0.6, 0.8 * k)
        ctx.beginPath()
        const long01 = dist(c[0], c[1]) >= dist(c[1], c[2])
        const nLong = 6
        const nShort = 3
        for (let i = 1; i < nLong; i++) {
          const t = i / nLong
          if (long01) {
            ctx.moveTo(c[0].x + (c[1].x - c[0].x) * t, c[0].y + (c[1].y - c[0].y) * t)
            ctx.lineTo(c[3].x + (c[2].x - c[3].x) * t, c[3].y + (c[2].y - c[3].y) * t)
          } else {
            ctx.moveTo(c[1].x + (c[2].x - c[1].x) * t, c[1].y + (c[2].y - c[1].y) * t)
            ctx.lineTo(c[0].x + (c[3].x - c[0].x) * t, c[0].y + (c[3].y - c[0].y) * t)
          }
        }
        for (let i = 1; i < nShort; i++) {
          const t = i / nShort
          if (long01) {
            ctx.moveTo(c[0].x + (c[3].x - c[0].x) * t, c[0].y + (c[3].y - c[0].y) * t)
            ctx.lineTo(c[1].x + (c[2].x - c[1].x) * t, c[1].y + (c[2].y - c[1].y) * t)
          } else {
            ctx.moveTo(c[0].x + (c[1].x - c[0].x) * t, c[0].y + (c[1].y - c[0].y) * t)
            ctx.lineTo(c[3].x + (c[2].x - c[3].x) * t, c[3].y + (c[2].y - c[3].y) * t)
          }
        }
        ctx.stroke()
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.75)'
      ctx.lineWidth = Math.max(0.8, 1.1 * k)
      ctx.stroke()
      if (tilted) {
        // high (back) edge, shows which way the panel leans
        ctx.beginPath()
        ctx.moveTo(c[0].x, c[0].y)
        ctx.lineTo(c[1].x, c[1].y)
        ctx.strokeStyle = '#7fd0ff'
        ctx.lineWidth = Math.max(1, 2.2 * k)
        ctx.stroke()
        if (shortSide > 12 * k) {
          ctx.fillStyle = '#f5a524'
          for (const q of [c[2], c[3]]) {
            ctx.fillRect(q.x - 2 * k, q.y - 2 * k, 4 * k, 4 * k)
          }
        }
      }
    }
  }

  if (s.handles && (s.step === 'mark' || s.step === 'scale')) {
    if (s.step === 'mark') {
      for (const p of poly) {
        ctx.beginPath()
        ctx.arc(p.x, p.y, 8 * k, 0, Math.PI * 2)
        ctx.fillStyle = '#ffffff'
        ctx.fill()
        ctx.lineWidth = 3 * k
        ctx.strokeStyle = '#16a36a'
        ctx.stroke()
      }
    }
    if (s.step === 'scale' && s.scalePts.length > 0) {
      const [a, b] = s.scalePts
      if (b) {
        ctx.beginPath()
        ctx.moveTo(a.x, a.y)
        ctx.lineTo(b.x, b.y)
        ctx.strokeStyle = '#f5a524'
        ctx.lineWidth = 4 * k
        ctx.stroke()
        const label = `${s.scaleMeters || '?'} m`
        ctx.font = `700 ${15 * k}px Inter, system-ui, sans-serif`
        const tw = ctx.measureText(label).width
        const mx = (a.x + b.x) / 2
        const my = (a.y + b.y) / 2
        ctx.fillStyle = 'rgba(16,42,67,0.9)'
        ctx.fillRect(mx - tw / 2 - 8 * k, my - 24 * k, tw + 16 * k, 24 * k)
        ctx.fillStyle = '#fff'
        ctx.fillText(label, mx - tw / 2, my - 7 * k)
      }
      for (const p of s.scalePts) {
        ctx.beginPath()
        ctx.arc(p.x, p.y, 8 * k, 0, Math.PI * 2)
        ctx.fillStyle = '#fff'
        ctx.fill()
        ctx.lineWidth = 3 * k
        ctx.strokeStyle = '#f5a524'
        ctx.stroke()
      }
    }
  }
}

// ---------- small form helper ----------

function Num(props: {
  id: string
  label: string
  value: number
  onChange: (n: number) => void
  min: number
  max: number
  unit?: string
  hint?: string
}) {
  const { id, label, value, onChange, min, max, unit, hint } = props
  const [text, setText] = useState(String(value))
  useEffect(() => {
    if (Number(text) !== value) setText(String(value))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])
  const n = Number(text)
  const invalid = text.trim() === '' || !Number.isFinite(n) || n < min || n > max
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="field-input">
        <input
          id={id}
          inputMode="decimal"
          value={text}
          aria-invalid={invalid}
          aria-describedby={hint ? `${id}-hint` : undefined}
          onChange={(e) => {
            setText(e.target.value)
            const v = Number(e.target.value)
            if (e.target.value.trim() !== '' && Number.isFinite(v) && v >= min && v <= max) onChange(v)
          }}
        />
        {unit && <span>{unit}</span>}
      </div>
      {invalid ? (
        <small className="field-error">
          Enter a number from {min} to {max}.
        </small>
      ) : (
        hint && <small id={`${id}-hint`}>{hint}</small>
      )}
    </div>
  )
}

// ---------- the studio ----------

function siteFromParam(value: string | null): SiteType {
  return value === 'farm' || value === 'commercial' ? value : 'rooftop'
}

export default function Studio() {
  const { user } = useAuth()
  const route = useRoute()
  const [initialSite] = useState<SiteType>(() => siteFromParam(route.params.get('site')))
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const dragRef = useRef<number | null>(null)
  const fileRef = useRef<HTMLInputElement | null>(null)

  const [step, setStep] = useState<Step>('start')
  const [site, setSite] = useState<SiteType>(initialSite)
  const [cfg, setCfg] = useState<Cfg>(() => defaultsFor(initialSite))
  const [bg, setBg] = useState<HTMLCanvasElement | null>(null)
  const [size, setSize] = useState({ w: 1200, h: 800 })
  const [polygon, setPolygon] = useState<Pt[]>([])
  const [scalePts, setScalePts] = useState<Pt[]>([])
  const [scaleMethod, setScaleMethod] = useState<ScaleMethod>('line')
  const [refMeters, setRefMeters] = useState(5)
  const [knownArea, setKnownArea] = useState(60)
  const [manualPpm, setManualPpm] = useState<number | null>(null)
  const [manualW, setManualW] = useState(10)
  const [manualL, setManualL] = useState(6)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const [dropping, setDropping] = useState(false)
  const [tick, setTick] = useState(0)
  const [mapBg, setMapBg] = useState(false)

  // pixels per metre
  const ppm = useMemo(() => {
    if (manualPpm) return manualPpm
    if (scaleMethod === 'line') {
      if (scalePts.length === 2 && refMeters > 0) {
        const d = dist(scalePts[0], scalePts[1])
        return d > 4 ? d / refMeters : null
      }
      return null
    }
    const areaPx = polygonArea(polygon)
    return polygon.length >= 3 && knownArea > 0 && areaPx > 0 ? Math.sqrt(areaPx / knownArea) : null
  }, [manualPpm, scaleMethod, scalePts, refMeters, polygon, knownArea])

  const panel = useMemo(() => {
    if (cfg.panelIdx >= 0) return PANEL_PRESETS[cfg.panelIdx]
    return { label: 'Custom', watts: cfg.customWatts, w: cfg.customW, l: cfg.customL }
  }, [cfg])

  const result = useMemo<LayoutResult | null>(() => {
    if (step !== 'layout' || !ppm || polygon.length < 3) return null
    return computeLayout({
      polygon,
      pxPerMeter: ppm,
      panel: { w: panel.w, l: panel.l, watts: panel.watts },
      mounting: cfg.mounting,
      tiltDeg: cfg.tiltDeg,
      setbackM: cfg.setbackM,
      gapM: cfg.gapM,
      sunElevDeg: 30,
      orientation: cfg.orientation,
      facing: cfg.facing,
      laneEvery: cfg.laneEvery,
      laneWidthM: cfg.laneWidthM,
    })
  }, [step, ppm, polygon, panel, cfg])

  const structure = useMemo(
    () => (result && result.count > 0 ? estimateStructure(result, cfg.mounting) : null),
    [result, cfg.mounting],
  )

  const quote = useMemo(
    () =>
      result && structure
        ? buildQuote({ kWp: result.kWp, panelCount: result.count, panelWatts: panel.watts, structure })
        : null,
    [result, structure, panel.watts],
  )
  const [printImg, setPrintImg] = useState('')

  const scaleMeters = scaleMethod === 'line' ? refMeters : 0

  // Step-specific hint, and bring the photo into view on phones.
  useEffect(() => {
    const hints: Record<Step, string> = {
      start: '',
      map: 'Zoom in on your roof or field, then tap its corners.',
      mark: 'Photo ready. Tap the corners of your roof or field.',
      scale: 'Now give us one real measurement so panels are the right size.',
      layout: 'Layout ready. Adjust the settings below to compare options.',
    }
    setStatus(hints[step])
    if (step === 'start' || step === 'map') return
    canvasRef.current?.parentElement?.scrollIntoView({ block: 'start', behavior: 'smooth' })
  }, [step])

  // redraw
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || step === 'start' || step === 'map') return
    const rect = canvas.getBoundingClientRect()
    const k = rect.width > 0 ? Math.max(0.6, size.w / rect.width) : 1
    paint(canvas, { bg, size, ppm, polygon, scalePts, scaleMeters, step, mounting: cfg.mounting, result, handles: true }, k)
  }, [bg, size, ppm, polygon, scalePts, scaleMeters, step, cfg.mounting, result, tick])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => setTick((t) => t + 1))
    ro.observe(canvas)
    return () => ro.disconnect()
  }, [step])

  // ---- photo / manual start ----

  async function handleFile(file: File | undefined | null) {
    if (!file) return
    setError('')
    setBusy(true)
    try {
      const canvas = await loadPhoto(file)
      setBg(canvas)
      setMapBg(false)
      setSize({ w: canvas.width, h: canvas.height })
      setPolygon([])
      setScalePts([])
      setManualPpm(null)
      setStep('mark')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not open that photo.')
    } finally {
      setBusy(false)
    }
  }

  function onPick(e: ChangeEvent<HTMLInputElement>) {
    void handleFile(e.target.files?.[0])
    e.target.value = ''
  }

  function onDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault()
    setDropping(false)
    void handleFile(e.dataTransfer.files?.[0])
  }

  async function handleMapDone(points: LatLng[]) {
    setError('')
    setBusy(true)
    try {
      const frame = buildFrame(points)
      const sat = await renderSatellite(frame)
      setBg(sat)
      setMapBg(!!sat)
      setSize({ w: frame.width, h: frame.height })
      setManualPpm(frame.ppm)
      setPolygon(frame.polygon)
      setScalePts([])
      setCfg((c) => ({ ...c, facing: 'south-down' })) // satellite maps have north at the top
      setStep('layout')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not use that area. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  function startManual() {
    setError('')
    const maxSide = Math.max(manualW, manualL)
    const p = 1080 / maxSide
    const w = Math.round(manualW * p + 120)
    const h = Math.round(manualL * p + 120)
    setBg(null)
    setMapBg(false)
    setSize({ w, h })
    setManualPpm(p)
    setPolygon([
      { x: 60, y: 60 },
      { x: 60 + manualW * p, y: 60 },
      { x: 60 + manualW * p, y: 60 + manualL * p },
      { x: 60, y: 60 + manualL * p },
    ])
    setScalePts([])
    setStep('layout')
  }

  function chooseSite(next: SiteType) {
    setSite(next)
    setCfg(defaultsFor(next))
  }

  function reset() {
    setStep('start')
    setBg(null)
    setMapBg(false)
    setPolygon([])
    setScalePts([])
    setManualPpm(null)
    setError('')
    setStatus('')
  }

  // ---- pointer handling ----

  const toImagePoint = useCallback(
    (e: ReactPointerEvent<HTMLCanvasElement>) => {
      const canvas = e.currentTarget
      const rect = canvas.getBoundingClientRect()
      const sx = size.w / rect.width
      return { p: { x: (e.clientX - rect.left) * sx, y: (e.clientY - rect.top) * sx }, k: sx }
    },
    [size.w],
  )

  function nearest(points: Pt[], p: Pt, radius: number) {
    let best = -1
    let bestD = radius
    points.forEach((q, i) => {
      const d = dist(p, q)
      if (d <= bestD) {
        best = i
        bestD = d
      }
    })
    return best
  }

  function clampPt(p: Pt): Pt {
    return { x: Math.min(size.w, Math.max(0, p.x)), y: Math.min(size.h, Math.max(0, p.y)) }
  }

  function onPointerDown(e: ReactPointerEvent<HTMLCanvasElement>) {
    if (step !== 'mark' && step !== 'scale') return
    const { p: raw, k } = toImagePoint(e)
    const p = clampPt(raw)
    const radius = 18 * Math.max(1, k)
    if (step === 'mark') {
      const idx = nearest(polygon, p, radius)
      if (idx >= 0) {
        dragRef.current = idx
        e.currentTarget.setPointerCapture(e.pointerId)
      } else if (polygon.length < 24) {
        setPolygon([...polygon, p])
      }
    } else {
      const idx = nearest(scalePts, p, radius)
      if (idx >= 0) {
        dragRef.current = idx
        e.currentTarget.setPointerCapture(e.pointerId)
      } else if (scalePts.length < 2) {
        setScalePts([...scalePts, p])
      } else {
        const closer = dist(p, scalePts[0]) < dist(p, scalePts[1]) ? 0 : 1
        setScalePts(scalePts.map((q, i) => (i === closer ? p : q)))
      }
    }
  }

  function onPointerMove(e: ReactPointerEvent<HTMLCanvasElement>) {
    const idx = dragRef.current
    if (idx === null) return
    const p = clampPt(toImagePoint(e).p)
    if (step === 'mark') setPolygon((prev) => prev.map((q, i) => (i === idx ? p : q)))
    else if (step === 'scale') setScalePts((prev) => prev.map((q, i) => (i === idx ? p : q)))
  }

  function onPointerUp() {
    dragRef.current = null
  }

  // ---- export / save ----

  function renderExport(): HTMLCanvasElement | null {
    if (!result || !ppm) return null
    const out = document.createElement('canvas')
    const bannerH = Math.round(size.w * 0.11)
    out.width = size.w
    out.height = size.h + bannerH
    const inner = document.createElement('canvas')
    inner.width = size.w
    inner.height = size.h
    const k = size.w / 1000
    paint(inner, { bg, size, ppm, polygon, scalePts, scaleMeters, step: 'layout', mounting: cfg.mounting, result, handles: false }, k)
    const ctx = out.getContext('2d')
    if (!ctx) return null
    ctx.drawImage(inner, 0, 0)
    ctx.fillStyle = '#0f2438'
    ctx.fillRect(0, size.h, size.w, bannerH)
    ctx.fillStyle = '#ffffff'
    ctx.font = `800 ${Math.round(bannerH * 0.3)}px Inter, system-ui, sans-serif`
    ctx.fillText(
      `${result.count} panels · ${result.kWp.toFixed(2)} kWp · ${SITES.find((s) => s.id === site)?.title ?? ''}`,
      size.w * 0.03,
      size.h + bannerH * 0.46,
    )
    ctx.fillStyle = '#9fb4c7'
    ctx.font = `500 ${Math.round(bannerH * 0.19)}px Inter, system-ui, sans-serif`
    ctx.fillText(
      'SolarPilot indicative layout · needs an on-site check by a qualified installer',
      size.w * 0.03,
      size.h + bannerH * 0.8,
    )
    return out
  }

  function download() {
    const out = renderExport()
    if (!out) return
    out.toBlob((blob) => {
      if (!blob) return
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'solarpilot-layout.png'
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 2000)
    }, 'image/png')
  }

  function printQuote() {
    const out = renderExport()
    setPrintImg(out ? out.toDataURL('image/png') : '')
    // let React paint the picture into the quote before the print dialog opens
    setTimeout(() => window.print(), 200)
  }

  function save() {
    if (!user || !result) return
    const out = renderExport()
    if (!out) return
    const thumbCanvas = document.createElement('canvas')
    const tw = 480
    thumbCanvas.width = tw
    thumbCanvas.height = Math.round((out.height / out.width) * tw)
    thumbCanvas.getContext('2d')?.drawImage(out, 0, 0, thumbCanvas.width, thumbCanvas.height)
    const siteTitle = SITES.find((s) => s.id === site)?.title ?? 'Design'
    const err = saveDesign(user.id, {
      id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`,
      createdAt: new Date().toISOString(),
      name: `${siteTitle} · ${result.kWp.toFixed(1)} kWp`,
      siteType: site,
      panels: result.count,
      kWp: result.kWp,
      areaM2: result.areaM2,
      yearlyKwh: yearlyKwh(result.kWp),
      thumb: thumbCanvas.toDataURL('image/jpeg', 0.7),
    })
    setStatus(err ?? 'Saved. You can find it on your profile page.')
    setError(err ?? '')
  }

  const set = <K extends keyof Cfg>(key: K, value: Cfg[K]) => setCfg((c) => ({ ...c, [key]: value }))

  const stepNames = ['Start', 'Mark area', 'Set scale', 'Layout']
  const stepIndex = step === 'start' ? 0 : step === 'map' || step === 'mark' ? 1 : step === 'scale' ? 2 : 3
  const aspect = size.w / size.h

  return (
    <div className="studio">
      <header className="page-head">
        <span className="eyebrow">DESIGN STUDIO</span>
        <h1>See solar panels on your roof or farm.</h1>
        <p>
          Find your place on the satellite map, mark your space, and SolarPilot fits panels and
          mounting structures for you. You can also upload your own photo, which stays on your device.
        </p>
      </header>

      <ol className="studio-steps" aria-label="Progress">
        {stepNames.map((name, i) => (
          <li
            key={name}
            className={i === stepIndex ? 'current' : i < stepIndex ? 'done' : ''}
            aria-current={i === stepIndex ? 'step' : undefined}
          >
            <span>{i < stepIndex ? '✓' : i + 1}</span>
            {name}
          </li>
        ))}
      </ol>

      <div className="studio-live" role="status" aria-live="polite">
        {status}
      </div>
      {error && (
        <div className="notice notice-error" role="alert">
          {error}
        </div>
      )}

      {step === 'start' && (
        <div className="studio-start">
          <section className="card">
            <h2>1 · What are you designing?</h2>
            <div className="site-picker" role="radiogroup" aria-label="Site type">
              {SITES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  role="radio"
                  aria-checked={site === s.id}
                  className={site === s.id ? 'site-card active' : 'site-card'}
                  onClick={() => chooseSite(s.id)}
                >
                  <span className="site-icon" aria-hidden="true">{s.icon}</span>
                  <strong>{s.title}</strong>
                  <small>{s.text}</small>
                </button>
              ))}
            </div>
          </section>

          <section className="card">
            <h2>2 · Find your place on the map</h2>
            <div className="start-map">
              <p>Search your address or village, zoom in on the satellite view and tap the corners of your roof or field. No photo or measuring needed.</p>
              <button type="button" className="btn btn-primary" onClick={() => setStep('map')}>
                Open satellite map
              </button>
            </div>

            <details className="start-alt">
              <summary>Prefer to upload a photo or type measurements?</summary>
            <div
              className={dropping ? 'dropzone dropping' : 'dropzone'}
              onDragOver={(e) => {
                e.preventDefault()
                setDropping(true)
              }}
              onDragLeave={() => setDropping(false)}
              onDrop={onDrop}
            >
              <div className="drop-icon" aria-hidden="true">⇧</div>
              <p>
                <strong>Drop a photo here</strong> or choose one from your phone or computer.
              </p>
              <input
                ref={fileRef}
                id="studio-file"
                className="visually-hidden"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={onPick}
              />
              <button
                type="button"
                className="btn btn-primary"
                disabled={busy}
                onClick={() => fileRef.current?.click()}
              >
                {busy ? 'Opening photo…' : 'Choose photo'}
              </button>
              <small>JPG, PNG or WebP up to 12 MB. A top-down view (satellite or drone) works best.</small>
            </div>

            <div className="or-line"><span>or type your measurements</span></div>
            <div className="manual-form">
              <Num id="manual-w" label="Width" value={manualW} onChange={setManualW} min={2} max={1000} unit="m" />
              <Num id="manual-l" label="Length" value={manualL} onChange={setManualL} min={2} max={1000} unit="m" />
              <button type="button" className="btn btn-outline" onClick={startManual}>
                Build layout
              </button>
            </div>
            </details>
          </section>

          <section className="card privacy-card">
            <h2>Private by design</h2>
            <ul className="tick-list">
              <li>Your photo is processed in your browser and is never uploaded.</li>
              <li>On the map, your search and the area you view are requested from the map providers (OpenStreetMap search, satellite imagery). The corners you mark are not sent to SolarPilot.</li>
              <li>Location data inside the photo (EXIF) is removed automatically.</li>
              <li>Saved designs keep only a small preview and the numbers, on this device.</li>
            </ul>
          </section>
        </div>
      )}

      {step === 'map' && (
        <Suspense fallback={<p className="muted" role="status">Loading map…</p>}>
          <MapPicker busy={busy} onDone={(pts) => void handleMapDone(pts)} onBack={() => setStep('start')} />
        </Suspense>
      )}

      {step !== 'start' && step !== 'map' && (
        <div className="studio-work">
          <div className="studio-left">
          <div className="studio-stage">
            <canvas
              ref={canvasRef}
              className={step === 'mark' || step === 'scale' ? 'studio-canvas drawing' : 'studio-canvas'}
              width={size.w}
              height={size.h}
              style={{ maxWidth: `min(100%, calc(72vh * ${aspect}))` }}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              role="img"
              aria-label={
                result
                  ? `Panel layout: ${result.count} panels, ${result.kWp.toFixed(2)} kilowatts`
                  : 'Photo workspace. Tap to mark the corners of your area.'
              }
            />
            {mapBg && <p className="map-credit muted">{TILE_CREDIT}</p>}
          </div>
            {step === 'layout' && result && result.count > 0 && ppm && (
              <div className="card studio3d-cta">
                <h2>See it in the new 3D Studio</h2>
                <p className="muted">Opens in a new tab with real panels, structure legs and a sun slider. This page stays as it is.</p>
                <a
                  className="btn btn-outline"
                  href="#/studio3d"
                  target="_blank"
                  rel="noopener"
                  onClick={() =>
                    saveHandoff({
                      polygon,
                      pxPerMeter: ppm,
                      panel: { w: panel.w, l: panel.l, watts: panel.watts },
                      mounting: cfg.mounting,
                      tiltDeg: cfg.tiltDeg,
                      setbackM: cfg.setbackM,
                      gapM: cfg.gapM,
                      sunElevDeg: 30,
                      orientation: cfg.orientation,
                      facing: cfg.facing,
                      laneEvery: cfg.laneEvery,
                      laneWidthM: cfg.laneWidthM,
                    })
                  }
                >
                  Open 3D Studio ↗
                </a>
              </div>
            )}
            {step === 'layout' && result && result.count > 0 && ppm && (
              <View3D
                result={result}
                polygon={polygon}
                ppm={ppm}
                mounting={cfg.mounting}
                tiltDeg={cfg.tiltDeg}
                slopeLenM={result.orientation === 'portrait' ? panel.l : panel.w}
                facing={cfg.facing}
              />
            )}
          </div>

          <aside className="studio-panel">
            {step === 'mark' && (
              <section className="card">
                <h2>Mark your area</h2>
                <p>
                  Tap each corner of the roof or field that can hold panels. Drag a dot to adjust it.
                  Leave out water tanks, stair rooms, trees and shade.
                </p>
                <p className="muted">Points marked: {polygon.length} (need at least 3)</p>
                <div className="btn-row">
                  <button type="button" className="btn btn-outline" onClick={() => setPolygon(polygon.slice(0, -1))} disabled={!polygon.length}>
                    Undo
                  </button>
                  <button type="button" className="btn btn-outline" onClick={() => setPolygon([])} disabled={!polygon.length}>
                    Clear
                  </button>
                </div>
                <button type="button" className="btn btn-primary btn-block" disabled={polygon.length < 3} onClick={() => setStep('scale')}>
                  Next: set scale
                </button>
                <button type="button" className="link-button" onClick={reset}>Start over</button>
              </section>
            )}

            {step === 'scale' && (
              <section className="card">
                <h2>Tell us the size</h2>
                <p>A photo has no scale, so give us one measurement you know.</p>
                <div className="segmented" role="tablist" aria-label="Scale method">
                  <button type="button" role="tab" aria-selected={scaleMethod === 'line'} className={scaleMethod === 'line' ? 'active' : ''} onClick={() => setScaleMethod('line')}>
                    Measure a length
                  </button>
                  <button type="button" role="tab" aria-selected={scaleMethod === 'area'} className={scaleMethod === 'area' ? 'active' : ''} onClick={() => setScaleMethod('area')}>
                    I know the area
                  </button>
                </div>
                {scaleMethod === 'line' ? (
                  <>
                    <p className="muted">
                      Tap two points on the photo along something you know, like one roof edge, then enter its real length.
                    </p>
                    <Num id="ref-m" label="Real length of that line" value={refMeters} onChange={setRefMeters} min={0.5} max={2000} unit="m" />
                    <button type="button" className="link-button" onClick={() => setScalePts([])} disabled={!scalePts.length}>
                      Reset line
                    </button>
                  </>
                ) : (
                  <Num id="known-area" label="Area of the marked space" value={knownArea} onChange={setKnownArea} min={4} max={400000} unit="m²" hint="1 acre ≈ 4,047 m². 1 sq ft ≈ 0.093 m²." />
                )}
                <div className="btn-row">
                  <button type="button" className="btn btn-outline" onClick={() => setStep('mark')}>Back</button>
                  <button type="button" className="btn btn-primary" disabled={!ppm} onClick={() => setStep('layout')}>
                    See my layout
                  </button>
                </div>
              </section>
            )}

            {step === 'layout' && result && (
              <>
                <section className="card results-card" aria-label="Results">
                  <h2>Your layout</h2>
                  {result.count === 0 ? (
                    <div className="notice notice-warn">
                      No panels fit with these settings. Try a smaller setback, a smaller panel, or check your scale.
                    </div>
                  ) : (
                    <>
                      <div className="stat-grid">
                        <div><strong>{result.count}</strong><span>Panels</span></div>
                        <div><strong>{result.kWp.toFixed(2)}</strong><span>kWp system</span></div>
                        <div><strong>{yearlyKwh(result.kWp).toLocaleString('en-IN')}</strong><span>kWh / year*</span></div>
                        <div><strong>{result.rows}</strong><span>Rows</span></div>
                      </div>
                      <dl className="facts">
                        <div><dt>Space marked</dt><dd>{Math.round(result.areaM2).toLocaleString('en-IN')} m²</dd></div>
                        <div><dt>Covered by panels</dt><dd>{result.coveragePct.toFixed(0)}%</dd></div>
                        <div><dt>Panel direction</dt><dd>{result.orientation === 'portrait' ? 'Upright (portrait)' : 'Sideways (landscape)'}</dd></div>
                        {cfg.mounting !== 'flush' && <div><dt>Row spacing</dt><dd>{result.rowPitchM.toFixed(2)} m</dd></div>}
                      </dl>
                      {structure && (
                        <div className="structure-box">
                          <h3>Structure needed*</h3>
                          <p>{structure.kind}</p>
                          <ul>
                            <li>{structure.railMetres.toLocaleString('en-IN')} m of mounting rail</li>
                            <li>{structure.supports.toLocaleString('en-IN')} {structure.supportLabel.toLowerCase()}</li>
                            <li>{structure.clamps.toLocaleString('en-IN')} panel clamps</li>
                          </ul>
                        </div>
                      )}
                      {result.capped && <div className="notice notice-warn">Showing the first 6,000 panels only.</div>}
                    </>
                  )}
                  <small className="muted">
                    *Indicative only. Real output depends on shade, weather and equipment. Roof strength, wiring and
                    local rules need an on-site check by a qualified installer.
                  </small>

                  <div className="btn-row stack">
                    <button type="button" className="btn btn-primary" onClick={download} disabled={!result.count}>
                      Download image
                    </button>
                    {user ? (
                      <button type="button" className="btn btn-outline" onClick={save} disabled={!result.count}>
                        Save to my profile
                      </button>
                    ) : (
                      <Link className="btn btn-outline" to="/login?next=/studio">
                        Sign in to save
                      </Link>
                    )}
                    <Link className="btn btn-ghost" to="/installers">Find installers ↗</Link>
                  </div>
                </section>

                {quote && result && (
                  <QuoteCard
                    quote={quote}
                    image={printImg}
                    onPrint={printQuote}
                    summary={`${result.count} panels · ${result.kWp.toFixed(2)} kWp · ${Math.round(result.areaM2)} m² marked`}
                  />
                )}

                <section className="card settings-card">
                  <h2>Adjust</h2>
                  <div className="field">
                    <label htmlFor="panel-select">Panel</label>
                    <select id="panel-select" value={cfg.panelIdx} onChange={(e) => set('panelIdx', Number(e.target.value))}>
                      {PANEL_PRESETS.map((p, i) => (
                        <option key={p.label} value={i}>{p.label}</option>
                      ))}
                      <option value={-1}>Custom size…</option>
                    </select>
                  </div>
                  {cfg.panelIdx === -1 && (
                    <div className="field-row">
                      <Num id="c-watts" label="Watts" value={cfg.customWatts} onChange={(n) => set('customWatts', n)} min={100} max={800} unit="W" />
                      <Num id="c-l" label="Long side" value={cfg.customL} onChange={(n) => set('customL', n)} min={0.8} max={3} unit="m" />
                      <Num id="c-w" label="Short side" value={cfg.customW} onChange={(n) => set('customW', n)} min={0.5} max={1.5} unit="m" />
                    </div>
                  )}

                  <div className="field">
                    <label htmlFor="mounting">Structure type</label>
                    <select id="mounting" value={cfg.mounting} onChange={(e) => set('mounting', e.target.value as Mounting)}>
                      <option value="flush">Flush on a sloped roof or metal shed</option>
                      <option value="tilted">Tilted frames on a flat roof</option>
                      <option value="ground">Ground-mount frames (farm / land)</option>
                    </select>
                  </div>

                  {cfg.mounting !== 'flush' && (
                    <>
                      <div className="field">
                        <label htmlFor="tilt">Tilt: {cfg.tiltDeg}°</label>
                        <input id="tilt" type="range" min={5} max={30} value={cfg.tiltDeg} onChange={(e) => set('tiltDeg', Number(e.target.value))} />
                        <small>Lower tilt fits more panels. 10 to 20° suits most of India.</small>
                      </div>
                      <div className="field">
                        <label htmlFor="facing">Where is south in your photo?</label>
                        <select id="facing" value={cfg.facing} onChange={(e) => set('facing', e.target.value as Facing)}>
                          <option value="south-down">Bottom (most satellite maps)</option>
                          <option value="south-up">Top</option>
                          <option value="south-left">Left</option>
                          <option value="south-right">Right</option>
                          <option value="auto">Not sure: line up with the roof edge</option>
                        </select>
                        <small>In India, panels should face south.</small>
                      </div>
                    </>
                  )}

                  <div className="field-row">
                    <Num id="setback" label="Edge gap" value={cfg.setbackM} onChange={(n) => set('setbackM', n)} min={0} max={10} unit="m" hint="Walkway and safety space." />
                    <div className="field">
                      <label htmlFor="orient">Panel direction</label>
                      <select id="orient" value={cfg.orientation} onChange={(e) => set('orientation', e.target.value as Orientation)}>
                        <option value="auto">Best fit</option>
                        <option value="portrait">Upright</option>
                        <option value="landscape">Sideways</option>
                      </select>
                    </div>
                  </div>

                  {site === 'farm' && (
                    <div className="field-row">
                      <Num id="lane-n" label="Tractor lane every" value={cfg.laneEvery} onChange={(n) => set('laneEvery', Math.round(n))} min={0} max={50} unit="rows" hint="0 means no lanes." />
                      <Num id="lane-w" label="Lane width" value={cfg.laneWidthM} onChange={(n) => set('laneWidthM', n)} min={1} max={10} unit="m" />
                    </div>
                  )}

                  <div className="btn-row">
                    {bg && <button type="button" className="btn btn-outline" onClick={() => setStep('scale')}>Change scale</button>}
                    {bg && <button type="button" className="btn btn-outline" onClick={() => setStep('mark')}>Edit area</button>}
                    <button type="button" className="btn btn-ghost" onClick={reset}>Start over</button>
                  </div>
                </section>
              </>
            )}
          </aside>
        </div>
      )}
    </div>
  )
}
