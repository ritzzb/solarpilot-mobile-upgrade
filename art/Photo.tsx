import { useState } from 'react'

import Art, { type ArtKind } from './Art'

// Shows a real photo from public/images/<name>.jpg when the file exists.
// If it is missing or cannot load, the matching illustration is shown instead.

export const PHOTO_SLOTS = ['rooftop', 'commercial', 'farm', 'installer', 'installers', 'partners', 'studio'] as const

export default function Photo({ name, art, alt, className = '' }: { name: (typeof PHOTO_SLOTS)[number]; art: ArtKind; alt: string; className?: string }) {
  const [failed, setFailed] = useState(false)
  if (failed) return <Art kind={art} className={className} />
  return (
    <img
      className={`photo ${className}`}
      src={`${import.meta.env.BASE_URL}images/${name}.jpg`}
      alt={alt}
      width={1600}
      height={900}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
    />
  )
}
