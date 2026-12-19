import { OrbitControls, Sky } from '@react-three/drei'
import { Canvas, useThree } from '@react-three/fiber'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'

import { bbox, type Pt } from './geo'
import { buildGableRoof, buildGableWalls, buildPanelGeometry, buildPostMatrices, buildPrism, treeSpots } from './geometry3d'
import type { Plan } from './placement'
import { heightAt, type Roof } from './roof'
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
  roof: Roof
  /** 'satellite' puts the map photo on the ground. 'plain' shows a lawn with a grid and trees. */
  scene: 'satellite' | 'plain'
  /** Short text shown over the view, for example "38 panels, 15.2 kWp". */
  chip: string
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

function Site({ plan, outline, obstacles, heightM, tiltDeg, ground, hour, roof, scene, centre, radius, onAzimuth }: Props & { centre: Pt; radius: number; onAzimuth: (rad: number) => void }) {
  const hasBuilding = heightM > 0.05
  const baseY = hasBuilding ? heightM : 0.05

  const gable = roof.kind === 'gable' ? roof : null
  const building = useMemo(() => (gable ? buildGableWalls(outline, gable) : buildPrism(outline, hasBuilding ? heightM : 0.05)), [outline, heightM, hasBuilding, gable])
  const roofMesh = useMemo(() => (gable ? buildGableRoof(outline, gable) : null), [outline, gable])
  const panels = useMemo(() => buildPanelGeometry(plan, baseY, tiltDeg, roof), [plan, baseY, tiltDeg, roof])
  const posts = useMemo(() => buildPostMatrices(plan, baseY, tiltDeg), [plan, baseY, tiltDeg])
  const blocks = useMemo(
    () =>
      obstacles
        .filter((o) => o.length >= 3)
        .map((o) => buildPrism(o, OBSTACLE_HEIGHT_M, Math.min(...o.map((p) => heightAt(roof, p))) - (gable ? 0.1 : 0))),
    [obstacles, roof, gable],
  )
  const trees = useMemo(() => (scene === 'plain' || !ground ? treeSpots(centre, radius) : []), [scene, ground, centre, radius])
  const useSatellite = scene === 'satellite' && !!ground
  const { camera } = useThree()
  useEffect(() => {
    onAzimuth(Math.atan2(camera.position.x, camera.position.z))
  }, [camera, onAzimuth])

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
      new THREE.MeshStandardMaterial({ color: hasBuilding ? '#ece8dc' : '#b8a98a', roughness: 0.9, side: gable ? THREE.DoubleSide : THREE.FrontSide }),
    ],
    [hasBuilding, gable],
  )
  useEffect(() => () => buildingMaterials.forEach((m) => m.dispose()), [buildingMaterials])
  useEffect(() => () => building.dispose(), [building])
  useEffect(() => () => roofMesh?.dispose(), [roofMesh])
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
        {useSatellite && ground && texture ? (
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[ground.minX + ground.widthM / 2, -0.04, ground.minY + ground.heightM / 2]} receiveShadow>
            <planeGeometry args={[ground.widthM, ground.heightM]} />
            <meshStandardMaterial map={texture} roughness={1} />
          </mesh>
        ) : (
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[centre.x, -0.04, centre.y]} receiveShadow>
            <circleGeometry args={[radius * 5 + 30, 64]} />
            <meshStandardMaterial color="#e4f6c8" emissive="#6fa04e" emissiveIntensity={0.55} roughness={1} />
          </mesh>
        )}
        {!useSatellite && <gridHelper args={[Math.round(radius * 8 + 60), Math.round((radius * 8 + 60) / 3), '#b5dc92', '#b5dc92']} position={[centre.x, -0.02, centre.y]} />}
        {trees.map((t, i) => (
          <group key={i} position={[t.x, 0, t.y]}>
            <mesh position={[0, t.size * 0.2, 0]} castShadow>
              <cylinderGeometry args={[0.25, 0.35, t.size * 0.4, 8]} />
              <meshStandardMaterial color="#6b4a2f" roughness={1} />
            </mesh>
            <mesh position={[0, t.size * 0.75, 0]} castShadow>
              <icosahedronGeometry args={[t.size * 0.5, 1]} />
              <meshStandardMaterial color="#3f8f4a" roughness={1} flatShading />
            </mesh>
          </group>
        ))}

        {/* the building (or a thin plot for open land) */}
        <mesh geometry={building} castShadow receiveShadow material={gable ? buildingMaterials[1] : buildingMaterials} />
        {roofMesh && (
          <mesh geometry={roofMesh} castShadow receiveShadow>
            <meshStandardMaterial color="#565b63" roughness={0.9} side={THREE.DoubleSide} />
          </mesh>
        )}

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
        target={[0, (Math.max(heightM, 0) + (gable ? gable.rise : 0)) * 0.5, 0]}
        onChange={(e) => {
          const c = e?.target as unknown as { getAzimuthalAngle?: () => number } | undefined
          if (c?.getAzimuthalAngle) onAzimuth(c.getAzimuthalAngle())
        }}
      />
    </>
  )
}

export default function Viewer3D(props: Props) {
  const supported = useMemo(hasWebGL, [])
  const [lost, setLost] = useState(false)
  const needle = useRef<SVGGElement>(null)
  // The compass follows the camera without re-rendering the page.
  const turnCompass = useCallback((rad: number) => {
    if (needle.current) needle.current.style.transform = `rotate(${(rad * 180) / Math.PI}deg)`
  }, [])
  // a tall, narrow screen needs the camera further back to fit the whole roof
  const narrow = typeof window !== 'undefined' && window.innerWidth < 600 ? 1.6 : 1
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
    <div className="sp-v3d">
      <Canvas
        shadows
        dpr={[1, 1.75]}
        frameloop="demand"
        camera={{ position: [radius * 0.9 * narrow, (h + radius * 1.1) * narrow, radius * 2.1 * narrow], fov: 42, near: 0.1, far: radius * 60 + 600 }}
        gl={{ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true }}
        onCreated={({ gl }) => gl.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); setLost(true) })}
        aria-label={props.label}
      >
        <Site {...props} centre={centre} radius={radius} onAzimuth={turnCompass} />
      </Canvas>
      {props.chip && <p className="sp-chip">{props.chip}</p>}
      <div className="sp-compass" aria-hidden="true">
        <svg viewBox="0 0 64 64" width="64" height="64">
          <circle cx="32" cy="32" r="30" fill="#fff" fillOpacity="0.85" stroke="#cfd9e2" />
          <g ref={needle} style={{ transformOrigin: '32px 32px' }}>
            <polygon points="32,8 38,32 32,28 26,32" fill="#d92d20" />
            <polygon points="32,56 38,32 32,36 26,32" fill="#9aa6b2" />
            <text x="32" y="7" textAnchor="middle" fontSize="9" fontWeight="700" fill="#0f2438">N</text>
          </g>
        </svg>
      </div>
    </div>
  )
}
