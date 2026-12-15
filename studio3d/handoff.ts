// Hands the Design Studio layout over to the 3D Studio.
// Only numbers are stored (area outline, scale, panel size, settings). The photo is never
// stored. No dependency on three, so the classic Studio can import this without cost.

import type { Facing, LayoutParams, Mounting, Orientation, Pt } from '../layout'

const KEY = 'solarpilot.studio3d.handoff'
const MAX_AGE_MS = 6 * 60 * 60 * 1000 // 6 hours

const MOUNTINGS: Mounting[] = ['flush', 'tilted', 'ground']
const FACINGS: Facing[] = ['auto', 'south-down', 'south-up', 'south-left', 'south-right']
const ORIENTATIONS: Orientation[] = ['auto', 'portrait', 'landscape']

type Stored = { savedAt: number; params: LayoutParams }

let memory: Stored | null = null

export function saveHandoff(params: LayoutParams) {
  memory = { savedAt: Date.now(), params }
  try {
    localStorage.setItem(KEY, JSON.stringify(memory))
  } catch {
    /* storage blocked or full: the in-memory copy still works in this tab */
  }
}

export function clearHandoff() {
  memory = null
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* ignore */
  }
}

const num = (v: unknown, min: number, max: number): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max

function validPoint(p: unknown): p is Pt {
  const q = p as Pt
  return !!q && num(q.x, -1e6, 1e6) && num(q.y, -1e6, 1e6)
}

// Anything read back from storage is checked before it reaches the layout maths.
function validate(raw: unknown): LayoutParams | null {
  const p = raw as LayoutParams | null
  if (!p || typeof p !== 'object') return null
  if (!Array.isArray(p.polygon) || p.polygon.length < 3 || p.polygon.length > 24) return null
  if (!p.polygon.every(validPoint)) return null
  if (!num(p.pxPerMeter, 0.01, 1e4)) return null
  if (!p.panel || !num(p.panel.w, 0.3, 5) || !num(p.panel.l, 0.3, 5) || !num(p.panel.watts, 50, 1500)) return null
  if (!MOUNTINGS.includes(p.mounting) || !FACINGS.includes(p.facing) || !ORIENTATIONS.includes(p.orientation)) return null
  if (!num(p.tiltDeg, 0, 60) || !num(p.setbackM, 0, 50) || !num(p.gapM, 0, 5)) return null
  if (!num(p.sunElevDeg, 1, 89) || !num(p.laneEvery, 0, 1000) || !num(p.laneWidthM, 0, 20)) return null
  return p
}

export function loadHandoff(): LayoutParams | null {
  let stored: Stored | null = memory
  if (!stored) {
    try {
      const raw = localStorage.getItem(KEY)
      stored = raw ? (JSON.parse(raw) as Stored) : null
    } catch {
      stored = null
    }
  }
  if (!stored || typeof stored.savedAt !== 'number' || Date.now() - stored.savedAt > MAX_AGE_MS) return null
  return validate(stored.params)
}
