// Solar panel layout engine for the Design Studio.
// Pure functions only (no React, no DOM) so the maths can be tested on its own.
//
// Coordinates: image pixels, x to the right, y downwards.
// "Local frame": the area is rotated so the panel rows run along local x and the
// panels face local +y (this is the "south" side for tilted arrays).

export type Pt = { x: number; y: number }
export type Mounting = 'flush' | 'tilted' | 'ground'
export type Facing = 'auto' | 'south-down' | 'south-up' | 'south-left' | 'south-right'
export type Orientation = 'auto' | 'portrait' | 'landscape'

export type PanelSpec = { label: string; watts: number; w: number; l: number }

// Typical module sizes in metres (w = short side, l = long side).
export const PANEL_PRESETS: PanelSpec[] = [
  { label: '550 W · 2.28 × 1.13 m (popular)', watts: 550, w: 1.134, l: 2.279 },
  { label: '600 W · 2.38 × 1.13 m (large)', watts: 600, w: 1.134, l: 2.384 },
  { label: '440 W · 1.76 × 1.13 m (home)', watts: 440, w: 1.134, l: 1.762 },
  { label: '335 W · 1.96 × 0.99 m (older)', watts: 335, w: 0.992, l: 1.956 },
]

export type LayoutParams = {
  polygon: Pt[]
  pxPerMeter: number
  panel: { w: number; l: number; watts: number }
  mounting: Mounting
  tiltDeg: number
  setbackM: number
  gapM: number
  sunElevDeg: number
  orientation: Orientation
  facing: Facing
  laneEvery: number
  laneWidthM: number
}

export type PlacedPanel = { corners: [Pt, Pt, Pt, Pt]; row: number }
export type RowGroup = { row: number; count: number; lengthM: number }

export type LayoutResult = {
  panels: PlacedPanel[]
  groups: RowGroup[]
  rows: number
  count: number
  kWp: number
  orientation: 'portrait' | 'landscape'
  angleDeg: number
  rowPitchM: number
  areaM2: number
  panelAreaM2: number
  coveragePct: number
  capped: boolean
}

export const MAX_PANELS = 6000

// ---------- geometry helpers ----------

export function polygonArea(poly: Pt[]): number {
  let sum = 0
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]
    const b = poly[(i + 1) % poly.length]
    sum += a.x * b.y - b.x * a.y
  }
  return Math.abs(sum) / 2
}

export function dist(a: Pt, b: Pt) {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

function pointInPoly(p: Pt, poly: Pt[]): boolean {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]
    const b = poly[j]
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) {
      inside = !inside
    }
  }
  return inside
}

function cross(o: Pt, a: Pt, b: Pt) {
  return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x)
}

function segmentsCross(a: Pt, b: Pt, c: Pt, d: Pt): boolean {
  const d1 = cross(c, d, a)
  const d2 = cross(c, d, b)
  const d3 = cross(a, b, c)
  const d4 = cross(a, b, d)
  return d1 * d2 < 0 && d3 * d4 < 0
}

/** True when the whole axis-aligned rectangle lies inside the polygon. */
function rectInside(poly: Pt[], x0: number, y0: number, x1: number, y1: number): boolean {
  const c: Pt[] = [
    { x: x0, y: y0 },
    { x: x1, y: y0 },
    { x: x1, y: y1 },
    { x: x0, y: y1 },
  ]
  for (const p of c) if (!pointInPoly(p, poly)) return false
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]
    const b = poly[(i + 1) % poly.length]
    for (let k = 0; k < 4; k++) {
      if (segmentsCross(a, b, c[k], c[(k + 1) % 4])) return false
    }
    // a corner of the area poking into the rectangle (concave shapes)
    if (a.x > x0 && a.x < x1 && a.y > y0 && a.y < y1) return false
  }
  return true
}

function toLocal(p: Pt, theta: number): Pt {
  const c = Math.cos(theta)
  const s = Math.sin(theta)
  return { x: p.x * c + p.y * s, y: -p.x * s + p.y * c }
}

