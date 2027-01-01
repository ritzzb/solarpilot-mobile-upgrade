import fs from 'node:fs'
import { chromium } from 'playwright'
const R = '/home/claude/solarpilot-mobile-upgrade/'
const b = await chromium.launch()
const p = await b.newPage({ viewport: { width: 1200, height: 900 } })
const uri = (f, t) => `data:${t};base64,` + fs.readFileSync(R + f).toString('base64')
// studio.jpg: the roof from flow3 without its title bar and toolbar
await p.setViewportSize({ width: 800, height: 600 })
await p.setContent(`<body style="margin:0;overflow:hidden"><div style="width:800px;height:600px;background:url(${uri('public/images/flow3.jpg','image/jpeg')}) no-repeat;background-size:1200px 750px;background-position:-200px -70px"></div>`)
await p.screenshot({ path: R + 'public/images/studio.jpg', type: 'jpeg', quality: 82 })
await p.setViewportSize({ width: 180, height: 180 })
await p.setContent(`<body style="margin:0;background:#0B3C6F"><img width="180" height="180" src="${uri('favicon.svg','image/svg+xml')}">`)
await p.screenshot({ path: R + 'public/apple-touch-icon.png' })
await b.close()
