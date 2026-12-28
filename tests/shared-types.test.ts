// What a pack and a city's settings may say since Baku: where the sea is, how far a grade can be trusted, who said each fact, what silence means, which cities are hidden.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Vec } from '../src/geo/coords.ts'
import { CITIES, type CitySettings, type FactKind, HOME, listed } from '../src/world/cities.ts'
import { type City, openCity } from '../src/world/city.ts'
import { evidence, gradeKnown, sourceOf } from '../src/world/evidence.ts'
import { LaneGraph } from '../src/world/graph.ts'
import { Ground, type Sea } from '../src/world/ground.ts'
import { PACK_VERSION, type PackCity, type PackEdge, packGrids, type PackInfo, type PackStreets } from '../src/world/pack.ts'
import * as home from './load.ts'
import { saskatoon } from './load.ts'

const square = (x: number, y: number, r: number): Vec[] => [[x - r, y - r], [x + r, y - r], [x + r, y + r], [x - r, y + r]]
/** Four hundred metres of flat ground at one height, with its corner at -200, -200. */
const G = { x: -200, y: -200, step: 2, nx: 201, ny: 201 }, flat = (z: number) => new Int16Array(G.nx * G.ny).fill(Math.round(z * 100))
const settings = (more: Partial<CitySettings> = {}): CitySettings => ({ ...CITIES[0], ...more })
const street = (a: number, b: number, pts: Vec[]): PackEdge => ({ a, b, way: 1, name: `S${a}${b}`, kind: 'street', cls: 'residential', pts, fwd: 1, back: 1, mid: 0, busF: 0, busB: 0, lanesKnown: true, oneway: false, bikeBack: false, bikeOk: true, bikeLeft: false, parkL: false, parkR: false, roomL: 20, roomR: 20, bridge: false, crossF: false, crossB: false })
/** Three streets that meet at 0, 0, with no sign anywhere. */
const three: PackStreets = { nodes: [[0, 0], [100, 0], [-100, 0], [0, 100]], edges: [street(0, 1, [[0, 0], [100, 0]]), street(0, 2, [[0, 0], [-100, 0]]), street(3, 0, [[0, 100], [0, 0]])], tracks: [], areas: [], walks: [], places: [] }
const none: PackCity = { bike: {}, speed: {}, signals: [], stops: [], bans: [], crosswalks: [], treeShapes: {}, species: [], dates: { parkTrees: '', bikeways: '', speeds: '', stops: '', signals: '', buildings: '' } }

