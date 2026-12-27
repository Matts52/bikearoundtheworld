// Parks: trees from the laser survey, and what the map says stands beside them.
import assert from 'node:assert/strict'
import { onMap } from '../src/world/area.ts'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import type { Canopy } from '../pipeline/canopy.ts'
import { areaKind, findTrees, type ParkRecord, plant, REACH, readParks } from '../pipeline/parks.ts'
import { ELSEWHERE, PLANTING } from '../pipeline/planting.ts'
import { projection, type Vec } from '../src/geo/coords.ts'
import { dist, Grid, inside, Line } from '../src/geo/polyline.ts'
import type { Area, TreeKind } from '../src/world/pack.ts'
import { type Standing, standing } from '../src/world/standing.ts'
import { everything, load, skip } from './load.ts'

const { toLocal } = projection({ lon: -122.433, lat: 37.769 }), pt = (c: number[]): Vec => toLocal(c[0], c[1])
const anywhere: Standing = { clear: () => true, aside: () => true, open: () => true, nudge: (p) => p }
const records: ParkRecord[] = JSON.parse(readFileSync(new URL('fixtures/parks.json', import.meta.url), 'utf8')).elements
const around = (at: Vec, r: number, kind: Area['kind'] = 'park', name = ''): Area => ({ kind, name, ring: [[at[0] - r, at[1] - r], [at[0] + r, at[1] - r], [at[0] + r, at[1] + r], [at[0] - r, at[1] + r]] })
const OSM = new URL('../data/raw/sf/osm.json', import.meta.url), OSM_DOWNTOWN = new URL('../data/raw/sf/osm-downtown.json', import.meta.url), RAW = new URL('../data/raw/sf/parks.json', import.meta.url)

/** A made-up survey, 80 m square: height above flat ground at each square metre. */
const survey = (height: (x: number, y: number) => number): Canopy => { const z = new Int16Array(6400); for (let j = 0; j < 80; j++) for (let i = 0; i < 80; i++) z[j * 80 + i] = Math.round(height(i + 0.5, j + 0.5) * 100); return { x: 0, y: 0, nx: 80, ny: 80, z, observed: ['', ''] } }
const cone = (x: number, y: number, cx: number, cy: number, h: number, r: number) => Math.max(0, h * (1 - (Math.hypot(x - cx, y - cy) / r) * 0.6) * (Math.hypot(x - cx, y - cy) < r ? 1 : 0))
const field = [around([40, 40], 34)]

