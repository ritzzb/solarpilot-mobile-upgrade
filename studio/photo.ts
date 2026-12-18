// Safe loading of an uploaded photo. The file is checked, then redrawn onto a fresh canvas, which
// strips EXIF and GPS data. The original file is never stored or uploaded.

const MAX_SIDE = 1600
const MAX_BYTES = 12 * 1024 * 1024

async function looksLikeImage(file: File): Promise<boolean> {
  const head = new Uint8Array(await file.slice(0, 12).arrayBuffer())
  const jpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff
  const png = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47
  const webp =
    head[0] === 0x52 && head[1] === 0x49 && head[2] === 0x46 && head[3] === 0x46 &&
    head[8] === 0x57 && head[9] === 0x45 && head[10] === 0x42 && head[11] === 0x50
  return jpeg || png || webp
}

export async function loadPhoto(file: File): Promise<HTMLCanvasElement> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Please choose a JPG, PNG or WebP photo.')
  if (file.size > MAX_BYTES) throw new Error('That photo is larger than 12 MB. Please choose a smaller one.')
  if (!(await looksLikeImage(file))) throw new Error('That file does not look like a real photo.')

  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale))
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Your browser could not process the photo.')
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    return canvas
  } catch (err) {
    if (err instanceof Error && err.message.startsWith('Your browser')) throw err
    throw new Error('That photo could not be opened. Try another one.')
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** Turns the picture clockwise in steps of 90 degrees so that south ends up at the bottom. */
export function rotateClockwise(src: HTMLCanvasElement, quarterTurns: number): HTMLCanvasElement {
  const turns = ((quarterTurns % 4) + 4) % 4
  if (turns === 0) return src
  const out = document.createElement('canvas')
  const swap = turns % 2 === 1
  out.width = swap ? src.height : src.width
  out.height = swap ? src.width : src.height
  const ctx = out.getContext('2d')
  if (!ctx) return src
  ctx.translate(out.width / 2, out.height / 2)
  ctx.rotate((turns * Math.PI) / 2)
  ctx.drawImage(src, -src.width / 2, -src.height / 2)
  return out
}
