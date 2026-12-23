import { Suspense, lazy, useDeferredValue, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'

import { useAuth } from '../auth'
import { PANEL_PRESETS, type Mounting, type Orientation } from '../layout'
import QuoteCard from '../QuoteCard'
import { buildQuote } from '../quote'
import { saveDesign } from '../designs'
import { Link, useRoute } from '../router'
import { readStudioDraft, saveStudioDraft } from './draft'
import { renderPlanImage } from './exportPlan'
import { bbox, pointInPoly, polygonsNear, toPt, type Frame, type LatLng, type Pt } from './geo'
import MapView, { type PhotoBase, type Tool } from './MapView'
import { NO_EDITS, SITE_INFO, defaultsFor, isSiteType, type Edits, type Settings, type SiteType } from './model'
import { loadPhoto, rotateClockwise } from './photo'
import { applyEdits, packAuto, panelAt } from './placement'
import { makeRoof, roofAllows, MAX_SLOPE_DEG, MIN_SLOPE_DEG } from './roof'
import { renderSatellite } from './tiles'
import type { GroundImage } from './Viewer3D'

import './studio.css'

const Viewer3D = lazy(() => import('./Viewer3D'))

const MAX_CORNERS = 24
const STOREY_M = 3.3

type View = 'map' | '3d'

const TOOLS: { id: Tool; label: string; icon: string }[] = [
  { id: 'view', label: 'Move', icon: 'M5 12h14M12 5l-7 7 7 7M12 5l7 7-7 7' },
  { id: 'outline', label: 'Roof', icon: 'M4 18V9l8-5 8 5v9z' },
  { id: 'obstacle', label: 'Obstacles', icon: 'M5 5h14v14H5zM9 9l6 6M15 9l-6 6' },
  { id: 'panels', label: 'Panels', icon: 'M3 6h18v12H3zM9 6v12M15 6v12M3 12h18' },
]

const HINTS: Record<Tool, string> = {
  view: 'Search your address, then zoom in until you can see the roof clearly.',
  outline: 'Tap each corner of the roof, in order. Drag a numbered dot to adjust it.',
  obstacle: 'Tap around a water tank, stair room or any space that must stay clear, then press Finish shape.',
  panels: 'Tap a panel to remove it. Tap a dashed panel to bring it back. Tap an empty spot on the roof to add one. Drag a yellow-edged panel to move it.',
}

async function loadGround(frame: Frame, photo: PhotoBase | null, outline: Pt[]): Promise<GroundImage | null> {
  if (photo) return { canvas: photo.canvas, minX: 0, minY: 0, widthM: photo.widthM, heightM: photo.heightM }
  if (frame.kind !== 'geo') return null
  const b = bbox(outline)
  const spanW = b.maxX - b.minX
  const spanH = b.maxY - b.minY
  const pad = Math.max(25, Math.max(spanW, spanH) * 1.3)
  const minX = b.minX - pad
  const minY = b.minY - pad
  const widthM = spanW + pad * 2
  const heightM = spanH + pad * 2
  const ppm = Math.min(12, 2048 / Math.max(widthM, heightM))
  const canvas = await renderSatellite({
    origin: frame.origin,
    ppm,
    width: Math.round(widthM * ppm),
    height: Math.round(heightM * ppm),
    midX: minX + widthM / 2,
    midY: minY + heightM / 2,
  })
  return canvas ? { canvas, minX, minY, widthM, heightM } : null
}

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  )
}

