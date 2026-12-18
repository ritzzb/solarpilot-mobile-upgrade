// Satellite imagery for the Studio: tile addresses, credit text, and a function that paints the
// tiles for an area onto a canvas (used for the exported plan and the 3D ground).

export const TILE_URL: string =
  (import.meta.env.VITE_MAP_TILE_URL as string | undefined) ||
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'

export const TILE_CREDIT =
  (import.meta.env.VITE_MAP_CREDIT as string | undefined) ||
  'Imagery © Esri, Maxar, Earthstar Geographics and the GIS User Community'

export const STREET_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
export const STREET_CREDIT = '© OpenStreetMap contributors'

const R = 6378137
const TILE = 256
const MAX_TILES = 64
const rad = (d: number) => (d * Math.PI) / 180

/** The area to paint: centred on (midX, midY) metres from `origin`, `width` x `height` canvas pixels at `ppm` pixels per metre. */
export type SatFrame = {
  origin: { lat: number; lng: number }
  ppm: number
  width: number
  height: number
  midX: number
  midY: number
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
export async function renderSatellite(frame: SatFrame, template: string = TILE_URL): Promise<HTMLCanvasElement | null> {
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
