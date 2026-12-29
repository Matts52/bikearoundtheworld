// Baku's own reading of the map, and the pack it makes. What the map does not say must stay unknown there. Nothing here says that the map is right about Baku.
import { wayThrough } from '../src/sim/way.ts'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { closedOn, closeRings, crossings, cutOut, giveHeights, missingLanes, openings, ramps, seaRings, STOREY, wider } from '../pipeline/baku.ts'
import { HEIGHTS, readCells } from '../pipeline/baku-ground.ts'
import { packWindow } from '../pipeline/canada.ts'
import { projection, type Vec } from '../src/geo/coords.ts'
import { area, dist, inside, Line } from '../src/geo/polyline.ts'
import type { Osm } from '../pipeline/frame.ts'
import { CITIES } from '../src/world/cities.ts'
import { LaneGraph } from '../src/world/graph.ts'
import type { PackCity, PackEdge, PackInfo, PackStreets } from '../src/world/pack.ts'
import { findPlaces } from '../src/world/places.ts'
import { pack } from './load.ts'

/** How high the sea stands, in a pack with a mapped shore. */
const seaOf = ({ sea }: PackInfo) => { assert.ok(typeof sea === 'object'); return sea }

// ---------- The rules, on made-up shapes
test('a map taken while the streets are closed for the race is refused, and on no other day', () => {
  for (const d of ['2027-09-17', '2027-09-24', '2027-09-27']) assert.match(closedOn(d) ?? '', /Grand Prix/, d)
  for (const d of ['2026-12-27', '2027-09-16', '2027-09-28']) assert.equal(closedOn(d), null, d)
})
test('pieces of an outline are joined whichever way they were drawn, and one that stays open is left out', () => {
  const { rings, open } = closeRings([[[0, 0], [10, 0]], [[10, 10], [10, 0]], [[10, 10], [0, 10], [0, 0]], [[50, 50], [60, 60]]])
  assert.equal(open, 1); assert.equal(rings.length, 1); assert.equal(Math.abs(area(rings[0])), 100)
})
test('the sea is closed along the edge of the box, on the right of the shore, with its islands', () => {
  const box: [number, number, number, number] = [-100, -100, 100, 100], island = { nodes: [7, 8, 9, 7], pts: [[50, -20], [60, -20], [55, -10], [50, -20]] as Vec[] }
  // A shore from south to north has land on its left, in the west, and the sea in the east. It comes in two pieces, the later one first.
  const rings = seaRings([{ nodes: [2, 3], pts: [[0, 0], [0, 150]] }, { nodes: [1, 2], pts: [[0, -150], [0, 0]] }, island], box), wet = (p: Vec) => rings.filter((r) => inside(p, r)).length % 2 === 1
  assert.equal(rings.length, 2); assert.ok(Math.abs(Math.abs(area(rings[0])) - 20000) < 1)
  assert.deepEqual(([[90, 90], [90, -90], [-50, 0], [55, -17]] as Vec[]).map(wet), [true, true, false, false])
  assert.throws(() => seaRings([{ nodes: [1, 2], pts: [[0, 0], [0, 150]] }], box), /starts inside/)
})
test('a height nobody mapped comes from known neighbours of a like size, and is unknown where there are too few', () => {
  const house = (id: string, x: number, h: number, size = 100) => ({ id, p: [x, 0] as Vec, size, ring: [] as Vec[], holes: [], h, how: h ? 'floors' as const : 'unknown' as 'floors' | 'unknown' | 'inferred' })
  const list = [house('a', 0, 3 * STOREY), house('b', 20, 4 * STOREY), house('c', 40, 5 * STOREY), house('tower', 30, 100, 5000), house('?', 30, 0), house('far', 900, 0)]
  giveHeights(list)
  assert.equal(list[4].how, 'inferred'); assert.ok(Math.abs(list[4].h - 4 * STOREY) < 0.01, 'the tower next door does not count')
  assert.equal(list[5].how, 'unknown'); assert.ok(list[5].h > 0, 'it still has a height to draw')
})
test('where a street crosses an outline is found once, even at a corner', () => {
  const ring: Vec[] = [[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]]
  assert.deepEqual(crossings(ring, [[5, -5], [5, 5]]), [5]); assert.deepEqual(crossings(ring, [[2, 2], [5, 5]]), []); assert.deepEqual(crossings(ring, [[-5, 5], [15, 5]]).sort((a, b) => a - b), [15, 35])
})

