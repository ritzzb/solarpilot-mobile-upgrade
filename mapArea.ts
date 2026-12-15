// Maths for the map start of the Design Studio. No React and no Leaflet, so it stays small.
//
// The user marks corners on a satellite map (latitude and longitude). We turn them into the
// same "image pixels + pixels per metre" world the Studio already uses, and draw the satellite
// tiles behind the area so the layout step still shows the real roof or field.

import type { Pt } from './layout'

export type LatLng = { lat: number; lng: number }

// Web Mercator sphere radius. Using the same radius as the tiles keeps polygon and imagery aligned.
const R = 6378137
const TILE = 256
const MAX_TILES = 64
const MIN_EXTENT_M = 2
const MAX_EXTENT_M = 2000

export const TILE_URL: string =
  (import.meta.env.VITE_MAP_TILE_URL as string | undefined) ||
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'

export const TILE_CREDIT =
  (import.meta.env.VITE_MAP_CREDIT as string | undefined) ||
  'Imagery © Esri, Maxar, Earthstar Geographics and the GIS User Community'

const rad = (d: number) => (d * Math.PI) / 180

/** East (x) and south (y) distance in metres from `origin` to `p`. */
export function toLocalMetres(p: LatLng, origin: LatLng): Pt {
  return { x: R * Math.cos(rad(origin.lat)) * rad(p.lng - origin.lng), y: -R * rad(p.lat - origin.lat) }
}

export type AreaFrame = {
  origin: LatLng
  /** Pixels per metre of the Studio canvas. */
  ppm: number
  width: number
  height: number
  /** Polygon in Studio canvas pixels. */
  polygon: Pt[]
  /** Offset (metres) of the middle of the bounding box from `origin`. */
  midX: number
  midY: number
}

/** Metres between points, for showing the size to the user. */
export function areaFrameMetres(points: LatLng[]): { widthM: number; heightM: number } {
  const origin = centre(points)
  const m = points.map((p) => toLocalMetres(p, origin))
  const xs = m.map((p) => p.x)
  const ys = m.map((p) => p.y)
  return { widthM: Math.max(...xs) - Math.min(...xs), heightM: Math.max(...ys) - Math.min(...ys) }
}

function centre(points: LatLng[]): LatLng {
  const lats = points.map((p) => p.lat)
  const lngs = points.map((p) => p.lng)
  return { lat: (Math.min(...lats) + Math.max(...lats)) / 2, lng: (Math.min(...lngs) + Math.max(...lngs)) / 2 }
}

/** Builds the canvas-sized frame the Studio layout step works in. Throws a readable message on bad input. */
export function buildFrame(points: LatLng[]): AreaFrame {
  if (points.length < 3) throw new Error('Mark at least 3 corners on the map.')
  if (!points.every((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng) && Math.abs(p.lat) <= 85)) {
    throw new Error('That location is not valid. Please mark the area again.')
  }
  const origin = centre(points)
  const m = points.map((p) => toLocalMetres(p, origin))
  const minX = Math.min(...m.map((p) => p.x))
  const maxX = Math.max(...m.map((p) => p.x))
  const minY = Math.min(...m.map((p) => p.y))
  const maxY = Math.max(...m.map((p) => p.y))
  const widthM = maxX - minX
  const heightM = maxY - minY
  if (Math.max(widthM, heightM) < MIN_EXTENT_M) throw new Error('That area is too small. Zoom in and mark the full roof or field.')
  if (Math.max(widthM, heightM) > MAX_EXTENT_M) throw new Error('That area is too large (over 2 km). Please mark a smaller area.')

  const ppm = 1080 / Math.max(widthM, heightM) // same sizing as the "type your measurements" start
  const margin = 60
  const width = Math.round(widthM * ppm + margin * 2)
  const height = Math.round(heightM * ppm + margin * 2)
  const midX = (minX + maxX) / 2
  const midY = (minY + maxY) / 2
  return {
    origin,
    ppm,
    width,
    height,
    midX,
    midY,
    polygon: m.map((p) => ({ x: (p.x - midX) * ppm + width / 2, y: (p.y - midY) * ppm + height / 2 })),
  }
}

// ---------- satellite background ----------

function loadTile(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous' // keeps the canvas clean so previews and print still work
    const timer = window.setTimeout(() => resolve(null), 10000)
    img.onload = () => {
      window.clearTimeout(timer)
      resolve(img)
    }
    img.onerror = () => {
      window.clearTimeout(timer)
      resolve(null)
    }
    img.src = url
  })
}

/**
 * Draws the satellite tiles for the area onto a canvas that matches the frame.
 * Returns null when no tile could be loaded (offline, blocked, no CORS): the Studio then
 * shows its plain grid and the layout still works.
 */
export async function renderSatellite(frame: AreaFrame, template: string = TILE_URL): Promise<HTMLCanvasElement | null> {
  const { origin, ppm, width, height, midX, midY } = frame
  const cosLat = Math.cos(rad(origin.lat))
  const metresPerPixelAtZ0 = (2 * Math.PI * R) / TILE

  let z = Math.round(Math.log2(metresPerPixelAtZ0 * cosLat * ppm))
  z = Math.min(19, Math.max(14, z))

  const geometry = (zoom: number) => {
    const n = 2 ** zoom
    const mpp = (metresPerPixelAtZ0 * cosLat) / n // ground metres per tile pixel
    const xc = ((origin.lng + 180) / 360) * TILE * n
    const sinLat = Math.sin(rad(origin.lat))
    const yc = (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * TILE * n
    // world pixel at the canvas edges
    const left = xc + (midX - width / 2 / ppm) / mpp
    const right = xc + (midX + width / 2 / ppm) / mpp
    const top = yc + (midY - height / 2 / ppm) / mpp
    const bottom = yc + (midY + height / 2 / ppm) / mpp
    return { n, mpp, xc, yc, tx0: Math.floor(left / TILE), tx1: Math.floor(right / TILE), ty0: Math.floor(top / TILE), ty1: Math.floor(bottom / TILE) }
  }

  let g = geometry(z)
  while ((g.tx1 - g.tx0 + 1) * (g.ty1 - g.ty0 + 1) > MAX_TILES && z > 12) {
    z -= 1
    g = geometry(z)
  }
  if ((g.tx1 - g.tx0 + 1) * (g.ty1 - g.ty0 + 1) > MAX_TILES) return null

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  const jobs: Promise<boolean>[] = []
  for (let tx = g.tx0; tx <= g.tx1; tx++) {
    for (let ty = g.ty0; ty <= g.ty1; ty++) {
      if (ty < 0 || ty >= g.n) continue
      const wrappedX = ((tx % g.n) + g.n) % g.n
      const url = template.replace('{z}', String(z)).replace('{x}', String(wrappedX)).replace('{y}', String(ty))
      const dx = (((tx * TILE - g.xc) * g.mpp - midX) * ppm) + width / 2
      const dy = (((ty * TILE - g.yc) * g.mpp - midY) * ppm) + height / 2
      const size = TILE * g.mpp * ppm
      jobs.push(
        loadTile(url).then((img) => {
          if (!img) return false
          ctx.drawImage(img, dx, dy, size + 0.5, size + 0.5) // +0.5 hides hairline gaps between tiles
          return true
        }),
      )
    }
  }
  const drawn = (await Promise.all(jobs)).filter(Boolean).length
  return drawn > 0 ? canvas : null
}
