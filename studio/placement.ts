// Turns the outline, obstacles, settings and hand edits into the final list of panels.
// The packing itself is layout.ts. This file adds obstacles and hand edits on top, in metres.

import {
  PANEL_PRESETS,
  computeLayout,
  estimateStructure,
  yearlyKwh,
  type LayoutParams,
  type LayoutResult,
  type Mounting,
  type StructureEstimate,
} from '../layout'
import { polygonsNear, polyArea, type Pt } from './geo'
import type { Edits, Settings } from './model'
import { makeRoof, roofAllows } from './roof'

/** layout.ts works in pixels. We hand it metres multiplied by this. */
const PX = 20
const SAME_SPOT_M = 0.45

export type Quad = [Pt, Pt, Pt, Pt]
/** Corners 0 and 1 are the high (back) edge, 2 and 3 the low (front) edge. */
export type Placed = { id: string; corners: Quad; centre: Pt; manual: boolean }

export type Plan = {
  panels: Placed[]
  /** Panels the user removed, kept so they can be put back with one tap. */
  removedPanels: Placed[]
  count: number
  kWp: number
  yearlyKwh: number
  areaM2: number
  coveragePct: number
  rows: number
  orientation: 'portrait' | 'landscape'
  angleDeg: number
  watts: number
  /** Length of the panel along the slope, metres. */
  slopeLenM: number
  /** Footprint of one panel seen from above, metres. */
  alongM: number
  depthM: number
  mounting: Mounting
  structure: StructureEstimate
  capped: boolean
}

export function panelSpec(s: Settings) {
  if (s.panelIdx >= 0 && PANEL_PRESETS[s.panelIdx]) {
    const p = PANEL_PRESETS[s.panelIdx]
    return { w: p.w, l: p.l, watts: p.watts }
  }
  return { w: s.customW, l: s.customL, watts: s.customWatts }
}

const centreOf = (c: Quad): Pt => ({
  x: (c[0].x + c[1].x + c[2].x + c[3].x) / 4,
  y: (c[0].y + c[1].y + c[2].y + c[3].y) / 4,
})

const near = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y) < SAME_SPOT_M

export const EMPTY_PLAN: Plan = {
  panels: [],
  removedPanels: [],
  count: 0,
  kWp: 0,
  yearlyKwh: 0,
  areaM2: 0,
  coveragePct: 0,
  rows: 0,
  orientation: 'portrait',
  angleDeg: 0,
  watts: 550,
  slopeLenM: 0,
  alongM: 0,
  depthM: 0,
  mounting: 'tilted',
  structure: { kind: '', railMetres: 0, clamps: 0, supports: 0, supportLabel: '' },
  capped: false,
}

/** Footprint of a panel seen from above. */
export function footprint(s: Settings, orientation: 'portrait' | 'landscape') {
  const p = panelSpec(s)
  const slopeLenM = orientation === 'portrait' ? p.l : p.w
  const alongM = orientation === 'portrait' ? p.w : p.l
  const tilt = (Math.max(0, s.tiltDeg) * Math.PI) / 180
  const depthM = s.mounting === 'flush' ? slopeLenM : slopeLenM * Math.cos(tilt)
  return { slopeLenM, alongM, depthM }
}

/** A panel of the right size and angle centred on `c`. Used for panels added by hand. */
export function panelAt(c: Pt, alongM: number, depthM: number, angleDeg: number): Quad {
  const t = (angleDeg * Math.PI) / 180
  const cos = Math.cos(t)
  const sin = Math.sin(t)
  const rot = (x: number, y: number): Pt => ({ x: c.x + x * cos - y * sin, y: c.y + x * sin + y * cos })
  const a = alongM / 2
  const d = depthM / 2
  return [rot(-a, -d), rot(a, -d), rot(a, d), rot(-a, d)]
}

/** The heavy part: pack panels into the outline and drop the ones that touch an obstacle. */
export type AutoLayout = {
  result: LayoutResult
  panels: Placed[]
  alongM: number
  depthM: number
  slopeLenM: number
}

export function packAuto(outline: Pt[], obstacles: Pt[][], s: Settings): AutoLayout | null {
  if (outline.length < 3) return null
  const params: LayoutParams = {
    polygon: outline.map((p) => ({ x: p.x * PX, y: p.y * PX })),
    pxPerMeter: PX,
    panel: panelSpec(s),
    mounting: s.mounting,
    tiltDeg: s.tiltDeg,
    setbackM: s.setbackM,
    gapM: s.gapM,
    sunElevDeg: 30,
    orientation: s.orientation,
    facing: s.facing,
    laneEvery: s.laneEvery,
    laneWidthM: s.laneWidthM,
  }
  const result = computeLayout(params)
  const fp = footprint(s, result.orientation)
  const roof = makeRoof(outline, { shape: s.roofShape, wallM: s.buildingHeightM, slopeDeg: s.slopeDeg, southOnly: s.southSlopesOnly })
  const panels: Placed[] = []
  result.panels.forEach((p, i) => {
    const corners = p.corners.map((c) => ({ x: c.x / PX, y: c.y / PX })) as Quad
    if (obstacles.some((o) => o.length >= 3 && polygonsNear(corners, o, s.obstacleMarginM))) return
    if (!roofAllows(roof, corners)) return
    panels.push({ id: `a${i}`, corners, centre: centreOf(corners), manual: false })
  })
  return { result, panels, ...fp }
}

/** The light part: apply hand edits and work out the totals. Cheap enough to run while dragging. */
export function applyEdits(auto: AutoLayout | null, outline: Pt[], s: Settings, edits: Edits): Plan {
  const panel = panelSpec(s)
  if (!auto) return { ...EMPTY_PLAN, watts: panel.watts, mounting: s.mounting }

  const kept: Placed[] = []
  const removedPanels: Placed[] = []
  for (const p of auto.panels) {
    if (edits.removed.some((r) => near(r, p.centre))) removedPanels.push(p)
    else kept.push(p)
  }
  const manual: Placed[] = edits.added.map((c, i) => ({
    id: `m${i}`,
    corners: panelAt(c, auto.alongM, auto.depthM, auto.result.angleDeg),
    centre: c,
    manual: true,
  }))

  const panels = [...kept, ...manual]
  const count = panels.length
  const kWp = (count * panel.watts) / 1000

  // The structure estimate comes from the engine's row groups. Scale it when panels were removed or added.
  const base = estimateStructure(auto.result, s.mounting)
  const ratio = auto.result.count > 0 ? count / auto.result.count : 0
  const structure: StructureEstimate = {
    ...base,
    railMetres: Math.round(base.railMetres * ratio),
    clamps: Math.round(base.clamps * ratio),
    supports: Math.round(base.supports * ratio),
  }

  const areaM2 = polyArea(outline)
  return {
    panels,
    removedPanels,
    count,
    kWp,
    yearlyKwh: yearlyKwh(kWp),
    areaM2,
    coveragePct: areaM2 > 0 ? Math.min(100, ((count * panel.w * panel.l) / areaM2) * 100) : 0,
    rows: auto.result.rows,
    orientation: auto.result.orientation,
    angleDeg: auto.result.angleDeg,
    watts: panel.watts,
    slopeLenM: auto.slopeLenM,
    alongM: auto.alongM,
    depthM: auto.depthM,
    mounting: s.mounting,
    structure,
    capped: auto.result.capped,
  }
}
