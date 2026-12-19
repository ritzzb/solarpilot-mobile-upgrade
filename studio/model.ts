import type { Facing, Mounting, Orientation } from '../layout'

export type SiteType = 'rooftop' | 'commercial' | 'farm'

export type Settings = {
  panelIdx: number // index in PANEL_PRESETS, -1 means custom
  customWatts: number
  customL: number
  customW: number
  mounting: Mounting
  tiltDeg: number
  setbackM: number
  gapM: number
  orientation: Orientation
  facing: Facing
  laneEvery: number
  laneWidthM: number
  /** Height of the roof above the ground. 0 for open land. */
  buildingHeightM: number
  /** Distance kept free around each obstacle. */
  obstacleMarginM: number
  /** Flat terrace, or a sloped roof with a ridge. Open land is always flat. */
  roofShape: 'flat' | 'gable'
  slopeDeg: number
  /** On a sloped roof, keep panels off slopes that face north. */
  southSlopesOnly: boolean
}

export const SITE_INFO: Record<SiteType, { title: string; text: string }> = {
  rooftop: { title: 'Home roof', text: 'Terrace or flat RCC roof' },
  commercial: { title: 'Commercial roof', text: 'Shop, shed, school, factory' },
  farm: { title: 'Farm or land', text: 'Ground-mount rows' },
}

export function isSiteType(v: string | null): v is SiteType {
  return v === 'rooftop' || v === 'commercial' || v === 'farm'
}

export function defaultsFor(site: SiteType): Settings {
  const common = {
    panelIdx: 0,
    customWatts: 550,
    customL: 2.279,
    customW: 1.134,
    gapM: 0.02,
    orientation: 'auto' as Orientation,
    facing: 'south-down' as Facing,
    laneEvery: 0,
    laneWidthM: 3,
    obstacleMarginM: 0.4,
    roofShape: 'flat' as const,
    slopeDeg: 22,
    southSlopesOnly: true,
  }
  if (site === 'farm') {
    return { ...common, mounting: 'ground', tiltDeg: 20, setbackM: 1.5, laneEvery: 8, buildingHeightM: 0 }
  }
  if (site === 'commercial') {
    return { ...common, mounting: 'tilted', tiltDeg: 10, setbackM: 1, buildingHeightM: 7 }
  }
  return { ...common, mounting: 'tilted', tiltDeg: 15, setbackM: 0.5, buildingHeightM: 3.3 }
}

/** Panels the user took out or added by hand. Stored as centres in metres so they survive a re-layout. */
export type Edits = { removed: { x: number; y: number }[]; added: { x: number; y: number }[] }
export const NO_EDITS: Edits = { removed: [], added: [] }
