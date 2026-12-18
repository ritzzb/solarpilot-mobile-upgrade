// Coordinates for the Studio.
//
// Everything the user draws is stored in metres: x towards east, y towards south, measured from a
// fixed origin. A "frame" turns those metres into map coordinates and back.
//   geo   : real satellite map. The origin is the first corner the user taps.
//   photo : an uploaded picture shown on a flat map where 1 map unit is 1 metre.

export type Pt = { x: number; y: number }
export type LatLng = { lat: number; lng: number }

export type Frame =
  | { kind: 'geo'; origin: LatLng }
  | { kind: 'photo'; widthM: number; heightM: number }

// Same sphere radius as Web Mercator tiles, so drawings line up with the imagery.
export const EARTH_R = 6378137

const rad = (d: number) => (d * Math.PI) / 180
const deg = (r: number) => (r * 180) / Math.PI

export function toLatLng(frame: Frame, p: Pt): LatLng {
  if (frame.kind === 'photo') return { lat: -p.y, lng: p.x }
  const { origin } = frame
  return {
    lat: origin.lat - deg(p.y / EARTH_R),
    lng: origin.lng + deg(p.x / (EARTH_R * Math.cos(rad(origin.lat)))),
  }
}

export function toPt(frame: Frame, ll: LatLng): Pt {
  if (frame.kind === 'photo') return { x: ll.lng, y: -ll.lat }
  const { origin } = frame
  return {
    x: EARTH_R * Math.cos(rad(origin.lat)) * rad(ll.lng - origin.lng),
    y: -EARTH_R * rad(ll.lat - origin.lat),
  }
}

// ---------- small geometry helpers (metres) ----------

export function polyArea(poly: Pt[]): number {
  let sum = 0
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]
    const b = poly[(i + 1) % poly.length]
    sum += a.x * b.y - b.x * a.y
  }
  return Math.abs(sum) / 2
}

export function pointInPoly(p: Pt, poly: Pt[]): boolean {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]
    const b = poly[j]
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside
  }
  return inside
}

export function bbox(points: Pt[]) {
  const xs = points.map((p) => p.x)
  const ys = points.map((p) => p.y)
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) }
}

export function centroidOfBox(points: Pt[]): Pt {
  const b = bbox(points)
  return { x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2 }
}

function orient(o: Pt, a: Pt, b: Pt) {
  return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x)
}

function segmentsCross(a: Pt, b: Pt, c: Pt, d: Pt): boolean {
  const d1 = orient(c, d, a)
  const d2 = orient(c, d, b)
  const d3 = orient(a, b, c)
  const d4 = orient(a, b, d)
  return d1 * d2 < 0 && d3 * d4 < 0
}

function pointSegDist(p: Pt, a: Pt, b: Pt): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const len2 = dx * dx + dy * dy
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2))
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy))
}

/** True when two polygons overlap or come closer than `margin` metres. */
export function polygonsNear(a: Pt[], b: Pt[], margin: number): boolean {
  if (a.some((p) => pointInPoly(p, b)) || b.some((p) => pointInPoly(p, a))) return true
  for (let i = 0; i < a.length; i++) {
    const a1 = a[i]
    const a2 = a[(i + 1) % a.length]
    for (let j = 0; j < b.length; j++) {
      const b1 = b[j]
      const b2 = b[(j + 1) % b.length]
      if (segmentsCross(a1, a2, b1, b2)) return true
      if (margin > 0 && (pointSegDist(a1, b1, b2) < margin || pointSegDist(b1, a1, a2) < margin)) return true
    }
  }
  return false
}