test('without a mapped shore the sea is the ground lower than the city says, and a city with neither has no sea', () => {
  const at = (z: number, sea?: Sea) => new Ground([{ z: flat(z), g: G }], 0, [], undefined, sea).isSea(0, 0)
  assert.ok(at(0.5, { below: 0.7 })); assert.ok(!at(0.7, { below: 0.7 })); assert.ok(!at(-20))
  // What an opened pack makes of it: at sea level low ground is drawn as the sea, and stops a rider only where the pack says so.
  const open = (more: Partial<PackInfo>, height = 0.5) => openCity({ version: PACK_VERSION, id: HOME, ground: [G], ...more } as PackInfo, three, none, packGrids([{ z: flat(height), nx: G.nx }]).buffer as ArrayBuffer, new ArrayBuffer(0)).ground
  assert.ok(open({ sea: true }).isSea(0, 0)); assert.equal(open({ sea: true }).sea(0, 0), null); assert.ok(open({}).isSea(0, 0)); assert.equal(open({}).sea(0, 0), false); assert.ok(!open({ base: 450 }).isSea(0, 0)); assert.equal(open({ sea: true }, 0.8).sea(0, 0), false)
})
test('with a mapped shore the sea is what lies inside it, whatever the height', () => {
  const low = new Ground([{ z: flat(-20), g: G }], 0, [], undefined, { rings: [square(1000, 0, 900), square(1000, 0, 100)], level: -28 })
  assert.ok(!low.isSea(0, 0), 'land at -20 m is land'); assert.ok(low.isSea(150, 10), 'the bay is sea'); assert.ok(!low.isSea(1000, 0), 'an island is land'); assert.ok(low.isSea(1500, -700))
  for (const z of [-28, 0, 40]) { assert.ok(low.isSea(1500, 0, z), 'beyond the grid too'); assert.ok(!low.isSea(3000, 0, z)) }
  assert.ok(!low.isSea(0, 0, NaN))
})
test('an opened pack takes its mapped shore over the height rule of the settings', () => {
  const info = { version: PACK_VERSION, id: HOME, ground: [G], far: { x: -3000, y: -3000, stepX: 60, stepY: 60, nx: 101, ny: 101 }, sea: { level: -28, source: 'made up', date: '2015' } } as PackInfo, open = (s: PackStreets) => openCity(info, s, none, packGrids([{ z: flat(-20), nx: G.nx }]).buffer as ArrayBuffer, new Int16Array(101 * 101).fill(-2000).buffer as ArrayBuffer).ground
  assert.ok(open(three).isSea(0, 0), 'the height rule'); const g = open({ ...three, sea: [square(1000, 0, 900)] })
  assert.ok(!g.isSea(0, 0)); assert.ok(g.isSea(500, 0)); assert.deepEqual(g.shore && 'level' in g.shore && g.shore.level, -28)
  // Nobody rides into it: near the shore there is a dry place to go back to, farther out there is none, and a pier or a bridge above the water is not in it.
  assert.equal(g.sea(0, 0), false); const dry = g.sea(102, 0) as Vec; assert.ok(Math.abs(dry[0] - 99.9) < 0.01 && !g.isSea(...dry), `${dry}`); assert.equal(g.sea(500, 0), null)
})
test('a grade is measured, an estimate with a band, or not known, and a gap in the list is never taken for measured', () => {
  const rough = settings({ facts: { ...CITIES[0].facts, ground: { name: 'x', kind: 'model', date: '2015', silence: 'unknown' } } }), city = (s: CitySettings, grades?: PackCity['grades']) => ({ settings: s, data: { ...none, grades } }) as City
  assert.deepEqual(gradeKnown(city(settings()), 0), { how: 'measured' }); assert.deepEqual(gradeKnown(city(settings())), { how: 'measured' })
  const est = city(rough, { 0: 0.02, 1: 0 }); assert.deepEqual(gradeKnown(est, 0), { how: 'estimate', band: 0.02 }); assert.deepEqual(gradeKnown(est, 1), { how: 'estimate', band: 0 })
  assert.deepEqual(gradeKnown(est, 2), { how: 'unknown' }); assert.deepEqual(gradeKnown(est), { how: 'unknown' }); assert.deepEqual(gradeKnown(city(rough), 0), { how: 'unknown' })
})
test('where silence means not known, every end without a sign says so', () => {
  const ends = (silence: 'none' | 'unlisted' | 'unknown', stops: PackCity['stops'] = []) => new LaneGraph(three, { ...none, stops }, { units: 'km/h', speed: 37, facts: { ...CITIES[0].facts, signs: { name: 'OpenStreetMap', kind: 'map', silence } } }).junctions.filter((j) => j.approaches.length > 2).flatMap((j) => j.approaches)
  assert.equal(ends('unknown').length, 3); assert.ok(ends('unknown').every((a) => a.unsure && a.control === 'none')); assert.ok(ends('unlisted').every((a) => !a.unsure))
  const one = ends('unknown', [{ node: 0, edge: 2 }]); assert.equal(one.filter((a) => a.unsure).length, 2); assert.equal(one.find((a) => a.edge === 2)!.control, 'stop')
})
test('a sign or a limit from the map is called mapped, never a city record', () => {
  const map = { name: 'OpenStreetMap', kind: 'map', silence: 'unknown' } as const, s = settings({ facts: { ...CITIES[0].facts, bikeways: map, speeds: map, signals: map, signs: map } }), data: PackCity = { ...none, speed: { 2: { mph: 37, assumedDefault: false, date: '2026-12-27' } }, stops: [{ node: 0, edge: 2 }] }
  const graph = new LaneGraph(three, data, s), city = { settings: s, data, graph, info: { sources: { streets: { taken: '2026-12-27' } } } } as unknown as City
  for (const e of graph.edges) for (const f of evidence(city, e, 1)) { assert.notEqual(f.how, 'recorded', f.what); if (f.how === 'mapped') assert.ok(f.source === 'OpenStreetMap' && f.date, f.what) }
})
test('both cities name a source and a date for every kind of fact, and say what they said before', { skip: home.skip || saskatoon.skip }, () => {
  for (const c of [home.load(), saskatoon.load()]) {
    for (const k of Object.keys(c.settings.facts) as FactKind[]) { const s = sourceOf(c, k); assert.ok(s.name && /^\d{4}/.test(s.date), `${c.info.id} ${k}: ${s.name}, ${s.date}`) }
    const { facts } = c.settings
    assert.deepEqual([facts.signs.name, facts.ground.name, facts.bikeways.kind], c.info.id === HOME ? ['DataSF', 'USGS', 'city record'] : ['City of Saskatoon', 'Natural Resources Canada', 'map'])
    assert.equal(c.graph.complete, facts.signs.silence === 'none', 'one meaning of a missing sign'); assert.deepEqual(gradeKnown(c, 0), { how: 'measured' })
  }
})
test('a hidden city is not offered, unless it is the one that is open', () => {
  assert.deepEqual(listed().map((c) => c.id), ['sf-wiggle', 'saskatoon', 'new-york', 'baku'])
  CITIES.push(settings({ id: 'hidden', hidden: true }))
  try { assert.ok(!listed(HOME).some((c) => c.id === 'hidden')); assert.ok(listed('hidden').some((c) => c.id === 'hidden')) } finally { CITIES.pop() }
})
