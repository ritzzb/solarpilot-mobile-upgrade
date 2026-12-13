import { Component, lazy, Suspense, type ErrorInfo, type ReactNode } from 'react'

import './studio3d.css'

// Thin wrapper that App.tsx imports. It does NOT import three / react-three-fiber,
// so the 3D code stays in its own chunk and loads only when /studio3d is opened.
const Studio3DPage = lazy(() => import('./Studio3DPage'))

type BoundaryState = { failed: boolean }

class Studio3DBoundary extends Component<{ children: ReactNode }, BoundaryState> {
  state: BoundaryState = { failed: false }

  static getDerivedStateFromError(): BoundaryState {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('3D Studio failed to load:', error, info.componentStack)
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="page">
        <div className="card s3d-message" role="alert">
          <h1>3D Studio could not start</h1>
          <p>
            This can happen on a weak connection or on a device without 3D support. Your other
            SolarPilot pages are not affected.
          </p>
          <div className="s3d-actions">
            <button className="btn btn-primary" type="button" onClick={() => window.location.reload()}>
              Try again
            </button>
            <a className="btn btn-outline" href="#/studio">Use the classic Design Studio</a>
          </div>
        </div>
      </div>
    )
  }
}

export default function Studio3DRoute() {
  return (
    <Studio3DBoundary>
      <Suspense
        fallback={
          <div className="page">
            <p className="muted" role="status">Loading 3D Studio…</p>
          </div>
        }
      >
        <Studio3DPage />
      </Suspense>
    </Studio3DBoundary>
  )
}
