// The pipeline on a few real blocks of Baku: heights below the sea (BUG-2), streets in tunnels (BUG-6), bikeways for both directions (BUG-7), and what a city may add to its pack.
// The heights, buildings and the city around the blocks are made up. Nothing here says anything about Baku itself.
import assert from 'node:assert/strict'
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { test } from 'node:test'
import { gunzipSync, gzipSync } from 'node:zlib'
import { plain } from './load.ts'
import { fromArrayBuffer, writeArrayBuffer } from 'geotiff'
import { mapBikeways, readBikeways } from '../pipeline/bikeways.ts'
import { RULES } from '../pipeline/baku.ts'
import { build } from '../pipeline/build.ts'
import { cutWindow, openHeights, packWindow } from '../pipeline/canada.ts'
import type { Frame, Osm, Records } from '../pipeline/frame.ts'
import type { Area, Box } from '../pipeline/pilot-area.ts'
import { projection, type Vec } from '../src/geo/coords.ts'
import { Line } from '../src/geo/polyline.ts'
import { streetStress } from '../src/route/stress.ts'
import { cityOf } from '../src/world/cities.ts'
import { openCity } from '../src/world/city.ts'
import { type Dir, type Edge, LaneGraph } from '../src/world/graph.ts'
import type { PackBike, PackEdge, PackTile } from '../src/world/pack.ts'
import { sectionOf } from '../src/world/section.ts'
import { bakuCase, bakuHeights, bakuOsm, CASES } from './baku-fixture.ts'

// ---------- A city around the blocks
const DAY = '2026-12-27', SOURCE = { name: 'made up', licence: '', taken: DAY, url: '' }
/** The least a city must say, and whatever a test adds to it. */
const city = (more: (frame: Frame) => Partial<Records> = () => ({})) => async (frame: Frame): Promise<Records> => {
  const bikes = mapBikeways(frame.osm, frame.pt, DAY)
  return {
    surface: () => -20, far: () => -28, buildings: [], kerbside: [], plain: (name) => name, bikeways: bikes.read, tell: bikes.tell,
    fit: ({ edges }, data) => edges.forEach((e, id) => { const bike = e.kind === 'street' && bikes.of(e); if (bike) data.bike[id] = bike }),
    trees: () => ({ species: [], trees: [] }), tally: { bikeways: {}, joins: {}, trees: {} }, sources: { streets: SOURCE }, licence: '', joins: () => {},
    dates: { parkTrees: '', bikeways: DAY, speeds: '', stops: '', signals: '', buildings: '' }, ...more(frame),
  }
}
const blocks = (box: Box): Area => ({ id: 'baku-blocks', raw: '', name: 'Blocks of Baku', ...box, boxes: [box] })
const CENTRE = blocks({ south: 40.3635, west: 49.827, north: 40.3798, east: 49.8495 }), NORTH = blocks({ south: 40.3872, west: 49.8635, north: 40.3907, east: 49.8685 })
/** The pack as the game opens it. Its graph has the words of a city whose bikeways come from the map. */
async function packOf(area: Area, osm: Osm[], records = city()) {
  const dir = mkdtempSync(join(tmpdir(), 'blocks-'))
  try {
    const { report } = await build(area, records, { raw: (name) => Buffer.from(JSON.stringify({ elements: name === 'osm.json' ? osm : [] })), taken: () => DAY }, pathToFileURL(`${dir}/pack/`))
    const read = (name: string) => readFileSync(join(dir, 'pack', name)), json = (name: string) => JSON.parse(plain(read(name)).toString()), bin = (b: Buffer) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer
    const { info, streets, data, ground } = openCity(json('pack.json'), json('streets.json'), json('city.json'), bin(gunzipSync(read('ground.bin'))), bin(read('far.bin')))
    const buildings = readdirSync(join(dir, 'pack/tiles')).flatMap((t) => (json(`tiles/${t}`) as PackTile).buildings)
    return { report, info, streets, data, ground, buildings, graph: new LaneGraph(streets, data, cityOf('saskatoon')) }
  } finally { rmSync(dir, { recursive: true }) }
}
/** Both tests of whole blocks read the same pack. */
const centre = packOf(CENTRE, bakuOsm(), city(() => RULES))
const piece = (g: LaneGraph, way: number): Edge => { const all = g.edges.filter((e) => e.src.way === way); assert.ok(all.length, `way ${way} is not in the pack`); return all.sort((a, b) => b.line.length - a.line.length)[0] }
/** Which way each bikeway runs, from the left kerb to the right one, with the cars between them as 0. */
const across = (e: Pick<Edge, 'section'>) => e.section.strips.filter((s) => s.kind === 'bike' || s.kind === 'drive').map((s) => (s.kind === 'bike' ? s.dir : 0)).filter((d, i, all) => d || all[i - 1] !== 0)

