// Maths for the Design Studio 3D view. No DOM, no React, so it can be tested alone.
// Units: x and y are image pixels (same as layout.ts); z (height) is also in pixels
// (metres multiplied by pixels-per-metre).

import type { Facing, LayoutResult, Mounting, Pt } from './layout'

export type P3 = { x: number; y: number; z: number }
export type Panel3D = { top: P3[] }
export type Scene = { ground: Pt[]; panels: Panel3D[]; center: Pt; thickness: number; legs: boolean }
export type Sun = { elev: number; dir: Pt }

// Clearance under the lowest edge of a panel, in metres.
const CLEARANCE_M: Record<Mounting, number> = { flush: 0.12, tilted: 0.3, ground: 0.6 }

/** Panels in layout.ts list their two "back" (high) corners first, then the two "front" (low) ones. */
export function buildScene(args: {
  result: LayoutResult
  polygon: Pt[]
  ppm: number
  mounting: Mounting
  tiltDeg: number
  slopeLenM: number
}): Scene {
  const { result, polygon, ppm, mounting, tiltDeg, slopeLenM } = args
  const clear = CLEARANCE_M[mounting] * ppm
  const rise = mounting === 'flush' ? 0 : slopeLenM * Math.sin((tiltDeg * Math.PI) / 180) * ppm
  const xs = polygon.map((p) => p.x)
  const ys = polygon.map((p) => p.y)
  return {
    ground: polygon,
    center: { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 },
    thickness: 0.35 * ppm,
    legs: mounting !== 'flush',
    panels: result.panels.map((p) => ({
      top: p.corners.map((c, i) => ({ x: c.x, y: c.y, z: i < 2 ? clear + rise : clear })),
    })),
  }
}

/** Turns a 3D point into screen coordinates: spin around the building, then tilt the camera down. */
export function project(p: P3, center: Pt, angleDeg: number, camElevDeg = 38) {
  const a = (angleDeg * Math.PI) / 180
  const e = (camElevDeg * Math.PI) / 180
  const dx = p.x - center.x
  const dy = p.y - center.y
  const X = dx * Math.cos(a) - dy * Math.sin(a)
  const Y = dx * Math.sin(a) + dy * Math.cos(a)
  return { u: X, v: Y * Math.sin(e) - p.z * Math.cos(e), depth: Y }
}

/** Where south points in the photo (image direction). */
export function southVector(facing: Facing): Pt {
  switch (facing) {
    case 'south-up':
      return { x: 0, y: -1 }
    case 'south-left':
      return { x: -1, y: 0 }
    case 'south-right':
      return { x: 1, y: 0 }
    default:
      return { x: 0, y: 1 } // most satellite maps have north at the top
  }
}

/** Sun on the equinox (a fair yearly average). Returns null when the sun is too low or down. */
export function sunPosition(hour: number, latDeg: number, south: Pt): Sun | null {
  const H = ((hour - 12) * 15 * Math.PI) / 180
  const phi = (latDeg * Math.PI) / 180
  const sinE = Math.cos(phi) * Math.cos(H)
  if (!(sinE > 0.1)) return null // also rejects NaN
  const az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(phi)) // from south, towards west
  const west = { x: -south.y, y: south.x }
  return {
    elev: Math.asin(sinE),
    dir: { x: Math.cos(az) * south.x + Math.sin(az) * west.x, y: Math.cos(az) * south.y + Math.sin(az) * west.y },
  }
}

/** Where a point's shadow lands on the roof or ground. */
export function shadowPoint(p: P3, sun: Sun): Pt {
  const k = p.z / Math.tan(sun.elev)
  return { x: p.x - k * sun.dir.x, y: p.y - k * sun.dir.y }
}
