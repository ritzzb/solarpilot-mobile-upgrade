import { Canvas } from '@react-three/fiber'
import { useEffect, useMemo, useState } from 'react'

import Studio3DScene from './Studio3DScene'

function hasWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas')
    return !!(canvas.getContext('webgl2') || canvas.getContext('webgl'))
  } catch {
    return false
  }
}

export default function Studio3DPage() {
  const supported = useMemo(hasWebGL, [])
  const [contextLost, setContextLost] = useState(false)

  useEffect(() => {
    const previous = document.title
    document.title = '3D Studio | SolarPilot'
    return () => {
      document.title = previous
    }
  }, [])

  return (
    <div className="page studio3d">
      <div className="page-head">
        <span className="eyebrow">3D STUDIO · EARLY PREVIEW</span>
        <h1>See your solar layout in 3D.</h1>
        <p>
          This is the first step of the new 3D Studio. Drag to rotate and pinch or scroll to zoom.
          The house below is a sample, not your site.
        </p>
      </div>

      {!supported || contextLost ? (
        <div className="card s3d-message" role="alert">
          <h2>3D view is not available on this device</h2>
          <p>
            {contextLost
              ? 'The graphics context was lost. Reload the page to try again.'
              : 'Your browser or device does not support WebGL.'}
          </p>
          <div className="s3d-actions">
            <a className="btn btn-primary" href="#/studio">Use the classic Design Studio</a>
          </div>
        </div>
      ) : (
        <div className="s3d-stage">
          <Canvas
            shadows
            dpr={[1, 1.75]}
            frameloop="demand"
            camera={{ position: [14, 9, 16], fov: 42, near: 0.1, far: 200 }}
            gl={{ antialias: true, powerPreference: 'high-performance' }}
            onCreated={({ gl }) => {
              gl.domElement.addEventListener('webglcontextlost', (e) => {
                e.preventDefault()
                setContextLost(true)
              })
            }}
            aria-label="Interactive 3D model of a sample house with solar panels"
          >
            <Studio3DScene />
          </Canvas>
          <p className="s3d-hint">Drag to rotate · Pinch / scroll to zoom</p>
        </div>
      )}

      <p className="muted s3d-note">
        Preview only. Layouts and estimates in SolarPilot are indicative, not a quotation. The
        classic <a href="#/studio">Design Studio</a> is unchanged.
      </p>
    </div>
  )
}
