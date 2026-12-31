import assert from 'node:assert/strict'
import { parseFeed } from './fetch-updates.mjs'

const item = (o) => `<item><title>${o.title ?? 'Rooftop solar update - PIB Delhi'}</title><link>${o.link ?? 'https://news.google.com/rss/articles/abc'}</link><pubDate>${o.date ?? 'Tue, 09 Dec 2025 10:00:00 GMT'}</pubDate><source url="${o.src ?? 'https://pib.gov.in'}">PIB</source></item>`

// good item: source label stripped, date formatted
let r = parseFeed(`<rss>${item({})}</rss>`)
assert.equal(r.length, 1); assert.equal(r[0].title, 'Rooftop solar update'); assert.equal(r[0].date, '2025-12-09')
// non-official publisher is dropped, even if the host merely contains the text
assert.equal(parseFeed(item({ src: 'https://fake-pib.gov.in.evil.com' })).length, 0)
assert.equal(parseFeed(item({ src: 'https://example.com' })).length, 0)
// hostile links, bad dates, missing source
assert.equal(parseFeed(item({ link: 'javascript:alert(1)' })).length, 0)
assert.equal(parseFeed(item({ link: 'http://insecure.example' })).length, 0)
assert.equal(parseFeed(item({ date: 'not a date' })).length, 0)
assert.equal(parseFeed('<item><title>x</title><link>https://a.b</link></item>').length, 0)
// markup in titles is removed; entities decoded; CDATA handled
r = parseFeed(item({ title: '<![CDATA[Subsidy &amp; <b>rules</b>]]>' }))
assert.equal(r[0].title, 'Subsidy & rules')
// garbage input never throws; newest first; capped at 10
for (const bad of [null, undefined, 42, '', '<item>', '\u0000<item><source url=']) assert.deepEqual(parseFeed(bad), [])
const many = Array.from({ length: 15 }, (_, i) => item({ date: `Tue, ${String(i + 1).padStart(2, '0')} Dec 2025 10:00:00 GMT` })).join('')
r = parseFeed(many); assert.equal(r.length, 10); assert.equal(r[0].date, '2025-12-15')
console.log('fetch-updates: ALL PASSED')
// links must point to Google News or a government host
assert.equal(parseFeed(item({ link: 'https://evil.example/x' })).length, 0)
assert.equal(parseFeed(item({ link: 'https://news.google.com.evil.example/x' })).length, 0)
assert.equal(parseFeed(item({ link: 'https://www.pib.gov.in/x' })).length, 1)
console.log('fetch-updates link hosts: ALL PASSED')
