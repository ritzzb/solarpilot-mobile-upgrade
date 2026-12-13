import { ContactShadows, OrbitControls, Sky } from '@react-three/drei'
import { useMemo } from 'react'

// Phase 1 demo scene: a simple house with a few panels on the south roof slope.
// Units are metres. +z is treated as south (the camera starts looking at the south side).
// Later phases replace this with the real layout from the Studio.

const WALL_W = 8
const WALL_D = 6
const WALL_H = 3
const RIDGE_H = 2
const SLOPE_RUN = WALL_D / 2
const SLOPE_LEN = Math.hypot(SLOPE_RUN, RIDGE_H)
const SLOPE_ANGLE = Math.atan2(RIDGE_H, SLOPE_RUN)

const PANEL_W = 1.76
const PANEL_L = 1.1
const PANEL_GAP = 0.06
const COLS = 4
const ROWS = 2

function Panels() {
  const items = useMemo(() => {
    const list: { key: string; x: number; z: number }[] = []
    const totalW = COLS * PANEL_W + (COLS - 1) * PANEL_GAP
    const totalL = ROWS * PANEL_L + (ROWS - 1) * PANEL_GAP
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        list.push({
          key: `${r}-${c}`,
          x: -totalW / 2 + PANEL_W / 2 + c * (PANEL_W + PANEL_GAP),
          z: -totalL / 2 + PANEL_L / 2 + r * (PANEL_L + PANEL_GAP),
        })
      }
    }
    return list
  }, [])

  return (
    <>
      {items.map((p) => (
        <mesh key={p.key} position={[p.x, 0.09, p.z]} castShadow>
          <boxGeometry args={[PANEL_W, 0.04, PANEL_L]} />
          <meshStandardMaterial color="#174a71" metalness={0.55} roughness={0.28} />
        </mesh>
      ))}
    </>
  )
}

function House() {
  const roofCenterY = WALL_H + RIDGE_H / 2
  const roofCenterZ = SLOPE_RUN / 2
  return (
    <group>
      <mesh position={[0, WALL_H / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[WALL_W, WALL_H, WALL_D]} />
        <meshStandardMaterial color="#f1efe3" roughness={0.9} />
      </mesh>

      {/* north roof plane (no panels) */}
      <mesh position={[0, roofCenterY, -roofCenterZ]} rotation={[-SLOPE_ANGLE, 0, 0]} castShadow receiveShadow>
        <boxGeometry args={[WALL_W + 0.5, 0.14, SLOPE_LEN + 0.3]} />
        <meshStandardMaterial color="#27425c" roughness={0.8} />
      </mesh>

      {/* south roof plane with panels on top */}
      <group position={[0, roofCenterY, roofCenterZ]} rotation={[SLOPE_ANGLE, 0, 0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[WALL_W + 0.5, 0.14, SLOPE_LEN + 0.3]} />
          <meshStandardMaterial color="#27425c" roughness={0.8} />
        </mesh>
        <Panels />
      </group>

      {/* door */}
      <mesh position={[1.6, 1.05, WALL_D / 2 + 0.01]}>
        <boxGeometry args={[1, 2.1, 0.05]} />
        <meshStandardMaterial color="#b28a61" />
      </mesh>
    </group>
  )
}

export default function Studio3DScene() {
  return (
    <>
      <Sky sunPosition={[40, 35, 60]} turbidity={6} rayleigh={1.2} />
      <ambientLight intensity={0.55} />
      <directionalLight
        position={[12, 16, 14]}
        intensity={1.8}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-12}
        shadow-camera-right={12}
        shadow-camera-top={12}
        shadow-camera-bottom={-12}
        shadow-camera-near={1}
        shadow-camera-far={50}
      />

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
        <circleGeometry args={[22, 48]} />
        <meshStandardMaterial color="#a8d5b5" roughness={1} />
      </mesh>

      <House />
      <ContactShadows position={[0, 0.005, 0]} opacity={0.35} scale={26} blur={2.4} far={8} />

      <OrbitControls
        makeDefault
        enablePan={false}
        enableDamping
        minDistance={8}
        maxDistance={34}
        maxPolarAngle={Math.PI / 2 - 0.05}
        target={[0, 2.2, 0]}
      />
    </>
  )
}