// ---------- BUG-2
const box = (h: ReturnType<typeof bakuHeights>, cells: number): [number, number, number, number] => [h.west + cells * h.step, h.north - (h.ny - cells) * h.step, h.west + (h.nx - cells) * h.step, h.north - cells * h.step]
test('BUG-2: heights from -29 to 100 m read back within 1 cm, and a gap stays a gap', () => {
  for (const source of ['srtm', 'cop30', 'aw3d30'] as const) {
    const h = bakuHeights(source), { file, gaps } = packWindow({ x: h.west, y: h.north, step: h.step, nx: h.nx, ny: h.ny, plane: 'degrees' }, h.raw, h.mark), w = openHeights(file), seen: number[] = []
    let missing = 0
    for (let j = 0; j < h.ny; j++) for (let i = 0; i < h.nx; i++) {
      const z = h.cell(i, j), got = w.cell(i, j)
      if (z === null) { missing++; assert.ok(Number.isNaN(got), `${source} ${i},${j}: a gap was read as ${got}`) } else { seen.push(got); assert.ok(Math.abs(got - z) <= 0.01, `${source} ${i},${j}: ${z} m was read as ${got}`) }
    }
    assert.equal(gaps, missing / h.raw.length); assert.equal(Math.max(...seen), 100)
    if (source === 'srtm') { assert.equal(missing, 3); assert.equal(Math.min(...seen), -29); assert.ok(seen.includes(0), 'sea level is a height') }
    if (source === 'cop30') { assert.equal(missing, 0); assert.ok(seen.includes(-28), 'the flattened sea is a height') }
  }
})
test('BUG-2: parts of a metre, and a place between cells', () => {
  const w = openHeights(packWindow({ x: 49.8, y: 40.4, step: 0.001, nx: 3, ny: 2, plane: 'degrees' }, [-28.4, -0.004, 0, 12.345, 99.999, NaN], null).file)
  assert.deepEqual([0, 1, 2].map((i) => w.cell(i, 0)), [-28.4, 0, 0]); assert.ok(Math.abs(w.at(49.801, 40.399) - (-28.4 + 0 + 12.345 + 99.999) / 4) < 0.01)
  assert.ok(Number.isNaN(w.at(49.802, 40.399)), 'beside a gap nobody knows'); assert.ok(Number.isNaN(w.at(49.7, 40.399)), 'nor outside')
})
test('BUG-2: the mark for a gap comes from the source, and a wrong one stops the download', async () => {
  const h = bakuHeights('srtm'), file = (mark?: string) => fromArrayBuffer(writeArrayBuffer(Float32Array.from(h.raw), { width: h.nx, height: h.ny, ModelPixelScale: [h.step, h.step, 0], ModelTiepoint: [0, 0, 0, h.west, h.north, 0], GTModelTypeGeoKey: 2, GeographicTypeGeoKey: 4326, ...(mark ? { GDAL_NODATA: mark } : {}) }))
  const w = openHeights(await cutWindow(await file('-32768'), 'a survey', box(h, 4), h.step, { mark: -32768, plane: 'degrees' })), [lon, lat] = w.lonLat(0, 0), di = Math.round((lon - h.lonLat(0, 0)[0]) / h.step), dj = Math.round((h.lonLat(0, 0)[1] - lat) / h.step)
  assert.ok(w.nx < h.nx && w.ny < h.ny && di > 0 && dj > 0, 'only a part of the file')
  let low = 0
  for (let j = 0; j < w.ny; j++) for (let i = 0; i < w.nx; i++) { const z = h.cell(i + di, j + dj); if (z === null) assert.ok(Number.isNaN(w.cell(i, j))); else { assert.ok(Math.abs(w.cell(i, j) - z) <= 0.01, `${z} m was read as ${w.cell(i, j)}`); if (z < 0) low++ } }
  assert.ok(low > 100)
  await assert.rejects(async () => cutWindow(await file('-32768'), 'a survey', box(h, 4), h.step, { mark: 0, plane: 'degrees' }), /marks a gap with -32768, not with 0/)
  await assert.rejects(async () => cutWindow(await file(), 'a survey', box(h, 4), h.step, { mark: null, plane: 'degrees' }), /-32768 m is no height/)
})
test('BUG-2: windows cut before the change still open', () => {
  const old = gzipSync(Buffer.concat([Buffer.from(`${JSON.stringify({ x: -833000, y: 456000, step: 1, nx: 2, ny: 2 })}\n`), Buffer.from(Uint16Array.of(48012, 0, 65535, 1).buffer)])), w = openHeights(old)
  assert.deepEqual([w.cell(0, 0), w.cell(1, 0), w.cell(0, 1), w.cell(1, 1)], [480.12, NaN, 655.35, 0.01])
})

