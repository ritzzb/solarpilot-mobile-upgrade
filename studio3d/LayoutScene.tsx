import { ContactShadows, OrbitControls, Sky } from '@react-three/drei'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'

import type { Scene, Sun } from '../scene3d'
import { areaRadius, buildPanelGeometry, buildPostMatrices, outlineMetres } from './geometry'

type Props = {
  scene: Scene
  ppm: number
  /** Where south points in the photo, as a rotation (radians) that puts south towards the camera. */
  yaw: number
  sun: Sun | null
}

const SLAB_DEPTH_M = 0.35

export default function LayoutScene({ scene, ppm, yaw, sun }: Props) {
  const outline = useMemo(() => outlineMetres(scene, ppm), [scene, ppm])
  const radius = useMemo(() => areaRadius(outline), [outline])

  const panelGeometry = useMemo(() => buildPanelGeometry(scene, ppm), [scene, ppm])
  const postMatrices = useMemo(() => (scene.legs ? buildPostMatrices(scene, ppm) : []), [scene, ppm])

  const slabGeometry = useMemo(() => {
    // Shape lives in the XY plane and is turned flat, so shape y = -world z.
    const shape = new THREE.Shape(outline.map((p) => new THREE.Vector2(p.x, -p.z)))
    const g = new THREE.ExtrudeGeometry(shape, { depth: SLAB_DEPTH_M, bevelEnabled: false })
    g.rotateX(-Math.PI / 2)
    g.translate(0, -SLAB_DEPTH_M, 0)
    return g
  }, [outline])

  // Free GPU memory when the layout changes or the page closes.
  useEffect(() => () => panelGeometry.dispose(), [panelGeometry])
  useEffect(() => () => slabGeometry.dispose(), [slabGeometry])

  const posts = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const mesh = posts.current
    if (!mesh) return
    postMatrices.forEach((m, i) => mesh.setMatrixAt(i, m))
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [postMatrices])

  // Sun direction: the Studio gives a horizontal direction (image axes) and an elevation.
  const sunVec = useMemo(() => {
    if (!sun) return null
    const c = Math.cos(sun.elev)
    return new THREE.Vector3(sun.dir.x * c, Math.sin(sun.elev), sun.dir.y * c).normalize()
  }, [sun])

  const reach = radius * 1.6
  const lightDistance = radius * 4 + 20

  return (
    <>
      <Sky sunPosition={[40, 35, 60]} turbidity={6} rayleigh={1.2} />
      <ambientLight intensity={sun ? 0.5 : 0.8} />

      <group rotation={[0, yaw, 0]}>
        {sunVec && (
          <directionalLight
            position={[sunVec.x * lightDistance, sunVec.y * lightDistance, sunVec.z * lightDistance]}
            intensity={2}
            castShadow
            shadow-mapSize={[2048, 2048]}
            shadow-camera-left={-reach}
            shadow-camera-right={reach}
            shadow-camera-top={reach}
            shadow-camera-bottom={-reach}
            shadow-camera-near={1}
            shadow-camera-far={lightDistance * 2.5}
            shadow-bias={-0.0004}
          />
        )}

        {/* the roof or field itself */}
        <mesh geometry={slabGeometry} castShadow receiveShadow>
          <meshStandardMaterial color="#c9c6ba" roughness={0.95} />
        </mesh>

        <mesh geometry={panelGeometry} castShadow receiveShadow>
          <meshStandardMaterial color="#2a6aa3" metalness={0.25} roughness={0.35} side={THREE.DoubleSide} />
        </mesh>

        {scene.legs && postMatrices.length > 0 && (
          <instancedMesh ref={posts} args={[undefined, undefined, postMatrices.length]} castShadow>
            <boxGeometry args={[1, 1, 1]} />
            <meshStandardMaterial color="#9aa6b2" metalness={0.7} roughness={0.4} />
          </instancedMesh>
        )}
      </group>

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -SLAB_DEPTH_M - 0.02, 0]} receiveShadow>
        <circleGeometry args={[radius * 6 + 30, 64]} />
        <meshStandardMaterial color="#a8d5b5" roughness={1} />
      </mesh>

      <ContactShadows position={[0, -SLAB_DEPTH_M, 0]} opacity={0.3} scale={radius * 3} blur={2.4} far={radius} />

      <OrbitControls
        makeDefault
        enablePan={false}
        enableDamping
        minDistance={Math.max(4, radius * 0.6)}
        maxDistance={radius * 8 + 20}
        maxPolarAngle={Math.PI / 2 - 0.05}
        target={[0, 0, 0]}
      />
    </>
  )
}