function toImage(p: Pt, theta: number): Pt {
  const c = Math.cos(theta)
  const s = Math.sin(theta)
  return { x: p.x * c - p.y * s, y: p.x * s + p.y * c }
}

function facingAngle(f: Facing): number | null {
  switch (f) {
    case 'south-down':
      return 0
    case 'south-right':
      return -Math.PI / 2
    case 'south-up':
      return Math.PI
    case 'south-left':
      return Math.PI / 2
    default:
      return null
  }
}

function candidateAngles(poly: Pt[], params: LayoutParams): number[] {
  if (params.mounting !== 'flush') {
    const fixed = facingAngle(params.facing)
    if (fixed !== null) return [fixed]
  }
  const out: number[] = [0]
  const seen = new Set<number>([0])
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]
    const b = poly[(i + 1) % poly.length]
    if (dist(a, b) < 1) continue
    const ang = Math.atan2(b.y - a.y, b.x - a.x)
    for (const extra of [0, Math.PI / 2]) {
      let v = ang + extra
      v = ((v % Math.PI) + Math.PI) % Math.PI
      const key = Math.round((v * 180) / Math.PI / 0.5)
      if (!seen.has(key)) {
        seen.add(key)
        out.push(v)
      }
    }
  }
  return out.slice(0, 16)
}

// ---------- packing ----------

type Attempt = {
  panels: PlacedPanel[]
  groups: RowGroup[]
  rows: number
  theta: number
  orientation: 'portrait' | 'landscape'
  pitchM: number
  capped: boolean
}

function pack(
  poly: Pt[],
  params: LayoutParams,
  theta: number,
  orientation: 'portrait' | 'landscape',
  offsetFraction: number,
): Attempt {
  const { pxPerMeter: ppm, panel, mounting } = params
  const slopeLen = orientation === 'portrait' ? panel.l : panel.w
  const along = orientation === 'portrait' ? panel.w : panel.l
  const tilt = (Math.max(0, params.tiltDeg) * Math.PI) / 180

  const depthM = mounting === 'flush' ? slopeLen : slopeLen * Math.cos(tilt)
  let pitchM: number
  if (mounting === 'flush') {
    pitchM = depthM + params.gapM
  } else {
    const heightM = slopeLen * Math.sin(tilt)
    const shadowM = heightM / Math.tan((Math.max(5, params.sunElevDeg) * Math.PI) / 180)
    pitchM = depthM + Math.max(shadowM, 0.3)
  }

  const aPx = along * ppm
  const dPx = depthM * ppm
  const gapPx = params.gapM * ppm
  const pitchPx = pitchM * ppm
  const sbPx = Math.max(params.setbackM * ppm, 0.5)
  const lanePx = params.laneWidthM * ppm

  const local = poly.map((p) => toLocal(p, theta))
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const p of local) {
    minX = Math.min(minX, p.x)
    maxX = Math.max(maxX, p.x)
    minY = Math.min(minY, p.y)
    maxY = Math.max(maxY, p.y)
  }

  const step = Math.max(aPx / 6, 1)
  const panels: PlacedPanel[] = []
  const groups: RowGroup[] = []
  let rowsWithPanels = 0
  let capped = false

  let y = minY + offsetFraction * pitchPx
  let rowIndex = 0
  while (y + dPx <= maxY && !capped) {
    let x = minX
    let placedInRow = 0
    let current: RowGroup | null = null
    let lastEnd = -Infinity
    while (x + aPx <= maxX) {
      if (rectInside(local, x - sbPx, y - sbPx, x + aPx + sbPx, y + dPx + sbPx)) {
        if (panels.length >= MAX_PANELS) {
          capped = true
          break
        }
        const corners: [Pt, Pt, Pt, Pt] = [
          toImage({ x, y }, theta),
          toImage({ x: x + aPx, y }, theta),
          toImage({ x: x + aPx, y: y + dPx }, theta),
          toImage({ x, y: y + dPx }, theta),
        ]
        panels.push({ corners, row: rowsWithPanels })
        placedInRow++
        if (current && Math.abs(x - lastEnd) < 1e-6) {
          current.count++
          current.lengthM += (aPx + gapPx) / ppm
        } else {
          current = { row: rowsWithPanels, count: 1, lengthM: along }
          groups.push(current)
        }
        lastEnd = x + aPx + gapPx
        x = lastEnd
      } else {
        x += step
      }
    }
    if (placedInRow > 0) rowsWithPanels++
    rowIndex++
    y += pitchPx
    if (params.laneEvery > 0 && rowIndex % params.laneEvery === 0) y += lanePx
  }

  // lengthM for a group counted one trailing gap too many: fix up
  for (const g of groups) g.lengthM = g.count * along + (g.count - 1) * params.gapM

  return { panels, groups, rows: rowsWithPanels, theta, orientation, pitchM, capped }
}

