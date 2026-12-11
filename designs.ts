// Saved Studio designs, kept in this browser only (no upload, nothing leaves the device).
// Each entry holds a small thumbnail and the numbers, never the original photo.

export type SavedDesign = {
  id: string
  createdAt: string
  name: string
  siteType: 'rooftop' | 'farm' | 'commercial'
  panels: number
  kWp: number
  areaM2: number
  yearlyKwh: number
  thumb: string
}

const MAX_SAVED = 8

function key(userId: string) {
  return `solarpilot.designs.${userId}`
}

export function loadDesigns(userId: string): SavedDesign[] {
  try {
    const raw = localStorage.getItem(key(userId))
    if (!raw) return []
    const list = JSON.parse(raw) as SavedDesign[]
    if (!Array.isArray(list)) return []
    // Only accept our own shape and image data URLs (never remote URLs).
    return list.filter(
      (d) =>
        typeof d.id === 'string' &&
        typeof d.name === 'string' &&
        typeof d.thumb === 'string' &&
        d.thumb.startsWith('data:image/'),
    )
  } catch {
    return []
  }
}

export function saveDesign(userId: string, design: SavedDesign): string | null {
  try {
    const next = [design, ...loadDesigns(userId)].slice(0, MAX_SAVED)
    localStorage.setItem(key(userId), JSON.stringify(next))
    return null
  } catch {
    return 'Could not save on this device (storage is full or blocked).'
  }
}

export function deleteDesign(userId: string, id: string) {
  try {
    const next = loadDesigns(userId).filter((d) => d.id !== id)
    localStorage.setItem(key(userId), JSON.stringify(next))
  } catch {
    /* ignore */
  }
}
