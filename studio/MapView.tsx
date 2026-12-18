import L from 'leaflet'
import { useEffect, useRef, useState, type FormEvent } from 'react'

import 'leaflet/dist/leaflet.css'

import { toLatLng, toPt, type Frame, type LatLng, type Pt } from './geo'
import type { Placed, Plan } from './placement'
import { STREET_CREDIT, STREET_URL, TILE_CREDIT, TILE_URL } from './tiles'

export type Tool = 'view' | 'outline' | 'obstacle' | 'panels'

export type PhotoBase = { canvas: HTMLCanvasElement; widthM: number; heightM: number }

type Props = {
  frame: Frame | null
  photo: PhotoBase | null
  outline: Pt[]
  obstacles: Pt[][]
  draft: Pt[]
  plan: Plan
  tool: Tool
  /** Changes whenever the view should zoom to the outline. */
  fitToken: number
  onAddVertex: (ll: LatLng) => void
  onMoveVertex: (kind: 'outline' | 'draft', index: number, ll: LatLng) => void
  onPanelTap: (at: Pt) => void
  onManualMove: (index: number, at: Pt, final: boolean) => void
}

type Place = { name: string; lat: number; lng: number }
type Basemap = 'satellite' | 'street'

const TAP_SLOP_PX = 7
const TAP_MS = 600

function dot(n: number, cls: string) {
  return L.divIcon({ className: `sp-dot ${cls}`, html: `<span>${n}</span>`, iconSize: [28, 28], iconAnchor: [14, 14] })
}