// ---------- BUG-7
test('BUG-7: each direction of a street gets the bikeway that serves it, on its own side', () => {
  type Row = [along: string | null, against: string | null, left: boolean, together: boolean, back: boolean, said: boolean]
  const is = (t: Record<string, string>, want: Row, why: string) => { const r = readBikeways(t, DAY); assert.deepEqual([r.along?.type ?? null, r.against?.type ?? null, r.left, r.together, r.back, r.said], want, why) }
  const rows: Partial<Record<keyof typeof CASES, Row>> = {
    twoWayTrackRight: ['separated', 'separated', false, true, true, false], twoWayLaneLeft: ['lane', 'lane', true, true, true, true], twoWayLaneRight: ['lane', 'lane', false, true, true, true],
    contraflowAlone: [null, 'lane', false, false, true, true], laneEachWay: ['lane', 'lane', false, false, true, false], laneLeftWithCars: ['lane', null, true, false, false, false],
    trackLeftTwoWayStreet: [null, 'separated', false, false, false, false],
    shoulder: [null, null, false, false, false, true], shoulderBothWays: [null, null, false, false, true, true], shoulderAndTrack: ['separated', null, false, false, false, false],
  }
  for (const [name, want] of Object.entries(rows)) is(bakuCase(name as keyof typeof CASES).tags!, want, name)
  // Made-up tags for what Baku's blocks do not hold.
  const both = { oneway: 'yes', 'oneway:bicycle': 'no' }
  is({ ...both, 'cycleway:both': 'lane' }, ['lane', 'lane', false, false, true, false], 'a lane each side and bikes both ways: keep right')
  is({ ...both, cycleway: 'opposite_lane' }, [null, 'lane', false, false, true, true], 'the old word for a contraflow lane')
  is({ oneway: 'yes', cycleway: 'opposite' }, [null, null, false, false, true, true], 'no lane, but bikes may')
  is({ oneway: 'yes', 'cycleway:right': 'lane', 'cycleway:right:oneway': '-1' }, [null, 'lane', true, false, true, true], 'a contraflow lane on the right')
  is({ ...both, 'cycleway:left': 'lane' }, [null, 'lane', false, false, true, false], 'a lane alone on the left where bikes go both ways: for those who keep to the right')
  is({ oneway: '-1', 'cycleway:right': 'lane' }, ['lane', null, true, false, false, false], 'drawn against its cars: right on the map is their left')
  is({ oneway: '-1', 'cycleway:right': 'lane', 'cycleway:right:oneway': '-1' }, ['lane', null, true, false, false, true], 'the same, said')
  is({ cycleway: 'lane' }, ['lane', 'lane', false, false, false, false], 'a two-way street')
})
const LANE: PackBike = { type: 'lane', parkingBarrier: false, barrier: '', year: 0, disputed: false, date: DAY }
const plainStreet: PackEdge = { a: 0, b: 1, way: 1, name: 'S', kind: 'street', cls: 'residential', pts: [[0, 0], [100, 0]], fwd: 2, back: 0, mid: 0, busF: 0, busB: 0, lanesKnown: true, oneway: true, bikeBack: true, bikeOk: true, bikeLeft: false, parkL: true, parkR: true, roomL: 30, roomR: 30, bridge: false, crossF: false, crossB: false }
test('BUG-7: bikeways for both directions are drawn together on their side, each rider on the right of the other', () => {
  const row = (more: Partial<PackEdge>, type: PackBike['type'] = 'lane') => sectionOf({ ...plainStreet, ...more }, { ...LANE, type }, { ...LANE, type }).strips.map((s) => `${s.kind}${s.kind === 'bike' ? s.dir : ''}`).join(' ')
  assert.equal(row({}), 'park bike-1 drive drive bike1 park', 'one on each side, as before')
  assert.equal(row({ bikeBoth: 'right' }), 'park drive drive bike-1 bike1 park'); assert.equal(row({ bikeBoth: 'left', bikeLeft: true }), 'park bike-1 bike1 drive drive park')
  assert.equal(row({ bikeBoth: 'right' }, 'separated'), 'park drive drive buffer bike-1 bike1'); assert.equal(row({ bikeBoth: 'left', bikeLeft: true }, 'separated'), 'bike-1 bike1 buffer drive drive park')
})
test('BUG-7: in a built pack each direction names its own bikeway and is scored by it', async () => {
  const { graph, report } = await centre
  const told = (e: Edge, dir: Dir) => { const s = streetStress(graph, e, dir); return `${s.level} ${/^(Separated bikeway|Painted bike lane|No bike lane on the map)/.exec(s.reason)?.[0]}` }
  const want: [keyof typeof CASES, with_: string, against: string, across: number[]][] = [
    ['twoWayTrackRight', '1 Separated bikeway', '1 Separated bikeway', [0, -1, 1]], ['twoWayLaneLeft', 'Painted bike lane', 'Painted bike lane', [-1, 1, 0]], ['twoWayLaneRight', 'Painted bike lane', 'Painted bike lane', [0, -1, 1]],
    ['contraflowAlone', 'No bike lane on the map', 'Painted bike lane', [-1, 0]], ['laneLeftWithCars', 'Painted bike lane', '', [1, 0]], ['laneEachWay', 'Painted bike lane', 'Painted bike lane', [-1, 0, 1]], ['shoulderBothWays', 'No bike lane on the map', 'No bike lane on the map', [0]],
  ]
  for (const [name, along, against, row] of want) {
    const e = piece(graph, CASES[name])
    assert.ok(told(e, 1).endsWith(along), `${name}, with the cars: ${told(e, 1)}`)
    assert.equal(graph.bikeMay(e, -1), against !== '', `${name}: may a bike go against the cars?`)
    if (against) assert.ok(told(e, -1).endsWith(against), `${name}, against the cars: ${told(e, -1)}`)
    assert.deepEqual(across(e), row, `${name}, from left to right`)
  }
  assert.ok((report['bikeway direction-km by type'] as Record<string, number>).separated > 0)
})
test('BUG-7: joining pieces of a street keeps its bikeways, and never spreads one over a piece without it', async () => {
  // One real street with a two-way lane on the left, cut in three where nothing changes, then where the lane ends.
  const way = bakuCase('twoWayLaneLeft'), [p, q] = way.geometry!, at = (t: number) => ({ lat: p.lat + (q.lat - p.lat) * t, lon: p.lon + (q.lon - p.lon) * t }), id = way.id
  const cut = (n: number, tags = way.tags!): Osm => ({ ...way, id: id + n, tags, nodes: [n, n + 1], geometry: [at(n / 3), at((n + 1) / 3)] })
  const { 'cycleway:left': _, 'cycleway:left:oneway': __, ...bare } = way.tags!
  const whole = await packOf(CENTRE, [cut(0), cut(1, { ...way.tags!, maxspeed: '60' }), cut(2)]), ends = await packOf(CENTRE, [cut(0), cut(1), cut(2, bare)])
  assert.equal(whole.graph.edges.length, 1); assert.deepEqual([whole.graph.edges[0].src.bikeBoth, whole.graph.edges[0].src.bikeLeft], ['left', true]); assert.deepEqual(across(whole.graph.edges[0]), [-1, 1, 0])
  assert.deepEqual(ends.graph.edges.map(across).sort((a, b) => a.length - b.length), [[0], [-1, 1, 0]])
  // Two halves of a two-way street, drawn towards each other, each with a lane on its own right: they lie on different sides.
  const half = { highway: 'residential', name: 'X', 'cycleway:right': 'lane' }, facing = await packOf(CENTRE, [cut(0, half), { ...cut(1, half), nodes: [2, 1], geometry: [at(2 / 3), at(1 / 3)] }])
  assert.equal(facing.graph.edges.length, 2)
  for (const e of facing.graph.edges) assert.deepEqual([e.bikeF?.type, e.bikeB], ['lane', null])
})

