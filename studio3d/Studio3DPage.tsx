import { Canvas } from '@react-three/fiber'
import { useEffect, useMemo, useState } from 'react'

import { computeLayout, yearlyKwh } from '../layout'
import { buildScene, southVector, sunPosition } from '../scene3d'
import { areaRadius, outlineMetres } from './geometry'
import { clearHandoff, loadHandoff } from './handoff'
import LayoutScene from './LayoutScene'
import Studio3DScene from './Studio3DScene'

const LATITUDE = 20 // central India; same sun model as the classic Studio

function hasWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas')
    return !!(canvas.getContext('webgl2') || canvas.getContext('webgl'))
  } catch {
    return false
  }
}

function fmtHour(h: number) {
  const whole = Math.floor(h)
  const mins = Math.round((h - whole) * 60)
  const suffix = whole >= 12 ? 'pm' : 'am'
  return `${whole > 12 ? whole - 12 : whole}:${String(mins).padStart(2, '0')} ${suffix}`
}

export default function Studio3DPage() {
  const supported = useMemo(hasWebGL, [])
  const [contextLost, setContextLost] = useState(false)
  const [useSample, setUseSample] = useState(false)
  const [hour, setHour] = useState(12)

  const params = useMemo(() => loadHandoff(), [])
  const layout = useMemo(() => (params ? computeLayout(params) : null), [params])
  const real = !!params && !!layout && layout.count > 0 && !useSample

  const model = useMemo(() => {
    if (!params || !layout || layout.count === 0) return null
    const scene = buildScene({
      result: layout,
      polygon: params.polygon,
      ppm: params.pxPerMeter,
      mounting: params.mounting,
      tiltDeg: params.tiltDeg,
      slopeLenM: layout.orientation === 'portrait' ? params.panel.l : params.panel.w,
    })
    const south = southVector(params.facing)
    const radius = areaRadius(outlineMetres(scene, params.pxPerMeter))
    return { scene, south, radius, yaw: -Math.atan2(south.x, south.y) }
  }, [params, layout])

  const sun = useMemo(() => (model ? sunPosition(hour, LATITUDE, model.south) : null), [model, hour])

  useEffect(() => {
    const previous = document.title
    document.title = '3D Studio | SolarPilot'
    return () => {
      document.title = previous
    }
  }, [])

  // On a narrow (portrait) screen the area needs more distance to fit sideways.
  const stretch = typeof window !== 'undefined' && window.innerWidth < 650 ? 1.7 : 1
  const camera = real && model
    ? { position: [model.radius * 0.9 * stretch, model.radius * 1.2 * stretch, model.radius * 2.1 * stretch] as [number, number, number], fov: 42, near: 0.1, far: model.radius * 40 + 400 }
    : { position: [14, 9, 16] as [number, number, number], fov: 42, near: 0.1, far: 200 }

  return (
    <div className="page studio3d">
      <div className="page-head">
        <span className="eyebrow">3D STUDIO · EARLY PREVIEW</span>
        <h1>{real ? 'Your layout in 3D.' : 'See your solar layout in 3D.'}</h1>
        <p>
          {real
            ? 'These are the panels from your Design Studio layout. Drag to rotate, pinch or scroll to zoom, and move the slider to see the sun and shadows through the day.'
            : 'Drag to rotate and pinch or scroll to zoom. The house below is a sample, not your site. Make a layout in the Design Studio and open it here to see your own panels.'}
        </p>
      </div>

      {real && layout && params && (
        <ul className="s3d-stats" aria-label="Layout summary">
          <li><strong>{layout.count}</strong><span>panels</span></li>
          <li><strong>{layout.kWp.toFixed(2)} kWp</strong><span>capacity</span></li>
          <li><strong>{Math.round(yearlyKwh(layout.kWp)).toLocaleString('en-IN')}</strong><span>kWh / year (est.)</span></li>
          <li><strong>{params.mounting === 'flush' ? 'Flush' : params.mounting === 'tilted' ? `Tilted ${params.tiltDeg}°` : `Ground ${params.tiltDeg}°`}</strong><span>mounting</span></li>
        </ul>
      )}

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
            key={real ? 'layout' : 'sample'}
            shadows
            dpr={[1, 1.75]}
            frameloop="demand"
            camera={camera}
            gl={{ antialias: true, powerPreference: 'high-performance' }}
            onCreated={({ gl }) => {
              gl.domElement.addEventListener('webglcontextlost', (e) => {
                e.preventDefault()
                setContextLost(true)
              })
            }}
            aria-label={real ? 'Interactive 3D model of your solar panel layout' : 'Interactive 3D model of a sample house with solar panels'}
          >
            {real && model && params ? (
              <LayoutScene scene={model.scene} ppm={params.pxPerMeter} yaw={model.yaw} sun={sun} />
            ) : (
              <Studio3DScene />
            )}
          </Canvas>
          <p className="s3d-hint">Drag to rotate · Pinch / scroll to zoom</p>
        </div>
      )}

      {real && supported && !contextLost && (
        <div className="card s3d-sun">
          <label htmlFor="s3d-hour">Time of day: <strong>{fmtHour(hour)}</strong>{sun ? '' : ' (sun too low)'}</label>
          <input id="s3d-hour" type="range" min={7} max={17} step={0.25} value={hour} onChange={(e) => setHour(Number(e.target.value))} />
          <p className="muted">Sun path is an average for central India, not a shading study of your site.</p>
        </div>
      )}

      {params && layout && layout.count === 0 && (
        <div className="card s3d-message">
          <h2>No panels fit this layout</h2>
          <p>Your saved area has no room for panels with the current settings. Adjust it in the Design Studio and open the 3D view again.</p>
        </div>
      )}

      <div className="s3d-actions">
        <a className="btn btn-outline" href="#/studio">Back to Design Studio</a>
        {params && layout && layout.count > 0 && !useSample && (
          <button className="btn btn-outline" type="button" onClick={() => setUseSample(true)}>Show sample house</button>
        )}
        {useSample && (
          <button className="btn btn-outline" type="button" onClick={() => setUseSample(false)}>Show my layout</button>
        )}
        {params && (
          <button
            className="btn btn-outline"
            type="button"
            onClick={() => {
              clearHandoff()
              window.location.reload()
            }}
          >
            Forget this layout
          </button>
        )}
      </div>

      <p className="muted s3d-note">
        Preview only. Layouts and estimates in SolarPilot are indicative, not a quotation. Your photo is never
        stored; only the outline, scale and panel settings are kept in this browser for a few hours.
      </p>
    </div>
  )
}
