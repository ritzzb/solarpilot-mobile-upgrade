// The unfinished drawing, kept in memory so that leaving the Studio (for example to sign in)
// does not erase it. It is never stored or sent anywhere, and a page reload clears it.
import type { Frame, Pt } from './geo'
import type { PhotoBase } from './MapView'
import type { Edits, Settings, SiteType } from './model'

export type StudioDraft = {
  site: SiteType
  settings: Settings
  frame: Frame | null
  photo: PhotoBase | null
  outline: Pt[]
  obstacles: Pt[][]
  draft: Pt[]
  edits: Edits
}

let saved: StudioDraft | null = null

export const readStudioDraft = () => saved
export const saveStudioDraft = (next: StudioDraft) => {
  saved = next
}
export const clearStudioDraft = () => {
  saved = null
}