test('a pier is cut out of the sea, a passage out of a block, and an islet stays whole', () => {
  const size = (rings: Vec[][]) => rings.reduce((sum, r) => sum + Math.abs(area(r)) * (rings.some((o) => o !== r && inside(r[0], o)) ? -1 : 1), 0), box = (w: number, s: number, e: number, n: number): Vec[] => [[w, s], [e, s], [e, n], [w, n]], sea = box(0, 0, 100, 100), islet = box(70, 70, 80, 80)
  // From the shore: one ring, with a bite of 20 by 10. In the middle: a hole. Beyond it: nothing.
  const bite = cutOut([sea, islet], box(-5, 40, 20, 50)); assert.equal(bite.length, 2); assert.ok(Math.abs(size(bite) - 9700) < 1e-6)
  assert.ok(Math.abs(size(cutOut([sea], box(40, 40, 50, 50))) - 9900) < 1e-6); assert.ok(Math.abs(size(cutOut([sea], box(200, 0, 210, 9))) - 10000) < 1e-6)
  // Right through: two blocks. From the street into the courtyard: one block, open on that side.
  const two = cutOut([sea], box(45, -1, 55, 101)); assert.equal(two.length, 2); assert.ok(Math.abs(size(two) - 9000) < 1e-6)
  const yard = cutOut([sea, box(30, 30, 70, 70)], box(45, -1, 55, 40)); assert.equal(yard.length, 1); assert.ok(Math.abs(size(yard) - (10000 - 1600 - 300)) < 1e-6)
  for (const r of [sea, sea.slice().reverse()]) { const a = Math.abs(area(wider(r, 1))); assert.ok(a > 10200 && a < 102 ** 2, 'wider whichever way it was drawn') }
})

