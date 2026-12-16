import L from 'leaflet'
import { useEffect, useRef, useState, type FormEvent } from 'react'

import 'leaflet/dist/leaflet.css'
import './MapPicker.css'

import { polygonArea } from './layout'
import { TILE_CREDIT, TILE_URL, toLocalMetres, type LatLng } from './mapArea'

type Props = {
  busy: boolean
  onDone: (points: LatLng[]) => void
  onBack: () => void
}

type Place = { name: string; lat: number; lng: number }

const MAX_POINTS = 24
const STREET_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
const STREET_CREDIT = '© OpenStreetMap contributors'
type Basemap = 'satellite' | 'street'

function areaM2(points: LatLng[]): number {
  if (points.length < 3) return 0
  const o = points[0]
  const px = points.map((p) => toLocalMetres(p, o))
  return polygonArea(px)
}

export default function MapPicker({ busy, onDone, onBack }: Props) {
  const el = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<L.Map | null>(null)
  const layerRef = useRef<L.LayerGroup | null>(null)
  const baseRef = useRef<Record<Basemap, L.TileLayer> | null>(null)
  const [basemap, setBasemap] = useState<Basemap>('satellite')
  const [tileNotice, setTileNotice] = useState('')
  const [points, setPoints] = useState<LatLng[]>([])
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Place[]>([])
  const [message, setMessage] = useState('')
  const [searching, setSearching] = useState(false)

  // create the map once
  useEffect(() => {
    if (!el.current) return
    const map = L.map(el.current, { zoomControl: true, worldCopyJump: true }).setView([22.5, 79], 5)
    const satellite = L.tileLayer(TILE_URL, { maxZoom: 20, maxNativeZoom: 19, attribution: TILE_CREDIT })
    const street = L.tileLayer(STREET_URL, { maxZoom: 20, maxNativeZoom: 19, attribution: STREET_CREDIT })
    satellite.addTo(map)
    baseRef.current = { satellite, street }

    // If satellite tiles never load (blocked network, provider down), say so and fall back to the street map.
    let loaded = 0
    let failed = 0
    satellite.on('tileload', () => {
      loaded += 1
    })
    satellite.on('tileerror', () => {
      failed += 1
      if (loaded === 0 && failed >= 4) {
        setBasemap('street')
        setTileNotice('Satellite images could not load here (your network or browser may be blocking them). Showing the street map instead. You can still mark your area.')
      }
    })
    street.on('tileerror', () => {
      if (!street.options.className) {
        street.options.className = 'failed'
        setTileNotice('No map images could load. Check your internet connection or try another browser.')
      }
    })
    const layer = L.layerGroup().addTo(map)
    mapRef.current = map
    layerRef.current = layer
    map.on('click', (e: L.LeafletMouseEvent) => {
      setPoints((prev) => (prev.length >= MAX_POINTS ? prev : [...prev, { lat: e.latlng.lat, lng: e.latlng.lng }]))
    })
    const t = window.setTimeout(() => map.invalidateSize(), 0)
    return () => {
      window.clearTimeout(t)
      map.remove()
      mapRef.current = null
      layerRef.current = null
      baseRef.current = null
    }
  }, [])

  // switch between satellite and street layers
  useEffect(() => {
    const map = mapRef.current
    const bases = baseRef.current
    if (!map || !bases) return
    const [on, off] = basemap === 'satellite' ? [bases.satellite, bases.street] : [bases.street, bases.satellite]
    if (map.hasLayer(off)) map.removeLayer(off)
    if (!map.hasLayer(on)) on.addTo(map).bringToBack()
  }, [basemap])

  // draw corners and outline whenever they change
  useEffect(() => {
    const layer = layerRef.current
    if (!layer) return
    layer.clearLayers()
    if (points.length >= 2) {
      L.polygon(
        points.map((p) => [p.lat, p.lng] as [number, number]),
        { color: '#16a36a', weight: 3, fillColor: '#16a36a', fillOpacity: 0.22, interactive: false },
      ).addTo(layer)
    }
    points.forEach((p, i) => {
      const icon = L.divIcon({ className: 'mp-dot', html: `<span>${i + 1}</span>`, iconSize: [26, 26], iconAnchor: [13, 13] })
      const marker = L.marker([p.lat, p.lng], { icon, draggable: true, keyboard: false }).addTo(layer)
      marker.on('dragend', () => {
        const ll = marker.getLatLng()
        setPoints((prev) => prev.map((q, j) => (j === i ? { lat: ll.lat, lng: ll.lng } : q)))
      })
    })
  }, [points])

  async function search(e: FormEvent) {
    e.preventDefault()
    const q = query.trim()
    if (q.length < 3) {
      setMessage('Type at least 3 letters of your address, village or city.')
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
      if (places.length === 0) setMessage('No place found. Try a nearby town or landmark, then zoom in on the map.')
      setResults(places)
    } catch {
      setMessage('Search is not available right now. You can still pan and zoom the map by hand.')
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
      setMessage('Your device does not share its location here. Use the search box instead.')
      return
    }
    setMessage('Finding your location…')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setMessage('')
        goTo(pos.coords.latitude, pos.coords.longitude)
      },
      () => setMessage('Could not get your location. Use the search box instead.'),
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }

  const area = areaM2(points)

  return (
    <div className="map-picker">
      <form className="mp-search" onSubmit={search} role="search">
        <label className="visually-hidden" htmlFor="mp-q">Search an address, village or city</label>
        <input
          id="mp-q"
          type="search"
          placeholder="Search address, village or city"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoComplete="off"
        />
        <button className="btn btn-primary" type="submit" disabled={searching}>{searching ? 'Searching…' : 'Search'}</button>
        <button className="btn btn-outline" type="button" onClick={locate}>Use my location</button>
      </form>

      {message && <p className="mp-message" role="status">{message}</p>}
      {tileNotice && <p className="mp-message mp-warning" role="alert">{tileNotice}</p>}
      {results.length > 0 && (
        <ul className="mp-results" aria-label="Search results">
          {results.map((r) => (
            <li key={`${r.lat},${r.lng}`}>
              <button type="button" onClick={() => goTo(r.lat, r.lng)}>{r.name}</button>
            </li>
          ))}
        </ul>
      )}

      <div className="mp-layers" role="group" aria-label="Map type">
        <button type="button" aria-pressed={basemap === 'satellite'} onClick={() => setBasemap('satellite')}>Satellite</button>
        <button type="button" aria-pressed={basemap === 'street'} onClick={() => setBasemap('street')}>Street map</button>
      </div>

      <div ref={el} className="mp-map" role="application" aria-label="Satellite map. Tap to mark the corners of your roof or field." />

      <p className="mp-help">
        Zoom in on your roof or field, then <strong>tap each corner</strong>. Drag a numbered dot to adjust it.
        {points.length >= 3 && <> Area marked: <strong>about {Math.round(area).toLocaleString('en-IN')} m²</strong>.</>}
      </p>

      <div className="mp-actions">
        <button className="btn btn-outline" type="button" onClick={onBack}>Back</button>
        <button className="btn btn-outline" type="button" disabled={!points.length} onClick={() => setPoints(points.slice(0, -1))}>Undo</button>
        <button className="btn btn-outline" type="button" disabled={!points.length} onClick={() => setPoints([])}>Clear</button>
        <button className="btn btn-primary" type="button" disabled={points.length < 3 || busy} onClick={() => onDone(points)}>
          {busy ? 'Preparing…' : 'Use this area'}
        </button>
      </div>
    </div>
  )
}