export default function MapView(props: Props) {
  const { frame, photo, outline, obstacles, draft, plan, tool, fitToken } = props
  const el = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<L.Map | null>(null)
  const groupRef = useRef<L.LayerGroup | null>(null)
  const baseRef = useRef<Record<Basemap, L.TileLayer> | null>(null)
  const rendererRef = useRef<L.Canvas | null>(null)
  const latest = useRef(props)
  latest.current = props

  const [basemap, setBasemap] = useState<Basemap>('satellite')
  const [notice, setNotice] = useState('')
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Place[]>([])
  const [searching, setSearching] = useState(false)
  const [message, setMessage] = useState('')

  // ---------- create the map once ----------
  useEffect(() => {
    if (!el.current) return
    let map: L.Map
    if (photo) {
      map = L.map(el.current, { crs: L.CRS.Simple, minZoom: -6, maxZoom: 8, zoomSnap: 0.25, attributionControl: false })
      const bounds = L.latLngBounds([0, 0], [-photo.heightM, photo.widthM])
      L.imageOverlay(photo.canvas.toDataURL('image/jpeg', 0.9), bounds).addTo(map)
      map.fitBounds(bounds)
    } else {
      map = L.map(el.current, { worldCopyJump: true, zoomSnap: 0.5 }).setView([22.5, 79], 5)
      const satellite = L.tileLayer(TILE_URL, { maxZoom: 21, maxNativeZoom: 19, attribution: TILE_CREDIT })
      const street = L.tileLayer(STREET_URL, { maxZoom: 21, maxNativeZoom: 19, attribution: STREET_CREDIT })
      satellite.addTo(map)
      baseRef.current = { satellite, street }
      let loaded = 0
      let failed = 0
      satellite.on('tileload', () => {
        loaded += 1
      })
      satellite.on('tileerror', () => {
        failed += 1
        if (loaded === 0 && failed >= 4) {
          setBasemap('street')
          setNotice('Satellite images could not load here, so the street map is shown. You can still mark your area.')
        }
      })
    }
    rendererRef.current = L.canvas({ padding: 0.4 })
    groupRef.current = L.layerGroup().addTo(map)
    mapRef.current = map

    map.on('click', (e: L.LeafletMouseEvent) => {
      const t = latest.current.tool
      if (t === 'outline' || t === 'obstacle') latest.current.onAddVertex({ lat: e.latlng.lat, lng: e.latlng.lng })
    })

    // Panel editing works on raw pointer events so one finger edits and two fingers still zoom.
    const container = map.getContainer()
    const pointers = new Set<number>()
    let down: { x: number; y: number; t: number; manual: number | null; moved: boolean; cancelled: boolean } | null = null
    let raf = 0
    let pending: { index: number; at: Pt } | null = null

    const atPoint = (e: PointerEvent): Pt | null => {
      const f = latest.current.frame
      if (!f) return null
      const rect = container.getBoundingClientRect()
      const ll = map.containerPointToLatLng(L.point(e.clientX - rect.left, e.clientY - rect.top))
      return toPt(f, { lat: ll.lat, lng: ll.lng })
    }
    const manualIndexAt = (p: Pt): number | null => {
      const hit = latest.current.plan.panels.find((q: Placed) => q.manual && inQuad(p, q))
      return hit ? Number(hit.id.slice(1)) : null
    }
    const onDown = (e: PointerEvent) => {
      if (latest.current.tool !== 'panels' || (e.target as HTMLElement).closest('.leaflet-control, .sp-overlay')) return
      pointers.add(e.pointerId)
      if (pointers.size > 1) {
        if (down) down.cancelled = true
        return
      }
      const p = atPoint(e)
      down = { x: e.clientX, y: e.clientY, t: Date.now(), manual: p ? manualIndexAt(p) : null, moved: false, cancelled: false }
    }
    const onMove = (e: PointerEvent) => {
      if (!down || down.cancelled || pointers.size !== 1) return
      if (!down.moved && Math.hypot(e.clientX - down.x, e.clientY - down.y) > TAP_SLOP_PX) down.moved = true
      if (down.moved && down.manual !== null) {
        const p = atPoint(e)
        if (!p) return
        pending = { index: down.manual, at: p }
        if (!raf) {
          raf = requestAnimationFrame(() => {
            raf = 0
            if (pending) latest.current.onManualMove(pending.index, pending.at, false)
          })
        }
      }
    }
    const onUp = (e: PointerEvent) => {
      pointers.delete(e.pointerId)
      if (!down) return
      const d = down
      if (pointers.size === 0) down = null
      if (d.cancelled || latest.current.tool !== 'panels') return
      const p = atPoint(e)
      if (!p) return
      if (!d.moved && Date.now() - d.t < TAP_MS) latest.current.onPanelTap(p)
      else if (d.moved && d.manual !== null) latest.current.onManualMove(d.manual, p, true)
    }
    const onCancel = (e: PointerEvent) => {
      pointers.delete(e.pointerId)
      down = null
    }
    container.addEventListener('pointerdown', onDown)
    container.addEventListener('pointermove', onMove)
    container.addEventListener('pointerup', onUp)
    container.addEventListener('pointercancel', onCancel)
    const resize = window.setTimeout(() => map.invalidateSize(), 0)

    return () => {
      window.clearTimeout(resize)
      if (raf) cancelAnimationFrame(raf)
      container.removeEventListener('pointerdown', onDown)
      container.removeEventListener('pointermove', onMove)
      container.removeEventListener('pointerup', onUp)
      container.removeEventListener('pointercancel', onCancel)
      map.remove()
      mapRef.current = null
      groupRef.current = null
      baseRef.current = null
    }
    // the map is created once per photo or satellite session (the parent re-keys this component)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ---------- tool changes: cursor and dragging ----------
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    const c = map.getContainer()
    if (tool === 'panels') {
      map.dragging.disable()
      c.style.touchAction = 'none'
      c.style.cursor = 'pointer'
    } else {
      map.dragging.enable()
      c.style.touchAction = ''
      c.style.cursor = tool === 'outline' || tool === 'obstacle' ? 'crosshair' : ''
    }
  }, [tool])

  // ---------- basemap switch ----------
  useEffect(() => {
    const map = mapRef.current
    const bases = baseRef.current
    if (!map || !bases) return
    const [on, off] = basemap === 'satellite' ? [bases.satellite, bases.street] : [bases.street, bases.satellite]
    if (map.hasLayer(off)) map.removeLayer(off)
    if (!map.hasLayer(on)) on.addTo(map).bringToBack()
  }, [basemap])

  // ---------- draw the drawing ----------
  useEffect(() => {
    const group = groupRef.current
    const renderer = rendererRef.current
    if (!group || !renderer) return
    group.clearLayers()
    if (!frame) return
    const ll = (p: Pt) => L.latLng(toLatLng(frame, p))
    const ring = (pts: Pt[]) => pts.map(ll)

    if (outline.length >= 2) {
      const style = { renderer, color: '#16a36a', weight: 3, dashArray: '8 6', fillColor: '#16a36a', fillOpacity: 0.1, interactive: false }
      if (outline.length >= 3) L.polygon(ring(outline), style).addTo(group)
      else L.polyline(ring(outline), style).addTo(group)
    }
    for (const o of obstacles) {
      if (o.length >= 3) {
        L.polygon(ring(o), { renderer, color: '#d92d20', weight: 2, fillColor: '#d92d20', fillOpacity: 0.35, interactive: false }).addTo(group)
      }
    }
    if (draft.length >= 2) {
      const style = { renderer, color: '#f79009', weight: 3, dashArray: '6 5', fillColor: '#f79009', fillOpacity: 0.2, interactive: false }
      if (draft.length >= 3) L.polygon(ring(draft), style).addTo(group)
      else L.polyline(ring(draft), style).addTo(group)
    }

    const auto = plan.panels.filter((p) => !p.manual).map((p) => ring(p.corners))
    const hand = plan.panels.filter((p) => p.manual).map((p) => ring(p.corners))
    if (auto.length) {
      L.polygon(auto, { renderer, color: '#d6ebff', weight: 1, fillColor: '#1f5fa8', fillOpacity: 0.82, interactive: false }).addTo(group)
    }
    if (hand.length) {
      L.polygon(hand, { renderer, color: '#ffd166', weight: 2, fillColor: '#2a6fbd', fillOpacity: 0.9, interactive: false }).addTo(group)
    }
    if (tool === 'panels' && plan.removedPanels.length) {
      L.polygon(plan.removedPanels.map((p) => ring(p.corners)), {
        renderer, color: '#ffffff', weight: 1.5, dashArray: '3 4', fillColor: '#ffffff', fillOpacity: 0.12, interactive: false,
      }).addTo(group)
    }

    const vertices = tool === 'outline' ? { kind: 'outline' as const, pts: outline, cls: 'sp-dot-roof' } : tool === 'obstacle' ? { kind: 'draft' as const, pts: draft, cls: 'sp-dot-obstacle' } : null
    if (vertices) {
      vertices.pts.forEach((p, i) => {
        const m = L.marker(ll(p), { icon: dot(i + 1, vertices.cls), draggable: true, keyboard: false }).addTo(group)
        m.on('dragend', () => {
          const at = m.getLatLng()
          latest.current.onMoveVertex(vertices.kind, i, { lat: at.lat, lng: at.lng })
        })
      })
    }
  }, [frame, outline, obstacles, draft, plan, tool])

  // ---------- zoom to the outline on request ----------
  useEffect(() => {
    const map = mapRef.current
    if (!map || !frame || fitToken === 0 || outline.length < 2) return
    map.fitBounds(L.latLngBounds(outline.map((p) => L.latLng(toLatLng(frame, p)))), { padding: [48, 48], maxZoom: 20 })
    // only when the token changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitToken])

  // ---------- search and locate ----------
  async function search(e: FormEvent) {
    e.preventDefault()
    const q = query.trim()
    if (q.length < 3) {
      setMessage('Type at least 3 letters of an address, village or city.')
      return
    }
    setSearching(true)
    setMessage('')
    setResults([])
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&countrycodes=in&q=${encodeURIComponent(q)}`
      const res = await fetch(url, { headers: { Accept: 'application/json' } })
      if (!res.ok) throw new Error('search failed')
      const data = (await res.json()) as { display_name?: string; lat?: string; lon?: string }[]
      const places = data
        .map((d) => ({ name: String(d.display_name ?? ''), lat: Number(d.lat), lng: Number(d.lon) }))
        .filter((d) => d.name && Number.isFinite(d.lat) && Number.isFinite(d.lng))
      if (!places.length) setMessage('No place found. Try a nearby town or landmark, then zoom in.')
      setResults(places)
    } catch {
      setMessage('Search is not available right now. You can still move and zoom the map by hand.')
    } finally {
      setSearching(false)
    }
  }

  function goTo(lat: number, lng: number) {
    mapRef.current?.setView([lat, lng], 19)
    setResults([])
  }

  function locate() {
    if (!navigator.geolocation) {
      setMessage('Your device does not share its location here. Use the search box.')
      return
    }
    setMessage('Finding your location…')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setMessage('')
        goTo(pos.coords.latitude, pos.coords.longitude)
      },
      () => setMessage('Could not get your location. Use the search box.'),
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }

  return (
    <div className="sp-map-wrap">
      {!photo && (
        <div className="sp-overlay sp-search">
          <form onSubmit={search} role="search">
            <label className="visually-hidden" htmlFor="sp-q">Search an address, village or city</label>
            <input id="sp-q" type="search" placeholder="Search address, village or city" value={query} onChange={(e) => setQuery(e.target.value)} autoComplete="off" />
            <button type="submit" className="sp-btn sp-btn-primary" disabled={searching}>{searching ? '…' : 'Search'}</button>
            <button type="button" className="sp-btn sp-icon-btn" onClick={locate} aria-label="Use my location" title="Use my location">
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="12" cy="12" r="3.2" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /><circle cx="12" cy="12" r="7.5" fill="none" stroke="currentColor" strokeWidth="2" /></svg>
            </button>
          </form>
          {message && <p className="sp-note" role="status">{message}</p>}
          {results.length > 0 && (
            <ul className="sp-results" aria-label="Search results">
              {results.map((r) => (
                <li key={`${r.lat},${r.lng}`}><button type="button" onClick={() => goTo(r.lat, r.lng)}>{r.name}</button></li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div ref={el} className="sp-map" role="application" aria-label="Map. Use the tools above to draw the roof outline, mark obstacles and edit panels." />

      {!photo && (
        <div className="sp-overlay sp-layers" role="group" aria-label="Map type">
          <button type="button" aria-pressed={basemap === 'satellite'} onClick={() => setBasemap('satellite')}>Satellite</button>
          <button type="button" aria-pressed={basemap === 'street'} onClick={() => setBasemap('street')}>Street</button>
        </div>
      )}
      {notice && <p className="sp-overlay sp-warning" role="alert">{notice}</p>}
    </div>
  )
}

function inQuad(p: Pt, q: Placed): boolean {
  let inside = false
  const c = q.corners
  for (let i = 0, j = c.length - 1; i < c.length; j = i++) {
    const a = c[i]
    const b = c[j]
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside
  }
  return inside
}
