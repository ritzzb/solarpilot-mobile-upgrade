// Run with: node --experimental-strip-types --test studio/roof.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { makeRoof, heightAt, roofAllows, squashToSlope } from './roof.ts'

// A 10 m x 6 m house, ridge along the long side (x). y grows to the south.
const house = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 6 }, { x: 0, y: 6 }]
const opts = { shape: 'gable', wallM: 3, slopeDeg: 20, southOnly: true }
const quad = (cx, cy) => [{ x: cx - 1, y: cy - 0.5 }, { x: cx + 1, y: cy - 0.5 }, { x: cx + 1, y: cy + 0.5 }, { x: cx - 1, y: cy + 0.5 }]

test('flat option and tiny outlines stay flat', () => {
  assert.equal(makeRoof(house, { ...opts, shape: 'flat' }).kind, 'flat')
  assert.equal(makeRoof(house.slice(0, 2), opts).kind, 'flat')
})

test('ridge runs along the long side and its height is half the width times tan(slope)', () => {
  const r = makeRoof(house, opts)
  assert.equal(r.kind, 'gable')
  assert.ok(Math.abs(r.dir.x - 1) < 1e-9)
  assert.ok(Math.abs(r.rise - 3 * Math.tan((20 * Math.PI) / 180)) < 1e-9)
  assert.ok(Math.abs(heightAt(r, { x: 5, y: 3 }) - (3 + r.rise)) < 1e-9)
  assert.ok(Math.abs(heightAt(r, { x: 5, y: 0 }) - 3) < 1e-9)
  assert.ok(Math.abs(heightAt(r, { x: 5, y: 6 }) - 3) < 1e-9)
})

test('only the south slope takes panels, and nothing straddles the ridge', () => {
  const r = makeRoof(house, opts)
  assert.equal(roofAllows(r, quad(5, 4.5)), true)
  assert.equal(roofAllows(r, quad(5, 1.5)), false)
  assert.equal(roofAllows(r, quad(5, 3)), false)
  const both = makeRoof(house, { ...opts, southOnly: false })
  assert.equal(roofAllows(both, quad(5, 1.5)), true)
})

test('slope is clamped to 10 to 40 degrees', () => {
  assert.equal(makeRoof(house, { ...opts, slopeDeg: 80 }).slopeDeg, 40)
  assert.equal(makeRoof(house, { ...opts, slopeDeg: 2 }).slopeDeg, 10)
})

test('squash shortens a panel across the ridge by cos(slope) and keeps its length along it', () => {
  const r = makeRoof(house, opts)
  const q = squashToSlope(r, quad(5, 4.5))
  const k = Math.cos((20 * Math.PI) / 180)
  assert.ok(Math.abs(q[2].y - q[1].y - k * 1) < 1e-9)
  assert.ok(Math.abs(q[1].x - q[0].x - 2) < 1e-9)
})
