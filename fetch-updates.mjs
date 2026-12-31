// Daily job: collects PM Surya Ghar headlines from official sources into public/updates.json.
// No dependencies. Run: node fetch-updates.mjs   Test: node fetch-updates.test.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const FEED =
  'https://news.google.com/rss/search?q=%22Surya+Ghar%22+(site:pib.gov.in+OR+site:mnre.gov.in)&hl=en-IN&gl=IN&ceid=IN:en'
const OUT = 'public/updates.json'
const OFFICIAL = /(^|\.)(pib|mnre)\.gov\.in$/
const LINK_HOSTS = /^(news\.google\.com|([a-z0-9-]+\.)*(pib|mnre)\.gov\.in)$/
const MAX_ITEMS = 10

const decode = (s) =>
  s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, '&')
const tag = (block, name) => {
  const m = block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`))
  return m ? decode(m[1]).trim() : ''
}

// Keeps only items whose publisher is an official gov.in site and whose link is a plain https URL.
export function parseFeed(xml) {
  if (typeof xml !== 'string') return []
  const items = []
  for (const block of xml.match(/<item>[\s\S]*?<\/item>/g) ?? []) {
    const src = block.match(/<source\s+url="([^"]*)"/)
    let host = ''
    try { host = new URL(decode(src?.[1] ?? '')).hostname } catch { continue }
    if (!OFFICIAL.test(host)) continue
    const link = tag(block, 'link')
    if (!/^https:\/\/[^\s<>"']+$/.test(link)) continue
    try { if (!LINK_HOSTS.test(new URL(link).hostname)) continue } catch { continue }
    const time = Date.parse(tag(block, 'pubDate'))
    if (Number.isNaN(time)) continue
    const title = tag(block, 'title').replace(/\s+-\s+[^-]+$/, '').replace(/<[^>]*>/g, '').slice(0, 200)
    if (!title) continue
    items.push({ title, link, date: new Date(time).toISOString().slice(0, 10), source: host })
  }
  return items.sort((a, b) => b.date.localeCompare(a.date)).slice(0, MAX_ITEMS)
}

async function main() {
  const res = await fetch(FEED, { signal: AbortSignal.timeout(20000) })
  if (!res.ok) throw new Error(`Feed answered ${res.status}`)
  const items = parseFeed(await res.text())
  if (items.length === 0) return console.log('No official items found; keeping the old file.')
  let old = ''
  try { old = JSON.stringify(JSON.parse(readFileSync(OUT, 'utf8')).items) } catch { /* first run */ }
  if (old === JSON.stringify(items)) return console.log('No change.')
  mkdirSync('public', { recursive: true })
  writeFileSync(OUT, JSON.stringify({ updatedAt: new Date().toISOString(), items }, null, 2) + '\n')
  console.log(`Saved ${items.length} items.`)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main().catch((e) => { console.error(e.message); process.exit(1) })