test('lanes nobody counted come from what runs into a ring and out of it, or from the next piece of the same street, and from nothing else', () => {
  const way = (id: number, nodes: number[], tags: Record<string, string>) => ({ type: 'way' as const, id, nodes, tags: { highway: 'trunk', oneway: 'yes', ...tags } }), ring = { junction: 'roundabout' }
  const { lanes } = missingLanes([
    way(1, [1, 2], ring), way(2, [2, 3, 1], ring), way(3, [9, 1], { lanes: '3' }), way(4, [2, 8], { lanes: '2' }), way(5, [3, 7], { lanes: '1' }), // three in, two out at most
    way(6, [20, 21], { name: 'A', lanes: '4' }), way(7, [21, 22], { name: 'A' }), way(8, [22, 23], { name: 'A', lanes: '3' }), // between four and three
    way(9, [23, 24], { name: 'A', highway: 'primary' }), way(10, [23, 25], { name: 'B' }), way(11, [30, 31], { name: 'C' }), // another class, another street, no neighbour
    way(12, [31, 1], {}), way(13, [40, 41], { name: 'D', lanes: '4' }), way(14, [41, 42], {}), way(15, [42, 43], { name: 'E', lanes: '3' }), // no name, the only way from D to E
    way(16, [50, 51], { name: 'F', lanes: '4' }), way(17, [51, 52], {}), way(18, [52, 53], { name: 'G', lanes: '3' }), way(19, [51, 54], {}), // the same with a way off it: cars may leave there
  ] as Parameters<typeof missingLanes>[0], (t) => (t.lanes ? Number(t.lanes) : null), () => 1)
  assert.deepEqual([...lanes].sort((a, b) => a[0] - b[0]), [[1, 2], [2, 2], [7, 3], [14, 3]])
})
test('a lane count is carried along the same street over pieces nobody counted, as far as it holds true on the map and no farther', () => {
  const way = (id: number, nodes: number[], tags: Record<string, string>) => ({ type: 'way' as const, id, nodes, tags: { highway: 'primary', oneway: 'yes', name: 'A', ...tags } }), long = new Map([[4, 390], [12, 390], [13, 20]])
  const run = (all: ReturnType<typeof way>[]) => [...missingLanes(all as Parameters<typeof missingLanes>[0], (t) => (t.lanes ? Number(t.lanes) : null), (o) => long.get(o.id) ?? 50).lanes].sort((a, b) => a[0] - b[0])
  assert.deepEqual(run([way(1, [1, 2], { lanes: '4' }), way(2, [2, 3], {}), way(3, [3, 4], {}), way(5, [4, 5], {}), way(6, [5, 6], { lanes: '3' })]), [[2, 4], [3, 3], [5, 3]], 'the nearest count, and between two as near the narrower')
  assert.deepEqual(run([way(1, [1, 2], { lanes: '4' }), way(12, [2, 3], {}), way(13, [3, 4], {}), way(14, [4, 5], {})]), [[12, 4], [13, 4]], 'not over more than 400 m')
  assert.deepEqual(run([way(1, [1, 2], { lanes: '4' }), way(2, [2, 3], {}), way(3, [3, 4], { name: 'B' }), way(5, [4, 5], {}), way(6, [3, 6], { highway: 'secondary' }), way(7, [3, 7], { oneway: 'no' })]), [[2, 4]], 'not round another street, class or kind')
})
test('heights are read as points: the first lies on the corner of the file, not half a cell inside it', () => {
  // A slope that rises 1 m a step to the east and 2 m a step to the south. Read as cells it would land 12 m east and 15 m south.
  const step = 1 / 3600, x = 49.84, y = 40.37, nx = 8, ny = 6, { file } = packWindow({ x, y, step, nx, ny, plane: 'degrees' }, Array.from({ length: nx * ny }, (_, k) => (k % nx) + 2 * Math.floor(k / nx)), null), { toLocal } = projection({ lon: 49.84, lat: 40.37 })
  const cells = readCells(file, [-1e4, -1e4, 1e4, 1e4], toLocal)
  assert.deepEqual([cells.nx, cells.ny], [nx, ny]); assert.ok(Math.hypot(cells.x0, cells.y0) < 0.01, `the first point is ${cells.x0}, ${cells.y0} from the corner`)
  const [px, py] = toLocal(x + 3 * step, y - 2 * step), i = Math.round((px - cells.x0) / cells.dx), j = Math.round((cells.y0 - py) / cells.dy); assert.equal(cells.z[j * nx + i], 7); assert.ok(Math.abs(cells.x0 + i * cells.dx - px) < 0.05 && Math.abs(cells.y0 - j * cells.dy - py) < 0.05)
})
test('a bikeway beside a street is opened where a way with a crossing or a lowered kerb reaches it, and nowhere else', () => {
  // A street and a bikeway 10 m apart, 400 m long. Metres stand for degrees here.
  const ll = ([x, y]: number[]) => ({ lat: y, lon: x }), way = (id: number, highway: string, nodes: number[], pts: number[][]): Osm => ({ type: 'way', id, tags: { highway }, nodes, geometry: pts.map(ll) }), point = (id: number, tags: Record<string, string>): Osm => ({ type: 'node', id, tags })
  const town = (extra: Osm[]) => openings([way(1, 'primary', [10, 11, 12, 13], [[0, 0], [200, 0], [300, 0], [400, 0]]), way(2, 'cycleway', [20, 21], [[0, 10], [400, 10]]), ...extra], (g = []) => g.map((q) => [q!.lon, q!.lat] as Vec), () => true)
  const drive = way(3, 'service', [11, 31, 32], [[200, 0], [200, 5], [200, 14]])
  assert.equal(town([drive]).list.length, 0, 'the map says nothing of a way across'); assert.equal(town([point(12, { highway: 'crossing' })]).list.length, 0, 'a crossing that leads nowhere near')
  assert.equal(town([drive, point(31, { kerb: 'raised' })]).list.length, 0); assert.equal(town([{ ...drive, tags: { highway: 'service', access: 'private' } }, point(31, { kerb: 'lowered' })]).list.length, 0)
  const one = town([drive, point(31, { kerb: 'lowered' })]); assert.deepEqual(one.list.map((o) => [o.from, o.street, o.cycleway, o.p]), [[11, 1, 2, [200, 10]]]); assert.deepEqual([one.list[0].by, one.list[0].reaches, one.list[0].crossing, one.list[0].kerb], ['driveway', true, undefined, 'lowered'], 'a kerb is not called a crossing'); assert.deepEqual([...one.cuts].sort((a, b) => a - b), [-1, 11], 'both are cut, the bikeway at a new point')
  const foot = [way(4, 'footway', [12, 41], [[300, 0], [300, 8]]), point(12, { highway: 'crossing' })]; const near = town(foot).list; assert.deepEqual(near.map((o) => [o.by, o.reaches, o.crossing, o.kerb]), [['foot', false, 'street', undefined]], 'a way that nearly reaches it, and says so')
  // What it claims: a crossing on a driveway is not one over the street, and a raised kerb is told before a lowered one.
  assert.deepEqual(town([drive, point(31, { highway: 'crossing' })]).list.map((o) => [o.crossing, o.kerb]), [['driveway', undefined]])
  assert.deepEqual(town([way(6, 'footway', [12, 61, 62], [[300, 0], [300, 5], [300, 10]]), point(12, { highway: 'crossing', kerb: 'lowered' }), point(61, { kerb: 'raised' })]).list.map((o) => [o.reaches, o.crossing, o.kerb]), [[true, 'street', 'raised']])
  // A bikeway on each side of one crossing: two ways on. A street that lies between is not walked over, and where bikeway and street share a point there is a way on already.
  const across = way(7, 'footway', [71, 12, 72], [[300, 10], [300, 0], [300, -10]]), south = way(8, 'cycleway', [80, 81], [[0, -10], [400, -10]]), mark = point(12, { highway: 'crossing' })
  assert.deepEqual(town([across, south, mark]).list.map((o) => [o.from, o.cycleway]), [[12, 2], [12, 8]])
  assert.equal(town([way(9, 'residential', [90, 91, 92], [[0, 5], [300, 5], [400, 5]]), way(7, 'footway', [12, 91, 71], [[300, 0], [300, 5], [300, 10]]), mark]).list.length, 0, 'the crossing is over the first street, and the second lies between')
  const beyond = (first: number, y: number) => town([way(10, 'primary', [13, 14, 15], [[400, 0], [420, 0], [430, 0]]), way(11, 'cycleway', [first, 95], [[420, y], [420, 60]]), way(12, 'footway', [15, 96], [[430, 0], [420, 10]]), point(15, { highway: 'crossing' })]).list.length
  assert.deepEqual([beyond(14, 0), beyond(94, 4)], [0, 1], 'shut only where the two share a point')
})
test('a bridge is a straight line that clears the street under it, its way up rises no more than that, and the street stays', () => {
  const edge = (a: number, b: number, pts: Vec[], more: Partial<PackEdge>): PackEdge => ({ a, b, way: a, name: '', kind: 'path', cls: 'cycleway', pts, fwd: 1, back: 1, mid: 0, busF: 0, busB: 0, lanesKnown: true, oneway: false, bikeBack: false, bikeOk: true, bikeLeft: false, parkL: false, parkR: false, roomL: 30, roomR: 30, bridge: false, crossF: false, crossB: false, ...more })
  const nodes: Vec[] = [[-200, 0], [0, 0], [100, 0], [20, -50], [20, 50]], streets = { nodes, edges: [edge(0, 1, [nodes[0], nodes[1]], {}), edge(1, 2, [nodes[1], nodes[2]], { bridge: true }), edge(3, 4, [nodes[3], nodes[4]], { kind: 'street', cls: 'primary' })], tracks: [], areas: [], walks: [], places: [] } as unknown as PackStreets
  const g = new LaneGraph(streets, { bike: {}, speed: {}, signals: [], stops: [], crosswalks: [], bans: [] } as unknown as PackCity), up = ramps(g, () => 10), top = up(g.edges[0], 200)
  assert.ok(top > 4.5 && top < 7, `${top}`); assert.equal(up(g.edges[0], 0), 0); assert.equal(up(g.edges[2], 50), 0)
  for (let s = 14; s <= 26; s++) assert.ok(top * (1 - s / 100) >= 4.5 - 0.35, `${s}`)
  assert.equal(ramps(new LaneGraph({ ...streets, edges: streets.edges.slice(0, 2) }, { bike: {}, speed: {}, signals: [], stops: [], crosswalks: [], bans: [] } as unknown as PackCity), () => 10)(g.edges[0], 200), 0, 'nothing under it, nothing raised')
})

