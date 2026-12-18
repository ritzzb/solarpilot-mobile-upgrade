// Sun position for the 3D view. Average sun path for central India on an equinox day.
// In the Studio frame x points east and y points south, so south is (0, 1).

export type Sun = { elev: number; dir: { x: number; y: number } }

/** Returns null when the sun is too low or down. `dir` is the horizontal direction towards the sun. */
export function sunPosition(hour: number, latDeg: number): Sun | null {
  const H = ((hour - 12) * 15 * Math.PI) / 180
  const phi = (latDeg * Math.PI) / 180
  const sinE = Math.cos(phi) * Math.cos(H)
  if (!(sinE > 0.1)) return null
  const az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(phi)) // from south, towards west
  // south = (0, 1), west = (-1, 0)
  return { elev: Math.asin(sinE), dir: { x: -Math.sin(az), y: Math.cos(az) } }
}
