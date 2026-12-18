// Run with: node --experimental-strip-types --test calculators/maths.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { sizeSystem, powerOutput, epcCost } from './maths.ts'

const rates = { panelPerWp: 22, inverterPerKw: 8000, cablesProtectionPerKwp: 6000, installPerKwp: 5000 }

test('size: 400 units a month, 90% cover, 5 sun hours', () => {
  const r = sizeSystem({ monthlyUnits: 400, coverPct: 90, sunHours: 5, roofAreaM2: 0, roofKind: 'tilted', panelWatts: 550, performance: 0.78 })
  assert.ok(r.byEnergyKWp > 3 && r.byEnergyKWp < 3.2)
  assert.equal(r.limit, 'energy')
  assert.equal(r.panels, 6)
})

test('size: a small roof limits the system', () => {
  const r = sizeSystem({ monthlyUnits: 1000, coverPct: 100, sunHours: 5, roofAreaM2: 30, roofKind: 'tilted', panelWatts: 550, performance: 0.78 })
  assert.equal(r.limit, 'roof')
  assert.equal(r.kWp, 3)
})

test('size: no units gives no result', () => {
  assert.equal(sizeSystem({ monthlyUnits: 0, coverPct: 90, sunHours: 5, roofAreaM2: 0, roofKind: 'flush', panelWatts: 550, performance: 0.78 }), null)
})

test('power: 5 kWp at 5 hours and 78% makes about 19.5 units a day, months add up', () => {
  const r = powerOutput({ kWp: 5, sunHours: 5, performance: 0.78, shadingLossPct: 0, degradationPct: 0.5, tariff: 8 })
  assert.equal(Math.round(r.daily * 10) / 10, 19.5)
  const sum = r.months.reduce((a, m) => a + m.units, 0)
  assert.ok(Math.abs(sum - r.yearly) <= 6)
  assert.ok(r.lifetimeUnits < r.yearly * 25)
  assert.equal(r.valueYear1, Math.round(r.yearly * 8))
})

test('power: shading lowers output', () => {
  const a = powerOutput({ kWp: 5, sunHours: 5, performance: 0.78, shadingLossPct: 0, degradationPct: 0, tariff: 0 })
  const b = powerOutput({ kWp: 5, sunHours: 5, performance: 0.78, shadingLossPct: 10, degradationPct: 0, tariff: 0 })
  assert.ok(b.yearly < a.yearly)
  assert.equal(b.valueYear1, null)
})

test('cost: lines add up, margin and GST apply', () => {
  const r = epcCost({ kWp: 5, mount: 'tilted', marginPct: 15, gstPct: 0, tariff: 8, sunHours: 5, performance: 0.78, rates })
  assert.equal(r.lines.reduce((s, l) => s + l.amount, 0), r.cost)
  assert.equal(r.price, r.cost + r.margin)
  assert.equal(r.total, r.price)
  const g = epcCost({ kWp: 5, mount: 'tilted', marginPct: 15, gstPct: 10, tariff: 0, sunHours: 5, performance: 0.78, rates })
  assert.equal(g.gst, Math.round(g.price * 0.1))
  assert.equal(g.paybackYears, null)
})
