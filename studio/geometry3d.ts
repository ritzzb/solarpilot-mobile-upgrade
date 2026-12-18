// Three.js geometry for the 3D view. Units are metres. World x = east, z = south, y = up.

import * as THREE from 'three'

import type { Pt } from './geo'
import type { Mounting } from '../layout'
import type { Plan } from './placement'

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
export function buildPanelGeometry(plan: Plan, baseY: number, tiltDeg: number): THREE.BufferGeometry {
  const { low, high } = panelHeights(plan.mounting, tiltDeg, plan.slopeLenM)
  const pos: number[] = []
  const quad = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3) => {
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, a.x, a.y, a.z, c.x, c.y, c.z, d.x, d.y, d.z)
  }
  for (const panel of plan.panels) {
    const top = panel.corners.map((c, i) => new THREE.Vector3(c.x, baseY + (i < 2 ? high : low), c.y))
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
