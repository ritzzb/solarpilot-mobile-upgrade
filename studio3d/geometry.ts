// Turns the Studio layout (image pixels) into Three.js geometry (metres, y up).
// Mapping: image x -> world x, image y -> world z, height -> world y.
// Everything is centred on the middle of the area so the camera can orbit around (0, 0, 0).

import * as THREE from 'three'

import type { Scene } from '../scene3d'

const PANEL_THICKNESS_M = 0.04
const POST_SIZE_M = 0.07

export type Metres = { x: number; z: number }

/** Outline of the area in metres, centred on (0, 0). */
export function outlineMetres(scene: Scene, ppm: number): Metres[] {
  return scene.ground.map((p) => ({ x: (p.x - scene.center.x) / ppm, z: (p.y - scene.center.y) / ppm }))
}

/** Radius (metres) of the smallest circle around the centre that holds the whole area. */
export function areaRadius(outline: Metres[]): number {
  return Math.max(3, ...outline.map((p) => Math.hypot(p.x, p.z)))
}

/** One merged mesh for every panel: a thin slab with flat faces. */
export function buildPanelGeometry(scene: Scene, ppm: number): THREE.BufferGeometry {
  const pos: number[] = []
  const quad = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3) => {
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, a.x, a.y, a.z, c.x, c.y, c.z, d.x, d.y, d.z)
  }

  for (const panel of scene.panels) {
    const top = panel.top.map(
      (p) => new THREE.Vector3((p.x - scene.center.x) / ppm, p.z / ppm, (p.y - scene.center.y) / ppm),
    )
    const bottom = top.map((v) => new THREE.Vector3(v.x, v.y - PANEL_THICKNESS_M, v.z))
    quad(top[0], top[1], top[2], top[3])
    quad(bottom[3], bottom[2], bottom[1], bottom[0])
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      quad(top[i], bottom[i], bottom[j], top[j])
    }
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geometry.computeVertexNormals()
  geometry.computeBoundingSphere()
  return geometry
}

/** Matrices for the support posts: one under the middle of the back edge and one under the front edge of each panel. */
export function buildPostMatrices(scene: Scene, ppm: number): THREE.Matrix4[] {
  const out: THREE.Matrix4[] = []
  const m = new THREE.Matrix4()
  const place = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) => {
    const x = ((a.x + b.x) / 2 - scene.center.x) / ppm
    const z = ((a.y + b.y) / 2 - scene.center.y) / ppm
    const h = (Math.min(a.z, b.z) + (Math.max(a.z, b.z) - Math.min(a.z, b.z)) / 2) / ppm - PANEL_THICKNESS_M
    if (h <= 0.02) return
    m.compose(new THREE.Vector3(x, h / 2, z), new THREE.Quaternion(), new THREE.Vector3(POST_SIZE_M, h, POST_SIZE_M))
    out.push(m.clone())
  }
  for (const panel of scene.panels) {
    place(panel.top[0], panel.top[1]) // back (high) edge
    place(panel.top[2], panel.top[3]) // front (low) edge
  }
  return out
}