// ---------- BUG-6
test('BUG-6: every city leaves out a street in a tunnel and names it; one that asks counts its metres and leaves out paths too', async () => {
  // Asked for as Baku asks: without `noTunnels` in its rules this fails, and no pack needs to be built to see it. The same tunnel as a cycleway stays in a city that does not ask.
  const cycleway = () => bakuOsm().map((o) => (o.id === CASES.tunnel ? { ...o, tags: { ...o.tags, highway: 'cycleway' } } : o)), asked = await packOf(NORTH, bakuOsm(), city(() => RULES)), other = await packOf(NORTH, bakuOsm()), kept = await packOf(NORTH, cycleway()), gone = await packOf(NORTH, cycleway(), city(() => RULES)), KEY = 'streets in a tunnel, left out, metres'
  // The build joins the tunnel to the street before it, so look at the ground where it runs and not at its number.
  const { toLocal } = projection(asked.info.origin), line = (name: 'tunnel' | 'aboveTunnel') => new Line(bakuCase(name).geometry!.map((g) => toLocal(g.lon, g.lat))), above = line('aboveTunnel'), tunnel = line('tunnel')
  const inside = Array.from({ length: Math.floor(tunnel.length) - 4 }, (_, s) => tunnel.place(s + 2).p), under = inside.filter((p) => above.nearest(p).d < 2)
  const at = ({ graph }: { graph: LaneGraph }, p: Vec) => [...graph.around(p, 0)].filter((e) => e.line.nearest(p).d < 0.5).map((e) => e.src.name)
  assert.ok(inside.every((p) => at(kept, p).includes('Babək prospekti')), 'without the switch a path in a tunnel lies on the ground'); assert.ok(inside.every((p) => !at(gone, p).includes('Babək prospekti')), 'and with it, not'); assert.equal(kept.report[KEY], undefined)
  assert.ok(inside.every((p) => !at(other, p).includes('Babək prospekti')), 'a street in a tunnel goes in every city'); assert.deepEqual(other.report['streets in tunnels, left out'], { [`Babək prospekti (way ${CASES.tunnel})`]: 1 })
  assert.ok(inside.every((p) => !at(asked, p).includes('Babək prospekti'))); assert.ok(asked.streets.edges.some((e) => e.name === 'Babək prospekti'), 'its open ends stay')
  assert.ok(under.length > 0); assert.ok(under.every((p) => asked.graph.locate(p)?.edge.src.way === CASES.aboveTunnel), 'whoever crosses there is on the road above')
  const left = asked.report[KEY] as Record<string, number>; assert.deepEqual(Object.keys(left), ['Babək prospekti']); assert.ok(Math.abs(left['Babək prospekti'] - tunnel.length) <= 1, `${left['Babək prospekti']} m`)
})
test('BUG-6: a tunnel under a square goes, a street through a building stays, and so does the rest of the street', async () => {
  const { streets, report } = await centre, on = (name: keyof typeof CASES) => streets.edges.some((e) => e.way === CASES[name])
  assert.deepEqual([on('tunnelUnderSquare'), on('twoWayLaneRight')], [false, true]); assert.ok(streets.edges.some((e) => e.name === 'Dilarə Əliyeva küçəsi'))
  assert.deepEqual(Object.keys(report['streets in a tunnel, left out, metres'] as object), ['Mirzəağa Əliyev küçəsi'])
  assert.equal(RULES.noTunnels, 'paths too', 'a bikeway in a tunnel would be drawn across the street above it')
  const through = bakuCase('throughBuilding'), alone = await packOf(CENTRE, [through], city(() => RULES)); assert.equal(alone.streets.edges.length, 1)
})

