// Roof shape for the 3D view and for panel placement. Pure maths, units are metres.
// A flat roof is a terrace. A gable roof has one ridge and two planes that slope down to the eaves.
// The ridge runs along the longest edge of the outline.

import type { Pt } from './geo'

export type FlatRoof = { kind: 'flat'; baseY: number }
export type GableRoof = {
  kind: 'gable'
  /** Height of the walls, so the eaves, above the ground. */
  baseY: number
  /** How much higher the ridge is than the eaves. */
  rise: number
  slopeDeg: number
  /** Unit vector along the ridge. */
  dir: Pt
  /** Unit vector across the ridge. */
  nrm: Pt
  /** Position of the ridge across the roof, in `nrm` units. */
  pm: number
  /** Half the width of the roof across the ridge. */
  half: number
  southOnly: boolean
}
export type Roof = FlatRoof | GableRoof

export const MIN_SLOPE_DEG = 10
export const MAX_SLOPE_DEG = 40
/** Panels stay this far from the ridge line. */
export const RIDGE_CLEAR_M = 0.25
/** A slope counts as facing away from the sun when its downhill side points this far north. */
const NORTH_LIMIT = -0.35

export type RoofOptions = { shape: 'flat' | 'gable'; wallM: number; slopeDeg: number; southOnly: boolean }

export function makeRoof(outline: Pt[], o: RoofOptions): Roof {
  const baseY = Math.max(o.wallM, 0)
  if (o.shape !== 'gable' || outline.length < 3) return { kind: 'flat', baseY }

  let best = 0
  let dir: Pt = { x: 1, y: 0 }
  for (let i = 0; i < outline.length; i++) {
    const a = outline[i]
    const b = outline[(i + 1) % outline.length]
    const len = Math.hypot(b.x - a.x, b.y - a.y)
    if (len > best) {
      best = len
      dir = { x: (b.x - a.x) / len, y: (b.y - a.y) / len }
    }
  }
  if (best < 0.5) return { kind: 'flat', baseY }
  if (dir.x < 0 || (dir.x === 0 && dir.y < 0)) dir = { x: -dir.x, y: -dir.y }
  const nrm: Pt = { x: -dir.y, y: dir.x }

  let lo = Infinity
  let hi = -Infinity
  for (const p of outline) {
    const d = p.x * nrm.x + p.y * nrm.y
    lo = Math.min(lo, d)
    hi = Math.max(hi, d)
  }
  const half = (hi - lo) / 2
  if (half < 0.5) return { kind: 'flat', baseY }

  const slopeDeg = Math.min(MAX_SLOPE_DEG, Math.max(MIN_SLOPE_DEG, o.slopeDeg))
  return { kind: 'gable', baseY, rise: Math.tan((slopeDeg * Math.PI) / 180) * half, slopeDeg, dir, nrm, pm: (lo + hi) / 2, half, southOnly: o.southOnly }
}

/** Signed distance of a point from the ridge line, measured across the roof. */
export function acrossRidge(roof: GableRoof, p: Pt) {
  return p.x * roof.nrm.x + p.y * roof.nrm.y - roof.pm
}

/** Height of the roof surface above the ground at a point. */
export function heightAt(roof: Roof, p: Pt): number {
  if (roof.kind === 'flat') return roof.baseY
  return roof.baseY + roof.rise * Math.max(0, 1 - Math.abs(acrossRidge(roof, p)) / roof.half)
}

/** Can a panel with these plan corners sit on this roof? It must stay on one slope, off the ridge. */
export function roofAllows(roof: Roof, corners: Pt[]): boolean {
  if (roof.kind === 'flat') return true
  const d = corners.map((c) => acrossRidge(roof, c))
  const side = Math.sign(d[0])
  if (side === 0 || !d.every((v) => Math.sign(v) === side && Math.abs(v) >= RIDGE_CLEAR_M)) return false
  if (!roof.southOnly) return true
  return side * roof.nrm.y >= NORTH_LIMIT
}

/**
 * A panel lies along the slope, so seen from above it is shorter across the ridge by cos(slope).
 * Pull its corners in by that much so it keeps its true size once it is lifted onto the roof.
 */
export function squashToSlope(roof: Roof, corners: Pt[]): Pt[] {
  if (roof.kind === 'flat') return corners
  const k = Math.cos((roof.slopeDeg * Math.PI) / 180)
  const cx = corners.reduce((s, c) => s + c.x, 0) / corners.length
  const cy = corners.reduce((s, c) => s + c.y, 0) / corners.length
  return corners.map((c) => {
    const dx = c.x - cx
    const dy = c.y - cy
    const across = dx * roof.nrm.x + dy * roof.nrm.y
    const shrink = across * (k - 1)
    return { x: c.x + roof.nrm.x * shrink, y: c.y + roof.nrm.y * shrink }
  })
}
