import { OrbitControls, Sky } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'

import { bbox, type Pt } from './geo'
import { buildPanelGeometry, buildPostMatrices, buildPrism } from './geometry3d'
import type { Plan } from './placement'
import { sunPosition } from './sun'

export type GroundImage = { canvas: HTMLCanvasElement; minX: number; minY: number; widthM: number; heightM: number }

type Props = {
  plan: Plan
  outline: Pt[]
  obstacles: Pt[][]
  heightM: number
  tiltDeg: number
  ground: GroundImage | null
  hour: number
  label: string
}

const LATITUDE = 20
const OBSTACLE_HEIGHT_M = 1.5

function hasWebGL(): boolean {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}

function Site({ plan, outline, obstacles, heightM, tiltDeg, ground, hour, centre, radius }: Props & { centre: Pt; radius: number }) {
  const hasBuilding = heightM > 0.05
  const baseY = hasBuilding ? heightM : 0.05

  const building = useMemo(() => buildPrism(outline, hasBuilding ? heightM : 0.05), [outline, heightM, hasBuilding])
  const panels = useMemo(() => buildPanelGeometry(plan, baseY, tiltDeg), [plan, baseY, tiltDeg])
  const posts = useMemo(() => buildPostMatrices(plan, baseY, tiltDeg), [plan, baseY, tiltDeg])
  const blocks = useMemo(() => obstacles.filter((o) => o.length >= 3).map((o) => buildPrism(o, OBSTACLE_HEIGHT_M, baseY)), [obstacles, baseY])

  const texture = useMemo(() => {
    if (!ground) return null
    const t = new THREE.CanvasTexture(ground.canvas)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    return t
  }, [ground])

  const buildingMaterials = useMemo(
    () => [
      new THREE.MeshStandardMaterial({ color: hasBuilding ? '#b9b4a8' : '#b8a98a', roughness: 0.95 }),
      new THREE.MeshStandardMaterial({ color: hasBuilding ? '#ece8dc' : '#b8a98a', roughness: 0.9 }),
    ],
    [hasBuilding],
  )
  useEffect(() => () => buildingMaterials.forEach((m) => m.dispose()), [buildingMaterials])
  useEffect(() => () => building.dispose(), [building])
  useEffect(() => () => panels.dispose(), [panels])
  useEffect(() => () => blocks.forEach((b) => b.dispose()), [blocks])
  useEffect(() => () => texture?.dispose(), [texture])

  const postMesh = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const m = postMesh.current
    if (!m) return
    posts.forEach((mat, i) => m.setMatrixAt(i, mat))
    m.instanceMatrix.needsUpdate = true
    m.computeBoundingSphere()
  }, [posts])

  const sun = useMemo(() => sunPosition(hour, LATITUDE), [hour])
  const light = useMemo(() => {
    if (!sun) return null
    const c = Math.cos(sun.elev)
    return new THREE.Vector3(sun.dir.x * c, Math.sin(sun.elev), sun.dir.y * c).normalize()
  }, [sun])
  const reach = radius * 1.8 + 10
  const dist = radius * 5 + 40

  return (
    <>
      <Sky sunPosition={[40, 35, 60]} turbidity={6} rayleigh={1.2} />
      <ambientLight intensity={sun ? 0.55 : 0.85} />
      {light && (
        <directionalLight
          position={[light.x * dist, light.y * dist, light.z * dist]}
          intensity={2.1}
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-camera-left={-reach}
          shadow-camera-right={reach}
          shadow-camera-top={reach}
          shadow-camera-bottom={-reach}
          shadow-camera-near={1}
          shadow-camera-far={dist * 3}
          shadow-bias={-0.0004}
        />
      )}

      <group position={[-centre.x, 0, -centre.y]}>
        {/* satellite photo on the ground, or a plain lawn when it is not available */}
        {ground && texture ? (
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[ground.minX + ground.widthM / 2, -0.04, ground.minY + ground.heightM / 2]} receiveShadow>
            <planeGeometry args={[ground.widthM, ground.heightM]} />
            <meshStandardMaterial map={texture} roughness={1} />
          </mesh>
        ) : (
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[centre.x, -0.04, centre.y]} receiveShadow>
            <circleGeometry args={[radius * 5 + 30, 64]} />
            <meshStandardMaterial color="#a9cdb2" roughness={1} />
          </mesh>
        )}

        {/* the building (or a thin plot for open land) */}
        <mesh geometry={building} castShadow receiveShadow material={buildingMaterials} />

        {blocks.map((g, i) => (
          <mesh key={i} geometry={g} castShadow receiveShadow>
            <meshStandardMaterial color="#8da2b5" roughness={0.7} />
          </mesh>
        ))}

        <mesh geometry={panels} castShadow receiveShadow>
          <meshStandardMaterial color="#2a6aa3" metalness={0.25} roughness={0.35} side={THREE.DoubleSide} />
        </mesh>

        {posts.length > 0 && (
          <instancedMesh ref={postMesh} args={[undefined, undefined, posts.length]} castShadow>
            <boxGeometry args={[1, 1, 1]} />
            <meshStandardMaterial color="#9aa6b2" metalness={0.7} roughness={0.4} />
          </instancedMesh>
        )}
      </group>

      <OrbitControls
        makeDefault
        enablePan={false}
        enableDamping
        minDistance={Math.max(5, radius * 0.7)}
        maxDistance={radius * 8 + 30}
        maxPolarAngle={Math.PI / 2 - 0.04}
        target={[0, Math.max(heightM, 0) * 0.5, 0]}
      />
    </>
  )
}

export default function Viewer3D(props: Props) {
  const supported = useMemo(hasWebGL, [])
  const [lost, setLost] = useState(false)
  const { centre, radius } = useMemo(() => {
    const b = bbox(props.outline)
    const c = { x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2 }
    return { centre: c, radius: Math.max(4, Math.hypot(b.maxX - b.minX, b.maxY - b.minY) / 2) }
  }, [props.outline])

  if (!supported || lost) {
    return (
      <div className="sp-empty" role="alert">
        <h3>3D view is not available</h3>
        <p>{lost ? 'The graphics context was lost. Reload the page to try again.' : 'This browser or device does not support WebGL.'} The map view still works.</p>
      </div>
    )
  }

  const h = Math.max(props.heightM, 0)
  return (
    <Canvas
      shadows
      dpr={[1, 1.75]}
      frameloop="demand"
      camera={{ position: [radius * 0.9, h + radius * 1.1, radius * 2.1], fov: 42, near: 0.1, far: radius * 60 + 600 }}
      gl={{ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true }}
      onCreated={({ gl }) => gl.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); setLost(true) })}
      aria-label={props.label}
    >
      <Site {...props} centre={centre} radius={radius} />
    </Canvas>
  )
}