// ---------- What a city may add
test('the pack keeps how a height is known, the sea, second names, bands for grades, and what the map says of ways on foot', async () => {
  const square = (x: number, y: number): Vec[] => [[x, y], [x + 20, y], [x + 20, y + 20], [x, y + 20]], sea = { rings: [[[0, -900], [900, -900], [900, 0]] as Vec[]], level: { level: -28.5, source: 'made up', date: DAY } }
  const heights: Record<number, number> = {}
  const full = await packOf(CENTRE, bakuOsm(), city(({ pt }) => ({
    buildings: [{ ring: square(-400, -700), holes: [], h: 20, how: 'mapped' }, { ring: square(-300, -700), holes: [[[-295, -695], [-290, -695], [-290, -690]]], h: 12, how: 'floors' }, { ring: square(-200, -700), holes: [], h: 9 }],
    sea, names: { 'İstiqlaliyyət küçəsi': { en: 'Istiglaliyyat Street' }, 'Nowhere': { en: 'Nowhere' } },
    walk: (t) => ({ ...(t.name ? { name: t.name } : {}), ...(t.bicycle === 'yes' ? {} : { bikes: t.bicycle === 'no' ? 'no' as const : 'unsaid' as const }) }),
    grades: (graph, land) => { for (const e of graph.edges.slice(0, 5)) heights[e.id] = land(...e.line.place(0).p); return Object.fromEntries(graph.edges.slice(0, 5).map((e) => [e.id, 0.03])) },
  })))
  assert.deepEqual(full.buildings.sort((a, b) => a.id - b.id).map((b) => [b.h, b.how, b.holes?.length]), [[20, 'mapped', undefined], [12, 'floors', 1], [9, undefined, undefined]])
  assert.deepEqual(full.report['building heights'], { mapped: 1, floors: 1, "as the city's source": 1 })
  assert.deepEqual([full.streets.sea, full.info.sea], [sea.rings, sea.level]); assert.ok(full.ground.isSea(700, -600)); assert.ok(!full.ground.isSea(100, -300), 'low land is land')
  assert.deepEqual(full.streets.names, { 'İstiqlaliyyət küçəsi': { en: 'Istiglaliyyat Street' } }, 'only names that are used here')
  assert.equal(Object.keys(full.data.grades!).length, 5); assert.ok(Object.values(heights).every((z) => Math.abs(z + 20) < 0.01), 'the city is given the ground as the pack has it'); assert.ok((full.report['grade, km'] as Record<string, number>)['not known'] > 0)
  assert.ok(full.streets.walks.some((w) => w.name === 'Nizami küçəsi' && w.bikes === 'unsaid')); assert.ok(full.streets.walks.some((w) => w.kind === 'steps' && w.bikes === 'unsaid'))
  // A city that says none of it gets a pack without a trace of it.
  const { streets, data, info } = await centre
  assert.deepEqual([streets.sea, streets.names, data.grades, info.sea], [undefined, undefined, undefined, undefined]); assert.ok(streets.walks.every((w) => !('name' in w) && !('bikes' in w)))
})
