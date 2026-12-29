// Sights with a model of their own, in every city: each stands where the records say, as high as they say, and no plain block is left round it. BUG-50.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import * as THREE from 'three/webgpu'
import { gunzipSync } from 'node:zlib'
import { dist, inside } from '../src/geo/polyline.ts'
import { filling, FROM_FINE, openOverview } from '../src/world/overview.ts'
import { roofOf } from '../src/world/fronts.ts'
import { MODELS, monuments } from '../src/render/monuments.ts'
import { LANDMARKS } from '../src/render/landmarks.ts'
import { load, newYork, pack, saskatoon, skip } from './load.ts'

const baku = pack('baku')
const CITIES = [['sf-wiggle', load, skip, 29], ['new-york', newYork.load, newYork.skip, 9], ['saskatoon', saskatoon.load, saskatoon.skip, 14], ['baku', baku.load, baku.skip, 4]] as const
/** Heights of tips that the pack does not hold, metres: published, and for the last three as the laser survey of downtown of 2023 saw them, whose thin spires the pack leaves out; its record of the ballpark, of 2010, has a point 18 m over the lights. */
const TIPS: Record<string, number> = { 'st-mary': 87.4, coit: 64, sutro: 298, 'one-wtc': 541, 'empire-state': 443, chrysler: 319, woolworth: 241, liberty: 93, 'peter-paul': 60, grace: 75, 'oracle-park': 56 }
for (const [id, open, left, many] of CITIES) test(`${id}: every sight on the list has its own model, in its place and at its height, and no plain block from afar`, { skip: left }, () => {
  const city = open(), marks = (city.streets.landmarks ?? []).filter((l) => l.kind === 'building' || l.kind === 'tower'), { meshes, skip: gone, outlines } = monuments(city)
  assert.equal(marks.length, many)
  let triangles = 0
  for (const l of marks) {
    const mine = meshes.filter((m) => m.name === l.name); assert.ok(mine.length, `${l.name} has no model`); if (l.building !== undefined) assert.ok(gone.has(l.building), l.name)
    for (const b of l.also ?? []) assert.ok(gone.has(b.building), l.name)
    if (l.kind !== 'building') continue
    const box = new THREE.Box3(); for (const m of mine) { m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox!.clone().applyMatrix4(m.matrix); assert.ok([...b.min.toArray(), ...b.max.toArray()].every(Number.isFinite), l.name); box.union(b); triangles += m.geometry.index ? m.geometry.index.count / 3 : m.geometry.attributes.position.count / 3 }
    const xs = l.pts.map((p) => p[0]), ys = l.pts.map((p) => p[1]), near = (a: number, b: number, by: number, what: string) => assert.ok(Math.abs(a - b) <= by, `${l.name}, ${what}: ${a.toFixed(1)}, on record ${b.toFixed(1)}`)
    near((box.min.x + box.max.x) / 2, (Math.min(...xs) + Math.max(...xs)) / 2, 9, 'middle'); near((box.min.z + box.max.z) / -2, (Math.min(...ys) + Math.max(...ys)) / 2, 9, 'middle')
    const { low, top } = roofOf(city.ground, l.pts, l.h), high = TIPS[l.id] ? low + TIPS[l.id] : top + (l.top ?? l.h) - l.h
    if (MODELS[l.id]) near(box.max.y, high, l.id === 'conservatory' ? 18 : 11, 'top'); else assert.ok(LANDMARKS[l.id])
  }
  assert.ok(triangles <= 90_000, `${triangles} triangles`)
  const raw = readFileSync(new URL(`../data/packs/${id}/overview.bin`, import.meta.url)), file = raw[0] === 0x1f && raw[1] === 0x8b ? gunzipSync(raw) : raw, far = openOverview(new Uint8Array(file).buffer), out = filling(far, outlines)
  // No part of a modelled building is left, and nothing beside one is taken.
  for (const l of marks) {
    let mine = 0; const beside = (p: [number, number]) => l.pts.some((q) => dist(p, q) < 1.5)
    for (let b = 0, from = 0; b < far.count; from += far.corners[b++]) {
      const ring = Array.from({ length: far.corners[b] }, (_, i): [number, number] => [far.x[from + i] * FROM_FINE, far.y[from + i] * FROM_FINE]), c: [number, number] = [ring.reduce((t, p) => t + p[0], 0) / ring.length, ring.reduce((t, p) => t + p[1], 0) / ring.length]
      if (dist(c, l.pts[0]) > 300) continue
      const within = ring.every((p) => inside(p, l.pts)); if (out.has(b) && (within || ring.every((p) => beside(p) || inside(p, l.pts)))) mine++; if (within) assert.ok(out.has(b), `${l.name}: a block is left`)
    }
    // A sign on a roof, and a building the pack left out for the path under it, have no block of their own.
    if (l.building !== undefined) assert.ok(mine > 0, `${l.name}: its block was not found`)
  }
  assert.ok(out.size < 200, `${out.size}`)
})
// BUG-52: the tower was a pit in the survey of 2019 and is missing in that of 2021, so it stood one storey high.
test('saskatoon: a building newer than both surveys has the height on the map, and says so', { skip: saskatoon.skip }, () => {
  const marks = saskatoon.load().streets.landmarks!, tower = marks.find((l) => l.id === 'nutrien')!, east = marks.find((l) => l.id === 'river-landing-east')!, all = saskatoon.everything().buildings
  assert.equal(tower.h, 88.5); assert.equal(tower.how, 'mapped'); assert.equal(all.find((b) => b.id === tower.building)!.h, 88.5)
  // Its neighbour was surveyed, under cranes: their tips are not its roof.
  assert.equal(east.how, undefined); assert.equal(east.top, undefined); assert.ok(east.h > 50 && east.h < 60, `${east.h}`)
})