export default function StudioPage() {
  const { params } = useRoute()
  const { user } = useAuth()
  const siteParam = params.get('site')

  // pick up where the person left off, unless the link asks for a different kind of site
  const [kept] = useState(() => {
    const d = readStudioDraft()
    return d && (!isSiteType(siteParam) || siteParam === d.site) ? d : null
  })
  const firstSite: SiteType = isSiteType(siteParam) ? siteParam : 'rooftop'

  const [site, setSite] = useState<SiteType>(kept?.site ?? firstSite)
  const [settings, setSettings] = useState<Settings>(() => kept?.settings ?? defaultsFor(firstSite))
  const [frame, setFrame] = useState<Frame | null>(kept?.frame ?? null)
  const frameRef = useRef<Frame | null>(frame)
  const [photo, setPhoto] = useState<PhotoBase | null>(kept?.photo ?? null)
  const [outline, setOutline] = useState<Pt[]>(kept?.outline ?? [])
  const [obstacles, setObstacles] = useState<Pt[][]>(kept?.obstacles ?? [])
  const [draft, setDraft] = useState<Pt[]>(kept?.draft ?? [])
  const [edits, setEdits] = useState<Edits>(kept?.edits ?? NO_EDITS)
  const [tool, setTool] = useState<Tool>('outline')
  const [view, setView] = useState<View>('map')
  const [hour, setHour] = useState(12)
  const [fitToken, setFitToken] = useState(kept && kept.outline.length >= 2 ? 1 : 0)
  const [scene, setScene] = useState<'satellite' | 'plain'>('satellite')
  const [ground, setGround] = useState<GroundImage | null>(null)
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const [printImg, setPrintImg] = useState('')
  const [photoDraft, setPhotoDraft] = useState<{ canvas: HTMLCanvasElement; widthM: string; south: string } | null>(null)
  const dragStart = useRef<{ index: number; from: Pt } | null>(null)

  const isFarm = site === 'farm'
  const sloped = !isFarm && settings.roofShape === 'gable'
  const deferred = useDeferredValue(settings)
  // sloped roofs always take flush panels, farms always stay flat
  const eff = useMemo(
    () => (isFarm ? { ...deferred, roofShape: 'flat' as const } : deferred.roofShape === 'gable' ? { ...deferred, mounting: 'flush' as const } : deferred),
    [deferred, isFarm],
  )
  const auto = useMemo(() => packAuto(outline, obstacles, eff), [outline, obstacles, eff])
  const plan = useMemo(() => applyEdits(auto, outline, eff, edits), [auto, outline, eff, edits])
  const roof = useMemo(
    () => makeRoof(outline, { shape: eff.roofShape, wallM: eff.buildingHeightM, slopeDeg: eff.slopeDeg, southOnly: eff.southSlopesOnly }),
    [outline, eff],
  )

  const hasRoof = outline.length >= 3
  const quote = useMemo(
    () => (plan.count > 0 ? buildQuote({ kWp: plan.kWp, panelCount: plan.count, panelWatts: plan.watts, structure: plan.structure }) : null),
    [plan],
  )
  const title = `${SITE_INFO[site].title} ${plan.kWp.toFixed(1)} kWp`

  // satellite picture for the 3D ground, loaded when the 3D view opens
  useEffect(() => {
    if (view !== '3d' || !frame || !hasRoof) return
    let live = true
    setGround(null)
    void loadGround(frame, photo, outline).then((g) => live && setGround(g))
    return () => {
      live = false
    }
  }, [view, frame, photo, outline, hasRoof])

  useEffect(() => {
    saveStudioDraft({ site, settings, frame, photo, outline, obstacles, draft, edits })
  }, [site, settings, frame, photo, outline, obstacles, draft, edits])

  const set = <K extends keyof Settings>(key: K, value: Settings[K]) => setSettings((s) => ({ ...s, [key]: value }))

  function changeSite(next: SiteType) {
    setSite(next)
    setSettings(defaultsFor(next))
    setStatus('')
  }

  // ---------- drawing ----------
  function ensureFrame(ll: LatLng): Frame {
    if (!frameRef.current) {
      frameRef.current = { kind: 'geo', origin: ll }
      setFrame(frameRef.current)
    }
    return frameRef.current
  }

  function addVertex(ll: LatLng) {
    const f = photo && frameRef.current ? frameRef.current : ensureFrame(ll)
    const p = toPt(f, ll)
    if (tool === 'outline') {
      if (outline.length >= MAX_CORNERS) return setStatus(`A roof outline can have up to ${MAX_CORNERS} corners.`)
      setOutline((o) => [...o, p])
      setStatus('')
    } else if (tool === 'obstacle') {
      if (!hasRoof) return setStatus('Draw the roof outline first, then mark obstacles inside it.')
      if (draft.length >= MAX_CORNERS) return
      setDraft((d) => [...d, p])
    }
  }

  function moveVertex(kind: 'outline' | 'draft', index: number, ll: LatLng) {
    const f = frameRef.current
    if (!f) return
    const p = toPt(f, ll)
    if (kind === 'outline') setOutline((o) => o.map((q, i) => (i === index ? p : q)))
    else setDraft((d) => d.map((q, i) => (i === index ? p : q)))
  }

  function finishObstacle() {
    if (draft.length < 3) return setStatus('An obstacle needs at least 3 corners.')
    setObstacles((o) => [...o, draft])
    setDraft([])
    setStatus('Obstacle added. Panels keep clear of it.')
  }

  function undo() {
    if (tool === 'outline') setOutline((o) => o.slice(0, -1))
    else if (tool === 'obstacle') {
      if (draft.length) setDraft((d) => d.slice(0, -1))
      else setObstacles((o) => o.slice(0, -1))
    }
  }

  function clearTool() {
    if (tool === 'outline') {
      setOutline([])
      setObstacles([])
      setDraft([])
      setEdits(NO_EDITS)
    } else if (tool === 'obstacle') {
      setDraft([])
      setObstacles([])
    } else if (tool === 'panels') setEdits(NO_EDITS)
  }

  // ---------- panel editing ----------
  function spotProblem(corners: Pt[], ignoreId?: string): string {
    if (!corners.every((c) => pointInPoly(c, outline))) return 'That panel would stick out of the roof outline.'
    if (obstacles.some((o) => o.length >= 3 && polygonsNear(corners, o, settings.obstacleMarginM))) return 'That spot is too close to an obstacle.'
    if (!roofAllows(roof, corners)) return 'Panels must sit on one roof slope, away from the ridge' + (settings.southSlopesOnly ? ' and not on a north slope.' : '.')
    if (plan.panels.some((p) => p.id !== ignoreId && polygonsNear(corners, p.corners, 0))) return 'That spot overlaps another panel.'
    return ''
  }

  function panelTap(at: Pt) {
    const hit = plan.panels.find((p) => pointInPoly(at, p.corners))
    if (hit) {
      if (hit.manual) {
        const index = Number(hit.id.slice(1))
        setEdits((e) => ({ ...e, added: e.added.filter((_, i) => i !== index) }))
      } else {
        setEdits((e) => ({ ...e, removed: [...e.removed, hit.centre] }))
      }
      return setStatus('')
    }
    const ghost = plan.removedPanels.find((p) => pointInPoly(at, p.corners))
    if (ghost) {
      setEdits((e) => ({ ...e, removed: e.removed.filter((r) => Math.hypot(r.x - ghost.centre.x, r.y - ghost.centre.y) > 0.45) }))
      return setStatus('')
    }
    if (!pointInPoly(at, outline)) return setStatus('Tap inside the roof outline to add a panel.')
    const corners = panelAt(at, plan.alongM, plan.depthM, plan.angleDeg)
    const problem = spotProblem(corners)
    if (problem) return setStatus(problem)
    setEdits((e) => ({ ...e, added: [...e.added, at] }))
    setStatus('')
  }

  function manualMove(index: number, at: Pt, final: boolean) {
    if (!dragStart.current || dragStart.current.index !== index) {
      dragStart.current = { index, from: edits.added[index] }
    }
    const put = (c: Pt) => setEdits((e) => ({ ...e, added: e.added.map((q, i) => (i === index ? c : q)) }))
    if (!final) return put(at)
    const problem = spotProblem(panelAt(at, plan.alongM, plan.depthM, plan.angleDeg), `m${index}`)
    if (problem) {
      put(dragStart.current.from)
      setStatus(problem)
    } else {
      put(at)
      setStatus('')
    }
    dragStart.current = null
  }

  // ---------- photo mode ----------
  async function onPhoto(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setBusy(true)
    try {
      setPhotoDraft({ canvas: await loadPhoto(file), widthM: '20', south: 'down' })
      setStatus('')
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'That photo could not be used.')
    } finally {
      setBusy(false)
    }
  }

  function usePhoto() {
    if (!photoDraft) return
    const widthM = Number(photoDraft.widthM)
    if (!Number.isFinite(widthM) || widthM < 2 || widthM > 2000) return setStatus('Enter the width shown in the photo, between 2 and 2000 metres.')
    const turns = { down: 0, left: 1, up: 2, right: 3 }[photoDraft.south] ?? 0
    const canvas = rotateClockwise(photoDraft.canvas, turns)
    const heightM = (widthM * canvas.height) / canvas.width
    const f: Frame = { kind: 'photo', widthM, heightM }
    frameRef.current = f
    setFrame(f)
    setPhoto({ canvas, widthM, heightM })
    resetDrawing()
    setPhotoDraft(null)
    setStatus('')
  }

  function backToMap() {
    frameRef.current = null
    setFrame(null)
    setPhoto(null)
    resetDrawing()
  }

  function resetDrawing() {
    setOutline([])
    setObstacles([])
    setDraft([])
    setEdits(NO_EDITS)
    setTool('outline')
    setView('map')
  }

  // ---------- export, print, save ----------
  async function makeImage() {
    if (!frame || !hasRoof) return null
    return renderPlanImage({ frame, photo, outline, obstacles, plan, title })
  }

  async function download() {
    setBusy(true)
    try {
      const img = await makeImage()
      img?.toBlob((blob) => {
        if (!blob) return
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = 'solarpilot-layout.png'
        a.click()
        setTimeout(() => URL.revokeObjectURL(url), 2000)
      }, 'image/png')
    } finally {
      setBusy(false)
    }
  }

  async function printQuote() {
    setBusy(true)
    try {
      const img = await makeImage()
      setPrintImg(img ? img.toDataURL('image/png') : '')
      setTimeout(() => window.print(), 250)
    } finally {
      setBusy(false)
    }
  }

  async function save() {
    if (!user || !plan.count) return
    setBusy(true)
    try {
      const img = await makeImage()
      if (!img) return
      const thumb = document.createElement('canvas')
      thumb.width = 480
      thumb.height = Math.round((img.height / img.width) * 480)
      thumb.getContext('2d')?.drawImage(img, 0, 0, thumb.width, thumb.height)
      const err = saveDesign(user.id, {
        id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`,
        createdAt: new Date().toISOString(),
        name: title,
        siteType: site,
        panels: plan.count,
        kWp: plan.kWp,
        areaM2: plan.areaM2,
        yearlyKwh: plan.yearlyKwh,
        thumb: thumb.toDataURL('image/jpeg', 0.7),
      })
      setStatus(err ?? 'Saved. You can find it on your profile page.')
    } finally {
      setBusy(false)
    }
  }

  const storeys = Math.max(1, Math.round(settings.buildingHeightM / STOREY_M))

  return (
    <div className="sp">
      <header className="sp-head">
        <div>
          <span className="eyebrow">Design Studio</span>
          <h1>Plan solar on your own roof</h1>
        </div>
        <div className="sp-sites" role="group" aria-label="Site type">
          {(Object.keys(SITE_INFO) as SiteType[]).map((id) => (
            <button key={id} type="button" aria-pressed={site === id} onClick={() => changeSite(id)}>
              <strong>{SITE_INFO[id].title}</strong>
              <span>{SITE_INFO[id].text}</span>
            </button>
          ))}
        </div>
      </header>

      <div className="sp-body">
        <section className="sp-stage" aria-label="Map and 3D view">
          <div className="sp-bar">
            <div className="sp-seg" role="group" aria-label="View">
              <button type="button" aria-pressed={view === 'map'} onClick={() => setView('map')}>Map</button>
              <button type="button" aria-pressed={view === '3d'} onClick={() => setView('3d')} disabled={!hasRoof}>3D</button>
            </div>
            {view === 'map' && (
              <div className="sp-tools" role="group" aria-label="Drawing tools">
                {TOOLS.map((t) => (
                  <button key={t.id} type="button" aria-pressed={tool === t.id} onClick={() => setTool(t.id)} disabled={t.id === 'panels' && !hasRoof}>
                    <Icon d={t.icon} />
                    <span>{t.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="sp-canvas">
            {view === 'map' ? (
              <MapView
                key={photo ? 'photo' : 'geo'}
                frame={frame}
                photo={photo}
                outline={outline}
                obstacles={obstacles}
                draft={draft}
                plan={plan}
                tool={tool}
                fitToken={fitToken}
                onAddVertex={addVertex}
                onMoveVertex={moveVertex}
                onPanelTap={panelTap}
                onManualMove={manualMove}
              />
            ) : frame && hasRoof ? (
              <Suspense fallback={<p className="sp-loading" role="status">Loading 3D view…</p>}>
                <Viewer3D
                  plan={plan}
                  outline={outline}
                  obstacles={obstacles}
                  heightM={isFarm ? 0 : settings.buildingHeightM}
                  tiltDeg={settings.tiltDeg}
                  ground={ground}
                  hour={hour}
                  roof={roof}
                  scene={scene}
                  chip={`${plan.count} panels, ${plan.kWp.toFixed(1)} kWp`}
                  label="Interactive 3D model of your roof with the solar panels"
                />
              </Suspense>
            ) : (
              <div className="sp-empty"><h3>Draw the roof first</h3><p>Switch to the map, tap the corners of your roof, then come back to see it in 3D.</p></div>
            )}
          </div>

          {view === 'map' ? (
            <div className="sp-under">
              <p className="sp-hint">{HINTS[tool]}</p>
              <div className="sp-actions">
                {(tool === 'outline' || tool === 'obstacle') && (
                  <button type="button" className="sp-btn" onClick={undo} disabled={tool === 'outline' ? !outline.length : !draft.length && !obstacles.length}>Undo</button>
                )}
                {tool === 'obstacle' && (
                  <button type="button" className="sp-btn sp-btn-primary" onClick={finishObstacle} disabled={draft.length < 3}>Finish shape</button>
                )}
                {tool !== 'view' && (
                  <button type="button" className="sp-btn" onClick={clearTool} disabled={tool === 'outline' ? !outline.length : tool === 'obstacle' ? !draft.length && !obstacles.length : !edits.added.length && !edits.removed.length}>
                    {tool === 'panels' ? 'Reset edits' : 'Clear'}
                  </button>
                )}
                {hasRoof && (
                  <button type="button" className="sp-btn" onClick={() => setFitToken((n) => n + 1)}>Zoom to roof</button>
                )}
              </div>
            </div>
          ) : (
            <div className="sp-under">
              <label className="sp-slider" htmlFor="sp-hour">
                <span>Sun at <strong>{fmtHour(hour)}</strong></span>
                <input id="sp-hour" type="range" min={7} max={17} step={0.25} value={hour} onChange={(e) => setHour(Number(e.target.value))} />
              </label>
              <div className="sp-seg" role="group" aria-label="3D background">
                <button type="button" aria-pressed={scene === 'satellite'} onClick={() => setScene('satellite')}>Satellite ground</button>
                <button type="button" aria-pressed={scene === 'plain'} onClick={() => setScene('plain')}>Lawn and trees</button>
              </div>
              <p className="sp-hint">The 3D model shows {sloped ? `a sloped roof (${settings.slopeDeg}°) on ${settings.buildingHeightM.toFixed(1)} m walls` : `a flat roof at ${isFarm ? 'ground level' : `${settings.buildingHeightM.toFixed(1)} m`}`}. Sun path is an average for central India, not a shading study.</p>
            </div>
          )}
          <p className="sp-status" role="status" aria-live="polite">{status}</p>
        </section>

        <aside className="sp-side">
          <section className="sp-card sp-summary" aria-label="Summary">
            <div><strong>{plan.count}</strong><span>panels</span></div>
            <div><strong>{plan.kWp.toFixed(2)}</strong><span>kWp</span></div>
            <div><strong>{plan.yearlyKwh.toLocaleString('en-IN')}</strong><span>kWh / year*</span></div>
            <div><strong>{Math.round(plan.coveragePct)}%</strong><span>of roof covered</span></div>
            {plan.capped && <p className="sp-note">Limited to 6,000 panels. Mark a smaller area for a full layout.</p>}
            {!hasRoof && <p className="sp-note">Tap at least 3 corners of the roof to see panels.</p>}
          </section>

          <details className="sp-card" open>
            <summary>Roof and panels</summary>
            {!isFarm && (
              <label className="sp-field">
                <span>Building height</span>
                <select value={storeys} onChange={(e) => set('buildingHeightM', Number(e.target.value) * STOREY_M)}>
                  {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                    <option key={n} value={n}>{n} {n === 1 ? 'storey' : 'storeys'} ({(n * STOREY_M).toFixed(1)} m)</option>
                  ))}
                </select>
              </label>
            )}
            {!isFarm && (
              <label className="sp-field">
                <span>Roof shape</span>
                <select value={settings.roofShape} onChange={(e) => set('roofShape', e.target.value as Settings['roofShape'])}>
                  <option value="flat">Flat terrace</option>
                  <option value="gable">Sloped roof (two sides)</option>
                </select>
              </label>
            )}
            {sloped && (
              <>
                <label className="sp-field">
                  <span>Roof slope: <strong>{settings.slopeDeg}°</strong></span>
                  <input type="range" min={MIN_SLOPE_DEG} max={MAX_SLOPE_DEG} step={1} value={settings.slopeDeg} onChange={(e) => set('slopeDeg', Number(e.target.value))} />
                  <small>The ridge runs along the longest side of your outline.</small>
                </label>
                <label className="sp-check">
                  <input type="checkbox" checked={settings.southSlopesOnly} onChange={(e) => set('southSlopesOnly', e.target.checked)} />
                  <span>Panels on south-facing slopes only</span>
                </label>
              </>
            )}
            <label className="sp-field">
              <span>Panel</span>
              <select value={settings.panelIdx} onChange={(e) => set('panelIdx', Number(e.target.value))}>
                {PANEL_PRESETS.map((p, i) => <option key={p.label} value={i}>{p.label}</option>)}
                <option value={-1}>Custom size</option>
              </select>
            </label>
            {settings.panelIdx === -1 && (
              <div className="sp-row">
                <NumberField label="Watts" value={settings.customWatts} min={50} max={1500} step={5} onChange={(v) => set('customWatts', v)} />
                <NumberField label="Length (m)" value={settings.customL} min={0.5} max={4} step={0.01} onChange={(v) => set('customL', v)} />
                <NumberField label="Width (m)" value={settings.customW} min={0.3} max={3} step={0.01} onChange={(v) => set('customW', v)} />
              </div>
            )}
            {!sloped && <label className="sp-field">
              <span>Mounting</span>
              <select value={settings.mounting} onChange={(e) => set('mounting', e.target.value as Mounting)}>
                <option value="tilted">Tilted frames on a flat roof</option>
                <option value="flush">Flush on the roof</option>
                <option value="ground">Ground-mount frames</option>
              </select>
            </label>}
            {!sloped && settings.mounting !== 'flush' && (
              <label className="sp-field">
                <span>Tilt: <strong>{settings.tiltDeg}°</strong></span>
                <input type="range" min={0} max={35} step={1} value={settings.tiltDeg} onChange={(e) => set('tiltDeg', Number(e.target.value))} />
                <small>A lower tilt fits more panels. 10 to 20° suits most of India.</small>
              </label>
            )}
            <div className="sp-row">
              <NumberField label="Edge gap (m)" value={settings.setbackM} min={0} max={10} step={0.1} onChange={(v) => set('setbackM', v)} />
              <NumberField label="Obstacle gap (m)" value={settings.obstacleMarginM} min={0} max={5} step={0.1} onChange={(v) => set('obstacleMarginM', v)} />
            </div>
            <label className="sp-field">
              <span>Panel direction</span>
              <select value={settings.orientation} onChange={(e) => set('orientation', e.target.value as Orientation)}>
                <option value="auto">Best fit</option>
                <option value="portrait">Upright (portrait)</option>
                <option value="landscape">Sideways (landscape)</option>
              </select>
            </label>
            {isFarm && (
              <div className="sp-row">
                <NumberField label="Lane every (rows)" value={settings.laneEvery} min={0} max={50} step={1} onChange={(v) => set('laneEvery', v)} />
                <NumberField label="Lane width (m)" value={settings.laneWidthM} min={1} max={10} step={0.5} onChange={(v) => set('laneWidthM', v)} />
              </div>
            )}
          </details>

          {(obstacles.length > 0 || edits.added.length > 0 || edits.removed.length > 0) && (
            <section className="sp-card" aria-label="Your changes">
              <h2>Your changes</h2>
              <ul className="sp-list">
                {obstacles.map((o, i) => (
                  <li key={i}>
                    <span>Obstacle {i + 1} ({o.length} corners)</span>
                    <button type="button" className="sp-btn" onClick={() => setObstacles((all) => all.filter((_, k) => k !== i))}>Remove</button>
                  </li>
                ))}
                {(edits.added.length > 0 || edits.removed.length > 0) && (
                  <li>
                    <span>{edits.removed.length} removed, {edits.added.length} added by hand</span>
                    <button type="button" className="sp-btn" onClick={() => setEdits(NO_EDITS)}>Reset</button>
                  </li>
                )}
              </ul>
            </section>
          )}

          <section className="sp-card" aria-label="Photo option">
            <h2>{photo ? 'Using your photo' : 'No satellite view for your place?'}</h2>
            {photo ? (
              <button type="button" className="sp-btn" onClick={backToMap}>Back to the satellite map</button>
            ) : photoDraft ? (
              <div className="sp-photo">
                <img src={photoDraft.canvas.toDataURL('image/jpeg', 0.5)} alt="Your uploaded photo" />
                <NumberField label="How wide is the area in the photo? (m)" value={Number(photoDraft.widthM) || 0} min={2} max={2000} step={1} onChange={(v) => setPhotoDraft({ ...photoDraft, widthM: String(v) })} />
                <label className="sp-field">
                  <span>Which side of the photo is south?</span>
                  <select value={photoDraft.south} onChange={(e) => setPhotoDraft({ ...photoDraft, south: e.target.value })}>
                    <option value="down">Bottom (most satellite photos)</option>
                    <option value="up">Top</option>
                    <option value="left">Left</option>
                    <option value="right">Right</option>
                  </select>
                </label>
                <div className="sp-actions">
                  <button type="button" className="sp-btn sp-btn-primary" onClick={usePhoto}>Use this photo</button>
                  <button type="button" className="sp-btn" onClick={() => setPhotoDraft(null)}>Cancel</button>
                </div>
              </div>
            ) : (
              <>
                <p className="muted">Upload a top-down photo instead. It stays on your device.</p>
                <label className="sp-btn sp-file">
                  Choose a photo
                  <input type="file" accept="image/jpeg,image/png,image/webp" onChange={onPhoto} disabled={busy} />
                </label>
              </>
            )}
          </section>

          <section className="sp-card sp-export" aria-label="Save and share">
            <button type="button" className="sp-btn sp-btn-primary" onClick={download} disabled={!plan.count || busy}>Download plan image</button>
            {user ? (
              <button type="button" className="sp-btn" onClick={save} disabled={!plan.count || busy}>Save to my profile</button>
            ) : (
              <Link className="sp-btn" to="/login?next=/studio">Sign in to save</Link>
            )}
            <Link className="sp-btn" to="/installers">Find installers</Link>
          </section>

          {quote && (
            <QuoteCard
              quote={quote}
              summary={`${plan.count} panels, ${plan.kWp.toFixed(2)} kWp, ${SITE_INFO[site].title}`}
              image={printImg}
              onPrint={() => void printQuote()}
            />
          )}
          <p className="muted sp-fine">*Indicative only. Real output depends on shade, weather and equipment. Roof strength, wiring and local rules need an on-site check by a qualified installer.</p>
        </aside>
      </div>
    </div>
  )
}

function fmtHour(h: number) {
  const whole = Math.floor(h)
  const mins = Math.round((h - whole) * 60)
  return `${whole > 12 ? whole - 12 : whole}:${String(mins).padStart(2, '0')} ${whole >= 12 ? 'pm' : 'am'}`
}

function NumberField(props: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void }) {
  return (
    <label className="sp-field">
      <span>{props.label}</span>
      <input
        type="number"
        inputMode="decimal"
        value={props.value}
        min={props.min}
        max={props.max}
        step={props.step}
        onChange={(e) => {
          const v = Number(e.target.value)
          if (Number.isFinite(v)) props.onChange(Math.min(props.max, Math.max(props.min, v)))
        }}
      />
    </label>
  )
}