// ---------- The built pack
const baku = pack('baku'), RAW = new URL('../data/raw/baku/osm.json', import.meta.url), skip = baku.skip || (existsSync(RAW) ? false : 'no raw files for baku: run npm run data:get'), it = (name: string, f: () => void) => test(name, { skip }, f)
let tags: Map<number, Record<string, string>> | undefined
/** The map's own words on a way, to hold the pack against. */
const said = (way: number) => (tags ??= new Map(JSON.parse(readFileSync(RAW, 'utf8')).elements.filter((o: { type: string; tags?: object }) => o.type === 'way' && o.tags).map((o: { id: number; tags: Record<string, string> }) => [o.id, o.tags]))).get(way) ?? {}

it('a limit is there only where the map has one, and it is the map\'s', () => {
  const { graph, data } = baku.load(); let known = 0
  for (const e of graph.edges) if (e.src.kind === 'street') { const v = said(e.src.way).maxspeed, own = data.speed[e.id]; if (/^\d+$/.test(v ?? '')) { known++; assert.ok(Math.abs(own.mph * 1.609344 - Number(v)) < 0.01 && !own.assumedDefault, `way ${e.src.way}`) } else assert.equal(own, undefined, `way ${e.src.way}`) }
  assert.ok(known > 200)
})
it('every street end at a junction has a signal, a sign from the map, or is listed as unknown', () => {
  const { graph, data } = baku.load(), key = (o: { node: number; edge: number }) => `${o.edge}:${o.node}`, signs = new Set([...data.stops, ...data.yields!].map(key)), unsure = new Set(data.unsure!.map(key))
  assert.ok(signs.size >= 20 && unsure.size > 500); for (const k of signs) assert.ok(!unsure.has(k))
  for (const j of graph.junctions) if (!j.signal && j.approaches.length > 2 && j.approaches.some((a) => graph.edges[a.edge].src.kind === 'street')) for (const a of j.approaches) { const k = `${a.edge}:${graph.end(graph.edges[a.edge], a.dir)}`; assert.ok(signs.has(k) || unsure.has(k), k) }
})
it('nothing runs through a tunnel, and stone, shared paths and guessed bikeways are marked as the map has them', () => {
  const { graph, data } = baku.load(), guessed = new Set(data.bikeInferred), count = { stone: 0, shared: 0 }
  for (const e of graph.edges) {
    const t = said(e.src.way); assert.ok(!['yes', 'passage'].includes(t.tunnel), `way ${e.src.way}`)
    assert.equal(!!e.src.stone, ['sett', 'cobblestone', 'unhewn_cobblestone'].includes(t.surface), `way ${e.src.way}`); if (e.src.stone) count.stone++
    if (e.src.shared) { count.shared++; assert.ok(e.src.kind === 'path' && t.segregated !== 'yes' && (t.segregated === 'no' || /yes|designated/.test(t.foot ?? '')), `way ${e.src.way}`) }
    if (guessed.has(e.id)) assert.ok(data.bike[e.id])
  }
  assert.ok(count.stone > 5 && count.shared > 5 && guessed.size > 20)
})
it('no bikeway is there twice: where a cycleway runs beside a street on the side of its tag, the street has none there', () => {
  const { graph: g, data } = baku.load(), side = (way: number) => g.edges.filter((e) => e.src.way === way && e.src.kind === 'street')
  // The tag on Azərbaycan Avenue and Bülbül Avenue is gone, and a two-way cycleway runs beside them: on the right, as a photo of 2026-06-06 shows, and on the left, as the map says.
  for (const [name, hand] of [['Azərbaycan prospekti', -1], ['Bülbül prospekti', 1]] as const) for (const e of g.edges) if (e.src.name === name && e.src.kind === 'street' && !e.inner && e.line.length > 40) {
    const q = e.line.place(e.line.length / 2).p, by = [...g.around(q, 16)].filter((o) => o.src.cls === 'cycleway' && o.line.nearest(q).d < 16)
    if (by.length) { assert.ok(!e.bikeF && !e.bikeB, `way ${e.src.way}`); assert.ok(by.some((o) => !o.src.oneway && Math.sign(e.line.nearest(o.line.nearest(q).p).side) === hand), `way ${e.src.way}`) }
  }
  assert.ok(side(771232864).length + side(177431273).length > 0)
  // What parts a cycleway from the cars: a track where the street's tag says so; else nobody knows, and the pack says why. Never "away from traffic" by silence.
  const beside = g.edges.filter((e) => e.src.kind === 'path' && data.bike[e.id]), of = (way: number) => [...new Set(beside.filter((e) => e.src.way === way).map((e) => JSON.stringify([e.bikeF!.type, e.bikeF!.disputed, !!e.bikeF!.unsaid])))].map((v) => JSON.parse(v))
  assert.ok(beside.every((e) => e.src.cls === 'cycleway' && (e.bikeF!.type === 'separated' ? !e.bikeF!.disputed : e.bikeF!.type === 'lane' && e.bikeF!.disputed === !e.bikeF!.carfree)))
  assert.deepEqual(of(1445985030), [['lane', true, false]], 'beside Bülbül Avenue: painted by its tag, a line of its own'); assert.deepEqual(of(1445985043), [['separated', false, false]], 'beside Azərbaycan Avenue'); assert.deepEqual(of(1320032636), [['lane', true, true]], 'beside Parlament Avenue nothing is said')
  // Beside a street the map closes to cars, paint parts the rider from nobody: Əziz Əliyev Street.
  // Its bikeway goes on beside two service roads the map leaves open to cars, and is cut where the closed street begins.
  const aziz = g.edges.filter((e) => [1447551306, 1447551307, 1447551308].includes(e.src.way)), long = (free: boolean) => aziz.filter((e) => !!e.bikeF!.carfree === free).reduce((n, e) => n + e.line.length, 0)
  assert.ok(Math.abs(long(true) - 290) < 25, `${long(true)}`); assert.ok(Math.abs(long(false) - 175) < 25, `${long(false)}`);
})
it('a doubtful cycleway says what the map has beside it, and nothing assumed', () => {
  const { graph } = baku.load(), of = (way: number) => graph.edges.filter((e) => e.src.way === way && e.bikeF?.disputed)
  for (const e of graph.edges) if (e.src.kind === 'path' && e.bikeF) assert.equal(!!e.bikeF.beside?.length, e.bikeF.disputed, `way ${e.src.way}`)
  // Up Əziz Əliyev Street: two service ways, one-way, with the cars coming down towards a rider who goes up.
  const [aziz] = of(1447551306), up = graph.nodes[aziz.b][1] !== undefined && baku.load().ground.on(aziz.id, aziz.line.place(aziz.line.length).p) > baku.load().ground.on(aziz.id, aziz.line.place(0).p)
  assert.deepEqual(aziz.bikeF!.beside!.map((r) => [r.cls, Math.round((r.mph ?? 0) * 1.609344), r.lanes, r.along]), [['service', 20, null, up ? -1 : 1], ['service', 40, null, up ? -1 : 1]])
  for (const e of of(1445985030)) assert.deepEqual(e.bikeF!.beside!.map((r) => [r.cls, r.mph, r.lanes]), [['primary', null, 3]])
})
it('the ring at Azneft and the streets of the Old City are marked, and the lanes of the ring are an inference', () => {
  const { graph, info } = baku.load(), ring = graph.edges.filter((e) => e.src.roundabout), at = projection(info.origin).toLocal; assert.equal(ring.length, 6)
  for (const e of ring) { assert.equal(said(e.src.way).junction, 'roundabout'); assert.deepEqual([e.src.fwd, e.src.lanesKnown], [3, false]) }
  const old = graph.edges.filter((e) => e.src.walled), mid = at(49.8357, 40.3665); assert.ok(old.length > 15); for (const e of old) assert.ok(dist(e.line.place(e.line.length / 2).p, mid) < 450, `way ${e.src.way}`)
  for (const name of ['İstiqlaliyyət küçəsi', 'Neftçilər prospekti', 'Niyazi küçəsi']) assert.ok(!old.some((e) => e.src.name === name), name)
})
it('from the station there is still a way to the Old City', () => {
  const city = baku.load(), at = projection(city.info.origin).toLocal; assert.ok(wayThrough(city, [city.streets.places.find((p) => p.name === '28 May')!.door!, at(49.83491, 40.36915)]))
})
it('a street through a building has a way cut for it, and piers are land', () => {
  const { buildings } = baku.everything(), { ground, info } = baku.load(), at = projection(info.origin).toLocal
  for (const [x, y] of [[-834.6, 626], [-822.4, 453.4], [-806, 405.9], [-793.5, 369.9]]) { assert.ok(!buildings.some((b) => inside([x, y], b.ring)), `${x}, ${y}`); assert.ok(buildings.some((b) => b.ring.some((p) => dist(p, [x, y]) < 14)), 'the building still stands on both sides') }
  // The middle of a long pier, way 220425433, and the open water south of it.
  assert.ok(!ground.isSea(...at(49.8522, 40.3653))); assert.ok(ground.isSea(...at(49.855, 40.362))); assert.equal((info.report.piers as Record<string, number>)['taken out of the sea'] > 10, true)
})
it('the Caspian is one level sea far below zero, no street lies in it, and it is no lake', () => {
  const { info, ground, graph, streets } = baku.load(), { level, source, date } = seaOf(info), at = projection(info.origin).toLocal
  assert.ok(level < -26 && level > -30 && source && date); assert.ok(ground.isSea(...at(49.855, 40.362))); assert.ok(!ground.isSea(...at(49.8372, 40.366)), 'the Maiden Tower'); assert.equal(ground.height(...at(49.855, 40.362)), level)
  for (const e of graph.edges) for (let s = 0; s < e.line.length; s += 5) { const { p } = e.line.place(s); assert.ok(!ground.isSea(...p), `way ${e.src.way}`); assert.ok(ground.on(e.id, p) >= level, `way ${e.src.way} lies below the sea`) }
  assert.ok(streets.areas.every((a) => a.kind !== 'water' || Math.abs(area(a.ring)) < 50_000))
})
it('every building says how its height is known, and the landmarks are buildings of the tiles', () => {
  const { buildings } = baku.everything(), { streets } = baku.load(), byId = new Map(buildings.map((b) => [b.id, b])), towers = streets.landmarks!.filter((l) => l.kind === 'tower')
  assert.ok(buildings.length > 1000 && buildings.every((b) => b.how && b.h > 0)); assert.ok(new Set(buildings.map((b) => b.how)).size === 4)
  assert.deepEqual(towers.map((l) => l.name).sort(), ['Qız Qalası', 'Tower 1', 'Tower 2', 'Tower 3']); for (const l of towers) { assert.equal(l.how, 'mapped'); assert.deepEqual(byId.get(l.building!)!.ring, l.pts); assert.equal(byId.get(l.building!)!.h, l.h) }
  // The map has neither the height of the Old City's wall nor which parts stand.
  const wall = streets.landmarks!.filter((l) => l.kind === 'wall' || l.kind === 'gate'); assert.equal(wall.filter((l) => l.kind === 'gate').length, 1); for (const l of wall) assert.deepEqual([l.h, l.how], [0, 'unknown'])
})
it('trees stand on land, off the road and out of buildings', () => {
  const { graph, ground } = baku.load(), { trees, buildings } = baku.everything()
  assert.ok(trees.length > 500)
  for (const [x, y] of trees) { assert.ok(!ground.isSea(x, y)); for (const e of graph.around([x, y], 10)) if (e.src.kind === 'street' && !e.inner) { const h = e.line.nearest([x, y]); assert.ok(h.d > Math.min(e.section.left, e.section.right) - 0.05, `a tree in way ${e.src.way}`) } }
  for (const b of buildings) { const xs = b.ring.map((p) => p[0]), ys = b.ring.map((p) => p[1]), box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; for (const [x, y] of trees) if (x > box[0] && y > box[1] && x < box[2] && y < box[3]) assert.ok(!inside([x, y], b.ring), `a tree in building ${b.id}`) }
})
it('names keep their own letters, with the English beside them, and the Old City is found by either spelling', () => {
  const { streets } = baku.load(), find = (q: string) => findPlaces(streets.places, q, [0, 0]).map((p) => p.name)
  assert.equal(streets.names!['Nizami küçəsi'].en, 'Nizami Street'); assert.match(streets.names!['Nizami küçəsi'].alt!, /Torgovaya/); assert.equal(streets.names!['İçəri Şəhər'].en, 'Old City')
  assert.ok(find('icerisheher').includes('İçərişəhər')); assert.equal(find('old city')[0], 'İçəri Şəhər', 'before the hotels named after it'); assert.ok(find('iceri seher').includes('İçəri Şəhər'))
  // The map's town halls: three seats of government, one of them the House of Government. The companies it tags the same way are no places.
  assert.deepEqual(streets.places.filter((p) => p.what === 'government building').map((p) => p.name).sort(), ['Bakı Şəhəri İcra Hakimiyyəti', 'Hökumət Evi', 'Səbail Rayon İcra Hakimiyyəti'].sort()); assert.ok(!streets.places.some((p) => p.what === 'town hall' || p.name === 'BP Azerbaijan'))
  // The map draws its squares for walking without a name: the one square with a name is a place.
  assert.ok(find('azadliq meydani').includes('Azadlıq Meydanı')); assert.ok(streets.walks.some((w) => w.shape === 'square') && streets.walks.some((w) => w.shape === 'street' && w.name) && streets.walks.some((w) => w.bikes === 'unsaid'))
})
it('the first ride is about 2.2 km on joined cycleways, by the water only at its start', () => {
  const city = baku.load(), at = projection(city.info.origin).toLocal, stops = city.settings.ride.stops.map((p) => at(...p)), ride = wayThrough(city, stops)!, line = new Line(ride.pts)
  assert.ok(line.length > 2180 && line.length < 2300, `${line.length}`)
  // The words promise water at the start and nowhere else: a harbour basin, then a park.
  const shore = city.streets.sea!.map((r) => new Line([...r, r[0]])), water = (s: number) => Math.min(...shore.map((l) => l.nearest(line.place(s).p).d)); for (let s = 5; s < 180; s += 25) assert.ok(water(s) < 40, `${s} m: ${water(s)}`); for (let s = 300; s < line.length; s += 25) assert.ok(water(s) > 80, `${s} m: ${water(s)}`)
  const { ride: words } = city.settings; assert.match(words.detail, /^The water by the ferry terminal/); for (const s of [words.name, words.detail]) assert.doesNotMatch(s, /along the sea|Caspian|by the sea/)
  // One line, without a jump.
  for (let i = 1; i < ride.pts.length; i++) assert.ok(dist(ride.pts[i], ride.pts[i - 1]) < 120)
})
it('a grade is given with how far it can be out, or not at all: never on a bridge, and never wider than 5 points', () => {
  const { graph, data } = baku.load(), ridden = graph.edges.filter((e) => e.src.kind !== 'freeway'), bands = Object.entries(data.grades!), km = (l: typeof ridden) => l.reduce((n, e) => n + e.line.length, 0)
  assert.ok(bands.every(([, v]) => v >= 0.008 && v <= 0.05)); for (const e of ridden) if (e.src.bridge) assert.equal(data.grades![e.id], undefined, `way ${e.src.way}`)
  const lost = km(ridden.filter((e) => data.grades![e.id] === undefined)) / km(ridden); assert.ok(lost > 0.01 && lost < 0.15, `${lost}`)
})
it('the bikeway over Abdulla Şaiq Street is a bridge: straight, above every street, joined to neither, and of no known grade', () => {
  const { graph: g, ground, data } = baku.load(), [bridge, ...more] = g.edges.filter((e) => e.src.bridge); assert.deepEqual([bridge.src.way, more.length], [702044119, 0])
  const z = data.decks![bridge.id], step = z[1] - z[0]; assert.ok(z.every((v, i) => !i || Math.abs(v - z[i - 1] - step) < 0.03), 'a straight line'); assert.equal(data.grades![bridge.id], undefined)
  const under = new Set<string>()
  for (let s = 0; s <= bridge.line.length; s += 1) { const { p } = bridge.line.place(s); for (const o of g.around(p, 1)) if (o.src.kind === 'street' && o.line.nearest(p).d < o.section.left) { under.add(o.src.cls); assert.ok(ground.on(bridge.id, p) - ground.on(o.id, p) > 4, `${s} m`) } }
  assert.deepEqual([...under].sort(), ['primary', 'primary_link']); for (const n of [bridge.a, bridge.b]) { assert.ok(g.at[n].every((i) => g.edges[i].src.kind === 'path')); assert.ok(Math.abs(ground.on(bridge.id, g.nodes[n]) - ground.height(...g.nodes[n])) < 0.1, 'one rides onto it without a step') }
})
it('a street says on which hand a bikeway of its own runs, and has none of its own there', () => {
  const { graph: g } = baku.load(), on = (name: string) => g.edges.filter((e) => e.src.name === name && e.src.bikewayOn), km = g.edges.reduce((n, e) => n + (e.src.bikewayOn ? e.line.length : 0), 0) / 1000; assert.ok(km > 5.9 && km < 12, `${km}`)
  for (const name of ['İstiqlaliyyət küçəsi', 'Azərbaycan prospekti', 'Bülbül prospekti', 'Mirzəağa Əliyev küçəsi']) assert.ok(on(name).length, name)
  assert.ok(on('Azərbaycan prospekti').every((e) => e.src.bikewayOn === 'right')); assert.ok(on('Bülbül prospekti').filter((e) => e.line.length > 40).every((e) => e.src.bikewayOn === 'left'))
  for (const e of g.edges) if (e.src.bikewayOn) { const q = e.line.place(e.line.length / 2).p; assert.ok(e.src.kind === 'street' && [...g.around(q, 40)].some((o) => o.src.cls === 'cycleway'), `way ${e.src.way}`) }
})
it('every way onto a bikeway that the pack tells of is on the map, and tells no more than the map does', () => {
  const { graph: g, data, info } = baku.load(), osm: Osm[] = JSON.parse(readFileSync(RAW, 'utf8')).elements, { toLocal } = projection(info.origin), marks = osm.filter((o) => o.type === 'node' && (o.tags?.highway === 'crossing' || o.tags?.kerb)).map((o) => ({ tags: o.tags!, p: toLocal((o as unknown as { lon: number }).lon, (o as unknown as { lat: number }).lat) }))
  assert.ok(data.onto!.length > 60, `${data.onto!.length}`); assert.equal(new Set(data.onto!.map((o) => `${o.street} ${o.bikeway}`)).size, data.onto!.length)
  for (const o of data.onto!) {
    const [a, b] = [g.nodes[o.street], g.nodes[o.bikeway]], on = new Line([a, b]), between = marks.filter((m) => on.nearest(m.p).d < 6), here = `${a} to ${b}`
    assert.ok(g.at[o.street].some((i) => g.edges[i].src.kind === 'street') && g.at[o.bikeway].some((i) => g.edges[i].src.cls === 'cycleway') && dist(a, b) <= 25, here)
    assert.ok(o.crossing || o.kerb, here); if (o.crossing) assert.ok(between.some((m) => m.tags.highway === 'crossing'), here); assert.equal(between.some((m) => m.tags.kerb), !!o.kerb, here); if (o.kerb) assert.ok(between.some((m) => m.tags.kerb === o.kerb), here)
  }
  // The three stretches the safety critic found beside a bikeway: at the end of each the map shows a crossing over the street that leads to it.
  for (const [lon, lat, way] of [[49.85417, 40.37517, 1337157216], [49.85018, 40.37413, 1337157218], [49.84793, 40.37228, 1337157220]]) assert.ok(data.onto!.some((o) => o.crossing === 'street' && dist(g.nodes[o.street], toLocal(lon, lat)) < 12 && g.at[o.bikeway].some((i) => g.edges[i].src.way === way)), `${way}`)
})