test('K-1: separate crowns become separate trees with their own height and width; poles do not', () => {
  const trees = findTrees(survey((x, y) => Math.max(cone(x, y, 20.5, 20.5, 20, 6), cone(x, y, 50.5, 45.5, 8, 3), Math.hypot(x - 60.5, y - 20.5) < 0.6 ? 11 : 0)), () => 0, field, [])
  assert.equal(trees.length, 2)
  const [big, small] = trees.sort((a, b) => b.h - a.h)
  assert.ok(dist(big.p, [20.5, 20.5]) < 1 && Math.abs(big.h - 20) < 1 && Math.abs(big.r - 6) < 1, JSON.stringify(big))
  assert.ok(dist(small.p, [50.5, 45.5]) < 1 && Math.abs(small.h - 8) < 1 && Math.abs(small.r - 3) < 1, JSON.stringify(small))
})
test('a roof is not a tree, and a square the survey missed is not a pit', () => {
  const roof = { ring: [[10, 10], [30, 10], [30, 30], [10, 30]] as Vec[] }, seen = survey((x, y) => (x > 10 && x < 30 && y > 10 && y < 30 ? 9 : 0))
  assert.equal(findTrees(seen, () => 0, field, [roof]).length, 0)
  seen.z.fill(-32768); assert.equal(findTrees(seen, () => 0, field, []).length, 0)
})
test('K-3: kinds follow the park and the height, the same every time; the city\'s own trees are not doubled', () => {
  const found = Array.from({ length: 60 }, (_, i) => ({ p: [i * 12, 0] as Vec, h: 5 + (i % 3) * 10, r: 3 })), one = (name: string, city: [number, number, number, number][] = []) => plant(found, [{ ...around([360, 0], 400), name }], city, anywhere).trees
  for (const [name, mix] of [...Object.entries(PLANTING), ['Nowhere we know', ELSEWHERE]] as const) for (const [, , h, , kind] of one(name)) assert.ok(kind in (h > 16 ? mix.tall : h > 8 ? mix.middle : mix.low), `${kind} of ${h} m in ${name}`)
  assert.deepEqual(one('Panhandle'), one('Panhandle')); assert.equal(one('Panhandle', [[1, 1, 10, 0]]).length, 59)
  for (const [name, mix] of Object.entries(PLANTING)) { assert.match(mix.source, /^https:/, name); assert.ok(mix.says, name) }
  for (const name of ['Panhandle', 'Buena Vista Park', 'Alamo Square', 'Duboce Park', 'Mission Dolores Park', 'Corona Heights Park']) assert.ok(name in PLANTING, name)
  // A lamp the map knows about is not planted, and a tree it calls broadleaved is not a palm.
  const palms = [{ p: [0, 0] as Vec, h: 12, r: 2 }], in_ = [{ ...around([0, 0], 50), name: 'Mission Dolores Park' }]
  assert.equal(plant(palms, in_, [], anywhere, [[1, 0]]).trees.length, 0); assert.notEqual(plant(palms, in_, [], anywhere, [], [[1, 0]]).trees[0][4], 'palm')
})
test('real map records become things and barriers; broken ones are left out and counted', () => {
  const bench = records.find((r) => r.tags?.amenity === 'bench')!, at = pt([bench.lon!, bench.lat!]), here = [around(at, 60)], read = (list: ParkRecord[]) => readParks(list, pt, () => true, here, anywhere)
  assert.deepEqual(read([bench]).things.map((t) => t.kind), ['bench'])
  const lost = { ...bench, id: 1, lat: undefined, lon: undefined }, away = { ...bench, id: 2, lat: bench.lat! + 0.01 }, { things, left } = read([bench, lost, away])
  assert.equal(things.length, 1); assert.equal(left['no position'], 1); assert.equal(left['not in a park'], 1)
  const statue = records.find((r) => r.tags?.memorial === 'statue')!, fence = records.find((r) => r.tags?.barrier === 'fence')!, all = readParks([statue, fence], pt, () => true, [around([0, 0], 3000)], anywhere)
  assert.equal(all.things[0].kind, 'statue'); assert.equal(all.barriers[0].kind, 'fence'); assert.ok(all.barriers[0].high > 0)
  assert.equal(read([{ ...bench, tags: { ...bench.tags, location: 'roof' } }]).things.length, 0)
  assert.equal(areaKind({ leisure: 'dog_park' }), 'dog'); assert.equal(areaKind({ natural: 'wood', leisure: 'park' }), 'wood'); assert.equal(areaKind({ leisure: 'stadium' }), null)
})
test('K-1: trees stand where OpenStreetMap maps them one by one', { skip: skip || (!existsSync(RAW) && 'no map download') }, () => {
  const c = load(), stood = everything(), local = projection(c.info.origin).toLocal, all: Vec[] = JSON.parse(readFileSync(RAW, 'utf8')).elements.filter((e: ParkRecord) => e.type === 'node' && e.tags?.natural === 'tree').map((e: ParkRecord) => local(e.lon!, e.lat!))
  /** Pairs each mapped tree with one of ours, nearest first, so that one tree cannot stand for several. */
  const share = (mapped: Vec[], ours: Vec[]) => {
    const pairs = mapped.flatMap((p, i) => ours.map((q, j) => ({ i, j, d: dist(p, q) }))).filter((o) => o.d < 5).sort((a, b) => a.d - b.d), a = new Set<number>(), b = new Set<number>()
    for (const o of pairs) if (!a.has(o.i) && !b.has(o.j)) { a.add(o.i); b.add(o.j) }
    return a.size / mapped.length
  }
  for (const name of ['Alamo Square', 'Duboce Park']) {
    const ring = c.streets.areas.find((a) => a.name === name)!.ring, mapped = all.filter((p) => inside(p, ring)), ours = stood.parkTrees.filter((t) => t[4] !== 'boulder').map((t): Vec => [t[0], t[1]])
    // The same trees moved 15 m aside: what chance alone would give.
    const met = share(mapped, ours), chance = [[15, 0], [-15, 0], [0, 15], [0, -15]].reduce((s, [x, y]) => s + share(mapped.map((p): Vec => [p[0] + x, p[1] + y]), ours) / 4, 0)
    console.log(`${name}: ${Math.round(met * 100)}% of ${mapped.length} mapped trees have their own tree of ours within 5 m; by chance ${Math.round(chance * 100)}%`)
    assert.ok(mapped.length > 15 && met >= 0.7 && met > chance + 0.25, `${name}: ${met}, by chance ${chance}`)
  }
})
test('K-2: nothing in a park stands where a bike may ride, nor on a walk', { skip }, () => {
  const c = load(), stood = everything(), stand = standing(c.graph, c.streets, stood.buildings)
  assert.ok(stood.parkTrees.length > 1500); const stones = stood.things.filter((t) => t.kind === 'stone')
  assert.equal(Math.max(...stones.map((a) => stones.filter((b) => dist(a.p, b.p) < 60).length)), 15, 'the columns of the Pink Triangle Memorial')
  for (const t of stood.parkTrees) assert.ok(stand.open([t[0], t[1]], 0.8), `${t[4]} at ${t[0]}, ${t[1]}`)
  for (const t of stood.things) assert.ok((t.kind === 'stone' ? stand.clear : stand.aside)(t.p, REACH[t.kind] - 0.05), `${t.kind} at ${t.p}`)
  for (const b of stood.barriers) { const l = new Line(b.pts); for (let s = 0; s <= l.length; s += 0.25) assert.ok(stand.clear(l.place(s).p, 0.15), `${b.kind} at ${l.place(s).p}`) }
})
test('K-2 again, against the raw map and not our own idea of what is clear', { skip: skip || (!existsSync(OSM) && 'no map download') }, () => {
  const c = load(), stood = everything(), local = projection(c.info.origin).toLocal, ways = new Grid<Line>(25)
  for (const e of [OSM, OSM_DOWNTOWN].filter((f) => existsSync(f)).flatMap((f) => JSON.parse(readFileSync(f, 'utf8')).elements as ParkRecord[])) {
    const t = e.tags ?? {}
    if (e.type !== 'way' || !e.geometry || !t.highway || /^(motorway|motorway_link|corridor|proposed|construction|elevator)$/.test(t.highway) || t.area === 'yes' || Number(t.layer) < 0 || t.tunnel || t.indoor === 'yes') continue
    const pts = e.geometry.filter((q) => q !== null).map((q) => local(q.lon, q.lat)); if (pts.length < 2) continue
    const l = new Line(pts); for (let i = 1; i < pts.length; i++) ways.add(l, Math.min(pts[i - 1][0], pts[i][0]), Math.min(pts[i - 1][1], pts[i][1]), Math.max(pts[i - 1][0], pts[i][0]), Math.max(pts[i - 1][1], pts[i][1]))
  }
  const gap = (p: Vec) => Math.min(...[...ways.around(p, 3)].map((l) => l.nearest(p).d)), bad: string[] = []
  const look = (what: string, p: Vec, least: number) => { if (onMap(c.info, p) && gap(p) < least) bad.push(`${what} ${gap(p).toFixed(2)} m from a way at ${p.map(Math.round)}`) }
  for (const t of stood.parkTrees) look(t[4], [t[0], t[1]], 1.2)
  for (const t of stood.things) look(t.kind, t.p, 1)
  for (const w of stood.barriers) { const l = new Line(w.pts); for (let s = 0; s <= l.length; s += 0.5) look(w.kind, l.place(s).p, 0.9) }
  assert.deepEqual(bad, [])
})
test('park trees are as tall as the survey says, and carry its date', { skip }, () => {
  const c = load(), stood = everything(), ring = c.streets.areas.find((a) => a.name === 'Panhandle')!.ring, h = stood.parkTrees.filter((t) => inside([t[0], t[1]], ring)).map((t) => t[2]).sort((a, b) => a - b)
  assert.ok(h[h.length >> 1] > 15 && h[h.length - 1] < 50, `middle ${h[h.length >> 1]}, tallest ${h[h.length - 1]}`)
  assert.match(c.data.dates.parkTrees, /^2023-/); assert.ok(c.info.sources.parkTrees.licence)
  const kinds = new Set<TreeKind>(stood.parkTrees.map((t) => t[4])); for (const k of ['palm', 'cypress', 'eucalyptus', 'oak'] as const) assert.ok(kinds.has(k), k)
})
test('an island in a lake is land: trees stand on it, and none in the water around it', { skip }, () => {
  const { areas } = load().streets, at = areas.findIndex((a) => a.kind === 'water'), last = (p: Vec) => areas.slice(at).findLast((a) => inside(p, a.ring))
  const trees = everything().parkTrees.map((t): Vec => [t[0], t[1]]), on = trees.map(last)
  assert.ok(on.filter((a) => a && a.kind !== 'water').length > 200, `${on.filter((a) => a && a.kind !== 'water').length} trees on islands`)
  assert.equal(on.filter((a) => a?.kind === 'water').length, 0)
})
