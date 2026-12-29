// Sights with a model of their own, in every city: each stands where the records say, as high as they say, and no plain block is left round it. BUG-50.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import * as THREE from 'three/webgpu'
import { gunzipSync } from 'node:zlib'
import type { Vec } from '../src/geo/coords.ts'
import { dist, inside, Line } from '../src/geo/polyline.ts'
import { archOf } from '../src/world/bridge-arch.ts'
import { masonryOf } from '../src/world/masonry.ts'
import { Solid } from '../src/world/solid.ts'
import { filling, FROM_FINE, openOverview } from '../src/world/overview.ts'
import { roofOf } from '../src/world/fronts.ts'
import { elsewhere, lateSights, MODELS, monuments, sights } from '../src/render/monuments.ts'
import { LANDMARKS } from '../src/render/landmarks.ts'
import { load, newYork, pack, saskatoon, skip } from './load.ts'

const baku = pack('baku')
const CITIES = [['sf-wiggle', load, skip, 29], ['new-york', newYork.load, newYork.skip, 23], ['saskatoon', saskatoon.load, saskatoon.skip, 14], ['baku', baku.load, baku.skip, 15]] as const
/** Published heights of tips that no roof survey holds, metres. */
const TIPS: Record<string, number> = { 'st-mary': 87.4, coit: 64, sutro: 298, 'one-wtc': 541, 'empire-state': 443, chrysler: 319, woolworth: 241, liberty: 93,
  // Judged from photos in the models themselves, as each says there: no record has them.
  domino: 80.2, jarmulowsky: 59.1, grace: 57, 'government-house': 52.6, juma: 24, philharmonic: 32.7, 'taza-pir': 29.7, 'four-seasons': 46.9,
  // As the laser survey of downtown of 2023 saw them, whose thin spires the pack leaves out; its record of the ballpark, of 2010, has a point 18 m over the lights.
  'peter-paul': 60, 'grace-cathedral': 75, 'oracle-park': 56 }