export function computeLayout(params: LayoutParams): LayoutResult {
  const poly = params.polygon
  const areaPx = polygonArea(poly)
  const areaM2 = areaPx / (params.pxPerMeter * params.pxPerMeter)

  let best: Attempt | null = null
  if (poly.length >= 3 && params.pxPerMeter > 0 && areaM2 > 0) {
    const orientations: ('portrait' | 'landscape')[] =
      params.orientation === 'auto' ? ['portrait', 'landscape'] : [params.orientation]
    for (const theta of candidateAngles(poly, params)) {
      for (const orientation of orientations) {
        for (const off of [0, 0.25, 0.5, 0.75]) {
          const a = pack(poly, params, theta, orientation, off)
          if (
            !best ||
            a.panels.length > best.panels.length ||
            (a.panels.length === best.panels.length && a.groups.length < best.groups.length)
          ) {
            best = a
          }
        }
      }
    }
  }

  const count = best?.panels.length ?? 0
  const panelAreaM2 = count * params.panel.w * params.panel.l
  return {
    panels: best?.panels ?? [],
    groups: best?.groups ?? [],
    rows: best?.rows ?? 0,
    count,
    kWp: (count * params.panel.watts) / 1000,
    orientation: best?.orientation ?? 'portrait',
    angleDeg: best ? (best.theta * 180) / Math.PI : 0,
    rowPitchM: best?.pitchM ?? 0,
    areaM2,
    panelAreaM2,
    coveragePct: areaM2 > 0 ? Math.min(100, (panelAreaM2 / areaM2) * 100) : 0,
    capped: best?.capped ?? false,
  }
}

// ---------- structure estimate (indicative) ----------

export type StructureEstimate = {
  kind: string
  railMetres: number
  clamps: number
  supports: number
  supportLabel: string
}

export function estimateStructure(result: LayoutResult, mounting: Mounting): StructureEstimate {
  let railMetres = 0
  let clamps = 0
  let supports = 0
  for (const g of result.groups) {
    railMetres += g.lengthM * 2
    clamps += 4 + Math.max(0, g.count - 1) * 2
    supports += mounting === 'flush' ? Math.ceil(g.lengthM / 1.8) * 2 : (Math.ceil(g.lengthM / 2.4) + 1) * 2
  }
  const kind =
    mounting === 'flush'
      ? 'Flush rails on the roof'
      : mounting === 'tilted'
        ? 'Tilted frames on a flat roof'
        : 'Ground-mount frames on concrete piles'
  return {
    kind,
    railMetres: Math.round(railMetres),
    clamps,
    supports,
    supportLabel: mounting === 'ground' ? 'Foundation piles' : mounting === 'tilted' ? 'Frame legs' : 'Roof hooks / feet',
  }
}

/** Indicative yearly generation for India (about 1,300 kWh per kWp). */
export function yearlyKwh(kWp: number) {
  return Math.round(kWp * 1300)
}
