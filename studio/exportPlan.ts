// Draws the finished plan onto one canvas: the satellite picture (or the uploaded photo), the roof
// outline, obstacles and panels, with a title bar. Used for the PNG download, print and the thumbnail.

import { bbox, type Frame, type Pt } from './geo'
import type { Plan } from './placement'
import { TILE_CREDIT, renderSatellite } from './tiles'
import type { PhotoBase } from './MapView'

type Args = {
  frame: Frame
  photo: PhotoBase | null
  outline: Pt[]
  obstacles: Pt[][]
  plan: Plan
  title: string
}

export async function renderPlanImage({ frame, photo, outline, obstacles, plan, title }: Args): Promise<HTMLCanvasElement> {
  const b = bbox(outline)
  const spanW = Math.max(b.maxX - b.minX, 4)
  const spanH = Math.max(b.maxY - b.minY, 4)
  const pad = Math.max(6, Math.max(spanW, spanH) * 0.18)
  const minX = b.minX - pad
  const minY = b.minY - pad
  const boxW = spanW + pad * 2
  const boxH = spanH + pad * 2
  const ppm = Math.min(60, 1400 / Math.max(boxW, boxH))
  const width = Math.round(boxW * ppm)
  const height = Math.round(boxH * ppm)
  const bannerH = Math.max(64, Math.round(height * 0.09))

  const out = document.createElement('canvas')
  out.width = width
  out.height = height + bannerH
  const ctx = out.getContext('2d')
  if (!ctx) return out

  // picture
  let drewPicture = false
  if (photo) {
    ctx.drawImage(photo.canvas, (0 - minX) * ppm, (0 - minY) * ppm, photo.widthM * ppm, photo.heightM * ppm)
    drewPicture = true
  } else if (frame.kind === 'geo') {
    const sat = await renderSatellite({ origin: frame.origin, ppm, width, height, midX: minX + boxW / 2, midY: minY + boxH / 2 })
    if (sat) {
      ctx.drawImage(sat, 0, 0)
      drewPicture = true
    }
  }
  if (!drewPicture) {
    ctx.fillStyle = '#e6ecf5'
    ctx.fillRect(0, 0, width, height)
  }

  const X = (p: Pt) => (p.x - minX) * ppm
  const Y = (p: Pt) => (p.y - minY) * ppm
  const path = (pts: Pt[]) => {
    ctx.beginPath()
    pts.forEach((p, i) => (i ? ctx.lineTo(X(p), Y(p)) : ctx.moveTo(X(p), Y(p))))
    ctx.closePath()
  }

  path(outline)
  ctx.fillStyle = 'rgba(11, 60, 111,0.12)'
  ctx.fill()
  ctx.setLineDash([10, 7])
  ctx.lineWidth = 3
  ctx.strokeStyle = '#0b3c6f'
  ctx.stroke()
  ctx.setLineDash([])

  for (const o of obstacles) {
    if (o.length < 3) continue
    path(o)
    ctx.fillStyle = 'rgba(217,45,32,0.4)'
    ctx.fill()
    ctx.lineWidth = 2
    ctx.strokeStyle = '#d92d20'
    ctx.stroke()
  }

  ctx.lineWidth = Math.max(1, ppm * 0.03)
  for (const p of plan.panels) {
    path(p.corners)
    ctx.fillStyle = 'rgba(31,95,168,0.88)'
    ctx.fill()
    ctx.strokeStyle = '#d6ebff'
    ctx.stroke()
  }

  // title bar
  ctx.fillStyle = '#0b3c6f'
  ctx.fillRect(0, height, width, bannerH)
  ctx.fillStyle = '#ffffff'
  ctx.textBaseline = 'middle'
  const big = Math.round(bannerH * 0.38)
  ctx.font = `700 ${big}px Inter, system-ui, sans-serif`
  ctx.fillText(`${title} · ${plan.kWp.toFixed(2)} kWp · ${plan.count} panels`, bannerH * 0.3, height + bannerH * 0.36)
  ctx.font = `500 ${Math.round(bannerH * 0.24)}px Inter, system-ui, sans-serif`
  ctx.fillStyle = '#bcd0e0'
  const credit = frame.kind === 'geo' && drewPicture ? ` · ${TILE_CREDIT}` : ''
  ctx.fillText(`SolarPilot Design Studio · indicative layout, not a quotation${credit}`, bannerH * 0.3, height + bannerH * 0.74)
  return out
}