for (const [id, open, left, many] of CITIES) test(`${id}: every sight on the list has its own model, in its place and at its height, and no plain block from afar`, { skip: left }, () => {
  const city = open(), marks = (city.streets.landmarks ?? []).filter((l) => l.kind === 'building' || l.kind === 'tower'), { meshes, skip: gone, outlines } = monuments(city)
  assert.equal(marks.length, many)
  let triangles = 0
  for (const l of marks) {
    const mine = meshes.filter((m) => m.name === l.name); assert.ok(mine.length, `${l.name} has no model`); if (l.building !== undefined) assert.ok(gone.has(l.building), l.name)
    for (const b of l.also ?? []) assert.ok(gone.has(b.building), l.name)
    if (l.kind !== 'building') continue
    const box = new THREE.Box3(); for (const m of mine) { m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox!.clone().applyMatrix4(m.matrix); assert.ok([...b.min.toArray(), ...b.max.toArray()].every(Number.isFinite), l.name); box.union(b); triangles += m.geometry.index ? m.geometry.index.count / 3 : m.geometry.attributes.position.count / 3 }
    const all = [l.pts, ...(l.also ?? []).map((o) => o.pts)].flat(), xs = all.map((p) => p[0]), ys = all.map((p) => p[1]), near = (a: number, b: number, by: number, what: string) => assert.ok(Math.abs(a - b) <= by, `${l.name}, ${what}: ${a.toFixed(1)}, on record ${b.toFixed(1)}`)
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
/** Runs a loading step to its end. */
const done = <T>(work: Generator<void, T>): T => { for (;;) { const step = work.next(); if (step.done) return step.value } }
test('sights that are seen only from near come with their tile, once, and leave no plain house there', { skip: newYork.skip || baku.skip || skip || saskatoon.skip }, () => {
  for (const [open, tiles, some] of [[newYork.load, newYork.everything, 'jarmulowsky'], [baku.load, baku.everything, 'juma'], [load, undefined, 'dutch-windmill'], [saskatoon.load, saskatoon.everything, 'knox']] as const) {
    const city = open(), { meshes, skip: gone, late } = done(sights(city)), whole = monuments(city), names: string[] = [], list = [...late.values()].flat(), have = new Set(city.info.tiles.have)
    assert.ok(list.some((l) => l.id === some)); for (const key of late.keys()) assert.ok(have.has(key), `${key} is no tile of the pack`)
    for (const l of list) for (const b of [l, ...(l.also ?? [])]) if (b.building !== undefined) assert.ok(gone.has(b.building), l.name)
    for (const [key, own] of late) { const made = done(lateSights(city, own)); names.push(...new Set(made.map((m) => m.name))); assert.ok(made.length <= 12, `${key}: ${made.length} meshes`) }
    if (tiles) { const { buildings } = tiles(), out = elsewhere(city, buildings, gone); for (const l of list) if (l.building !== undefined) assert.ok(out.has(l.building), l.name) }
    assert.deepEqual(names.sort(), list.map((l) => l.name).sort()); assert.equal(meshes.filter((m) => names.includes(m.name)).length, 0); assert.equal(new Set([...meshes.map((m) => m.name), ...names]).size, new Set(whole.meshes.map((m) => m.name)).size)
  }
})
test('one rides through the arch of the Manhattan Bridge and between its columns, and not through the stones', { skip: newYork.skip }, () => {
  const city = newYork.load(), l = city.streets.landmarks!.find((o) => o.id === 'bridge-arch')!, { put, arms, solid } = archOf(l.pts), s = new Solid(city.graph, city.info.tiles.size, 0, undefined, [], masonryOf(city)); for (const key of city.info.tiles.have) s.open(key, { buildings: newYork.tile(key).buildings.filter((b) => dist(b.ring[0], l.pts[0]) < 60), trees: [] })
  assert.equal(solid.length, 18); assert.ok(masonryOf(city)!.replaces(l.pts))
  for (const x of [-4.4, 0, 4.4]) for (let y = -6; y <= 40; y += 0.25) assert.ok(!s.push(put([x, y]), 0.6), `${x}, ${y}`)
  for (const { at, side } of arms) for (let i = 1; i < at.length; i++) { const p: Vec = [(at[i].p[0] + at[i - 1].p[0]) / 2, (at[i].p[1] + at[i - 1].p[1]) / 2], u = at[i].u; for (let d = -4; d <= 4; d += 0.25) assert.ok(!s.push(put([p[0] - u[1] * d, p[1] + u[0] * d]), 0.6), `gap ${i} on side ${side}`) }
  for (const x of [-8, 8]) assert.ok(s.push(put([x, 0.3]), 0.6)); for (const { at } of arms) for (const { p } of at) assert.ok(s.push(put([p[0] + 0.5, p[1]]), 0.6))
  // Its plan is that of the map: the piers and columns lie on the outline there.
  for (const r of solid) for (const p of r) { const q = put(p); assert.ok(inside(q, l.pts) || new Line([...l.pts, l.pts[0]]).nearest(q).d < 1.6, `${p}`) }
})
test('the palace of the Shirvanshahs neither floats nor sinks: each of its parts goes into the ground at its foot, and its walls show', { skip: baku.skip }, () => {
  const city = baku.load(), l = city.streets.landmarks!.find((o) => o.id === 'shirvanshahs')!, spots = monuments(city).meshes.filter((m) => m.name === l.name).flatMap((m) => { const a = m.geometry.attributes.position; return Array.from({ length: a.count }, (_, i) => [a.getX(i), -a.getZ(i), a.getY(i)]) })
  assert.equal(l.also?.length, 5)
  for (const pts of [l.pts, ...l.also!.map((o) => o.pts)]) {
    const grounds = pts.map((p) => city.ground.height(...p)), own = spots.filter((p) => pts.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.3)).map((p) => p[2])
    assert.ok(own.length && Math.min(...own) < Math.min(...grounds) - 0.3, 'floats'); assert.ok(Math.max(...own) > Math.max(...grounds) + 0.5, `sinks: ${Math.max(...own)} against ${Math.max(...grounds)}`)
  }
})
test('FRQ-68: the sky shows through the arch of the Crescent Hotel, its points reach the ground, and its foot stops the bike', { skip: baku.skip }, () => {
  const city = baku.load(), l = city.streets.landmarks!.find((o) => o.id === 'crescent')!, meshes = monuments(city).meshes.filter((m) => m.name === l.name), mid: Vec = [0, 1].map((k) => l.pts.reduce((t, p) => t + p[k], 0) / l.pts.length) as Vec, [a, b] = [...l.pts.map((p, i): [Vec, Vec] => [p, l.pts[(i + 1) % l.pts.length]])].sort((p, q) => dist(...q) - dist(...p))[0], L = dist(a, b), u: Vec = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n: Vec = [-u[1], u[0]], low = roofOf(city.ground, l.pts, l.h).low
  assert.equal(l.h, 166); assert.equal(l.how, 'mapped'); assert.ok(meshes.length <= 3)
  let triangles = 0; for (const m of meshes) { triangles += m.geometry.index!.count / 3; m.geometry.computeBoundingSphere(); (m.material as THREE.Material).side = THREE.DoubleSide }
  assert.ok(triangles <= 6000, `${triangles}`)
  /** What a look across it meets, so many metres along from its middle and up from its ground. */
  const met = (along: number, up: number) => new THREE.Raycaster(new THREE.Vector3(mid[0] + u[0] * along + n[0] * 90, low + up, -(mid[1] + u[1] * along + n[1] * 90)), new THREE.Vector3(-n[0], 0, n[1])).intersectObjects(meshes).length
  for (const [x, z] of [[0, 40], [0, 100], [-38, 60], [38, 60]]) assert.equal(met(x, z), 0, `closed at ${x}, ${z}`)
  for (const [x, z] of [[0, 120], [0, 160], [-60, 60], [60, 60], [-80, 55], [80, 55], [0, 12]]) assert.ok(met(x, z) > 0, `open at ${x}, ${z}`)
  for (const [x, z] of [[-84, 130], [84, 130]]) assert.equal(met(x, z), 0, `not round at ${x}, ${z}`)
  const s = new Solid(city.graph, city.info.tiles.size, 0, undefined, [], masonryOf(city)); for (const key of city.info.tiles.have) s.open(key, { buildings: [], trees: [] })
  const at = (x: number, y: number): Vec => [mid[0] + u[0] * x + n[0] * y, mid[1] + u[1] * x + n[1] * y]
  for (const y of [-25, 25]) assert.ok(s.push(at(0, y), 0.6), `rides in at ${y}`); for (const y of [-29, 29]) assert.ok(!s.push(at(0, y), 0.6), `held off at ${y}`)
})
