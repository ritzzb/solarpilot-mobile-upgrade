// Three.js geometry for the 3D view. Units are metres. World x = east, z = south, y = up.

import * as THREE from 'three'

import type { Pt } from './geo'
import type { Mounting } from '../layout'
import type { Plan } from './placement'
import { acrossRidge, heightAt, squashToSlope, type GableRoof, type Roof } from './roof'

export const PANEL_THICKNESS_M = 0.04
const POST_M = 0.07
const CLEARANCE_M: Record<Mounting, number> = { flush: 0.12, tilted: 0.3, ground: 0.6 }

/** How high the low edge of a panel sits above the roof or ground, and how much higher the back edge is. */
export function panelHeights(mounting: Mounting, tiltDeg: number, slopeLenM: number) {
  const clear = CLEARANCE_M[mounting]
  const rise = mounting === 'flush' ? 0 : slopeLenM * Math.sin((tiltDeg * Math.PI) / 180)
  return { low: clear, high: clear + rise }
}

/** One merged mesh for every panel: a thin slab. Corners 0 and 1 are the high edge. */
export function buildPanelGeometry(plan: Plan, baseY: number, tiltDeg: number, roof?: Roof): THREE.BufferGeometry {
  const onSlope = roof?.kind === 'gable'
  const { low, high } = panelHeights(onSlope ? 'flush' : plan.mounting, tiltDeg, plan.slopeLenM)
  const pos: number[] = []
  const quad = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3) => {
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, a.x, a.y, a.z, c.x, c.y, c.z, d.x, d.y, d.z)
  }
  for (const panel of plan.panels) {
    // On a sloped roof each corner follows the roof surface, so the panel lies flat on its slope.
    const corners = onSlope && roof ? squashToSlope(roof, panel.corners) : panel.corners
    const top = corners.map((c, i) =>
      new THREE.Vector3(c.x, onSlope && roof ? heightAt(roof, c) + low : baseY + (i < 2 ? high : low), c.y),
    )
    const bottom = top.map((v) => new THREE.Vector3(v.x, v.y - PANEL_THICKNESS_M, v.z))
    quad(top[0], top[1], top[2], top[3])
    quad(bottom[3], bottom[2], bottom[1], bottom[0])
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      quad(top[i], bottom[i], bottom[j], top[j])
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.computeVertexNormals()
  g.computeBoundingSphere()
  return g
}

/** Posts under the middle of the high and low edge of each panel. */
export function buildPostMatrices(plan: Plan, baseY: number, tiltDeg: number): THREE.Matrix4[] {
  if (plan.mounting === 'flush') return []
  const { low, high } = panelHeights(plan.mounting, tiltDeg, plan.slopeLenM)
  const out: THREE.Matrix4[] = []
  const place = (a: Pt, b: Pt, h: number) => {
    const height = h - PANEL_THICKNESS_M
    if (height < 0.05) return
    out.push(
      new THREE.Matrix4().compose(
        new THREE.Vector3((a.x + b.x) / 2, baseY + height / 2, (a.y + b.y) / 2),
        new THREE.Quaternion(),
        new THREE.Vector3(POST_M, height, POST_M),
      ),
    )
  }
  for (const p of plan.panels) {
    place(p.corners[0], p.corners[1], high)
    place(p.corners[2], p.corners[3], low)
  }
  return out
}

/** A prism standing on the outline: caps use material 0, sides material 1. */
export function buildPrism(outline: Pt[], height: number, baseY = 0): THREE.ExtrudeGeometry {
  // The shape lives in the XY plane and is turned flat, so shape y = -world z.
  const shape = new THREE.Shape(outline.map((p) => new THREE.Vector2(p.x, -p.y)))
  const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(height, 0.02), bevelEnabled: false })
  g.rotateX(-Math.PI / 2)
  g.translate(0, baseY, 0)
  return g
}

function triangulate(poly: Pt[], roof: GableRoof, out: number[]) {
  const pts = poly.map((p) => new THREE.Vector2(p.x, p.y))
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(pts, [])) {
    let tri = [poly[a], poly[b], poly[c]]
    // keep every triangle facing up so the lighting is right
    const cross = (tri[1].x - tri[0].x) * (tri[2].y - tri[0].y) - (tri[1].y - tri[0].y) * (tri[2].x - tri[0].x)
    if (cross > 0) tri = [tri[0], tri[2], tri[1]]
    for (const p of tri) out.push(p.x, heightAt(roof, p), p.y)
  }
}

/** Keep the part of a polygon on one side of the ridge. Sutherland-Hodgman against a single line. */
function clipToSide(poly: Pt[], roof: GableRoof, side: 1 | -1): Pt[] {
  const out: Pt[] = []
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]
    const b = poly[(i + 1) % poly.length]
    const da = side * acrossRidge(roof, a)
    const db = side * acrossRidge(roof, b)
    if (da >= 0) out.push(a)
    if ((da > 0 && db < 0) || (da < 0 && db > 0)) {
      const t = da / (da - db)
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
    }
  }
  return out
}

/** The two roof planes. The outline is cut along the ridge and each half is lifted by the height function. */
export function buildGableRoof(outline: Pt[], roof: GableRoof): THREE.BufferGeometry {
  const pos: number[] = []
  for (const side of [1, -1] as const) {
    const half = clipToSide(outline, roof, side)
    if (half.length >= 3) triangulate(half, roof, pos)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.computeVertexNormals()
  g.computeBoundingSphere()
  return g
}

/** Walls from the ground up to the roof edge. Each outline edge is split where it crosses the ridge. */
export function buildGableWalls(outline: Pt[], roof: GableRoof): THREE.BufferGeometry {
  const pos: number[] = []
  const wall = (u: Pt, v: Pt) => {
    const hu = heightAt(roof, u)
    const hv = heightAt(roof, v)
    pos.push(u.x, 0, u.y, v.x, 0, v.y, v.x, hv, v.y, u.x, 0, u.y, v.x, hv, v.y, u.x, hu, u.y)
  }
  for (let i = 0; i < outline.length; i++) {
    const a = outline[i]
    const b = outline[(i + 1) % outline.length]
    const da = acrossRidge(roof, a)
    const db = acrossRidge(roof, b)
    if (da * db < 0) {
      const t = da / (da - db)
      const m = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
      wall(a, m)
      wall(m, b)
    } else wall(a, b)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.computeVertexNormals()
  g.computeBoundingSphere()
  return g
}

/** Spots for a few trees around the site, the same every time for the same size. */
export function treeSpots(centre: Pt, radius: number, count = 14): { x: number; y: number; size: number }[] {
  let seed = 7
  const rnd = () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  const out: { x: number; y: number; size: number }[] = []
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + rnd() * 0.5
    const r = radius * (1.5 + rnd() * 1.4) + 6
    out.push({ x: centre.x + Math.cos(a) * r, y: centre.y + Math.sin(a) * r, size: 3.5 + rnd() * 3 })
  }
  return out
}