it('the bikeway beside İstiqlaliyyət Street can be reached at the lowered kerb below the Flame Towers, and a tunnel left out says where it began', () => {
  const { graph: g, info, streets } = baku.load(), at = projection(info.origin).toLocal(49.83125, 40.36652), ends = g.edges.filter((e) => e.src.way === 1447551310).flatMap((e) => [e.a, e.b]).filter((n) => dist(g.nodes[n], at) < 3); assert.ok(ends.length === 2, 'the bikeway is cut there')
  assert.ok(g.nodes.some((p, n) => dist(p, at) < 20 && g.at[n].some((i) => g.edges[i].src.name === 'İstiqlaliyyət küçəsi' && g.edges[i].src.kind === 'street')))
  const under = streets.underpasses!; for (const name of ['Füzuli küçəsi', 'Mirzəağa Əliyev küçəsi']) assert.equal(under.find((u) => u.name === name)!.ends.length, 2, name)
  for (const u of under) for (const p of u.ends) assert.ok([...g.around(p, 2)].some((e) => e.line.nearest(p).d < 1.1), u.name)
})
it('the halves of a road leave each other room, but for the last metres where they meet', () => {
  const { graph: g } = baku.load(); let over = 0
  for (const e of g.edges) if (e.src.fits) { assert.ok(e.src.oneway && 2 * e.section.left <= Math.max(e.src.fits + 0.01, (e.src.fwd + e.src.busF) * 2.8 + 4), `way ${e.src.way}`); for (let s = 1.5; s < e.line.length; s += 3) { const q = e.line.place(s); if ([...g.around(q.p, 16)].some((o) => { const h = o.line.nearest(q.p); return o.id > e.id && o.src.oneway && o.src.kind === 'street' && h.s > 0.1 && h.s < o.line.length - 0.1 && Math.cos(h.heading - q.heading) < -0.9 && o.section.left + e.section.left - h.d > 0.5 })) over += 3 } }
  assert.ok(over < 200, `${over} m`)
})
it('no promenade lies in the water, and paving stones are marked', () => {
  const { graph: g, ground, info } = baku.load(), sea = seaOf(info).level; for (const e of g.edges) if (e.src.way === 1447551318) for (let s = 0; s < e.line.length; s += 10) assert.ok(ground.on(e.id, e.line.place(s).p) > sea + 1, `${s} m`)
  for (const e of g.edges) assert.equal(!!e.src.slabs, e.src.kind === 'street' && said(e.src.way).surface === 'paving_stones', `way ${e.src.way}`)
})
it('a path that crosses a road says so, and a doubted one-way keeps its direction and carries the year of the doubt', () => {
  const { graph } = baku.load(), doubted = new Set<number>()
  for (const e of graph.edges) {
    assert.equal(!!e.src.crosses, e.src.kind === 'path' && said(e.src.way).cycleway === 'crossing', `way ${e.src.way}`)
    if (e.src.turned) { assert.equal(e.src.turned, 2019); assert.ok(e.src.oneway); doubted.add(e.src.way) }
  }
  assert.deepEqual([...doubted].sort((a, b) => a - b), [399167862, 439575238, 493137435, 1574938348])
})
test('the pack names its sources and its licences', { skip: baku.skip }, () => {
  const { info } = baku.load(), text = readFileSync(new URL('../data/packs/baku/LICENCE.txt', import.meta.url), 'utf8')
  assert.match(text, /© OpenStreetMap contributors.*Open Database License 1\.0/); assert.doesNotMatch(text + JSON.stringify(info.sources), /AW3D30|JAXA|NASA/)
  // Word for word, as docs/chores/chore-1-licences-for-baku.md has it from the licence. Every file that holds a height, a grade or a band made from it is named.
  for (const words of ['produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved', 'The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30.', 'Distributed by OpenTopography. https://doi.org/10.5069/G9028PQB.']) { assert.ok(text.includes(words), words); assert.ok(info.sources.ground.notice!.includes(words), words) }
  const heights = text.split('\n').find((l) => l.includes('hold ground heights'))!; for (const file of ['ground.bin', 'far.bin', 'city.json', 'tiles', 'pack.json']) assert.ok(heights.includes(file), file)
  // One choice of source: what the game says of it, the pack and the pipeline agree.
  const said = CITIES.find((c) => c.id === 'baku')!.facts.ground; assert.deepEqual([said.name, said.date], [HEIGHTS.name, HEIGHTS.date]); assert.deepEqual([info.sources.ground.name, seaOf(info).source, seaOf(info).date], [HEIGHTS.name, HEIGHTS.name, HEIGHTS.date])
  assert.match(info.sources.streets.taken, /^\d{4}-\d\d-\d\d$/); assert.equal(info.sources.streets.licence, 'ODbL 1.0')
})
