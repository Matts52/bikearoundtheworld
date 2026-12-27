// Scores and routes where most limits and signs are unknown: the ruling for FRQ-13, on real blocks of Baku and on small made-up streets.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { projection, type Vec } from '../src/geo/coords.ts'
import { rng } from '../src/geo/random.ts'
import { Router } from '../src/route/router.ts'
import { crossingStress, isOpen, lanesAcross, NOBODY_KNOWS, nobodyKnows, type Stress, streetStress, stressName, usualLimits } from '../src/route/stress.ts'
import { CITIES, type CitySettings, type FactSource } from '../src/world/cities.ts'
import type { City } from '../src/world/city.ts'
import { type Dir, type Edge, LaneGraph } from '../src/world/graph.ts'
import { Ground } from '../src/world/ground.ts'
import type { Bikeway, PackBike, PackCity, PackEdge, PackStreets } from '../src/world/pack.ts'
import { bakuCase, CASES } from './baku-fixture.ts'
import { load, saskatoon, skip } from './load.ts'

const KM = 1.609344, DEFAULT = 60, map: FactSource = { name: 'OpenStreetMap', kind: 'map', silence: 'unknown' }
/** A city read from a map. The limit assumed where none is posted, km/h, is one number. */
const settings = (kmh = DEFAULT): CitySettings => ({ ...CITIES[1], id: 'made-up', speed: kmh / KM, facts: { ...CITIES[1].facts, bikeways: map, speeds: map, signals: map, signs: map, ground: { name: 'made up', kind: 'model', silence: 'unknown' } } })
const type = (t: Bikeway): PackBike => ({ type: t, parkingBarrier: false, barrier: '', year: 0, disputed: false, date: '' })
type Street = Partial<PackEdge> & { pts: Vec[]; kmh?: number; stone?: true; bike?: [Bikeway | null, Bikeway | null]; band?: number }
/** A city from a list of streets, joined where their ends meet. */
function made(list: Street[], { kmh = DEFAULT, stops = [], z = () => 0 }: { kmh?: number; stops?: [edge: number, at: Vec][]; z?: (x: number, y: number) => number } = {}): City {
  const nodes: Vec[] = [], node = (p: Vec) => { const i = nodes.findIndex((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.5); return i < 0 ? nodes.push(p) - 1 : i }, data: PackCity = { bike: {}, speed: {}, signals: [], stops: [], bans: [], crosswalks: [], treeShapes: {}, species: [], dates: { parkTrees: '', bikeways: '', speeds: '', stops: '', signals: '', buildings: '' } }
  const edges = list.map(({ kmh: limit, bike, band, ...s }, i): PackEdge => {
    if (limit) data.speed[i] = { mph: limit / KM, assumedDefault: false, date: '2026-12-27' }
    if (bike) data.bike[i] = { f: bike[0] && type(bike[0]), b: bike[1] && type(bike[1]) }
    if (band !== undefined) (data.grades ??= {})[i] = band
    return { a: node(s.pts[0]), b: node(s.pts.at(-1)!), way: i, name: `S${i}`, kind: 'street', cls: 'residential', fwd: 1, back: s.oneway ? 0 : 1, mid: 0, busF: 0, busB: 0, lanesKnown: true, oneway: false, bikeBack: false, bikeOk: true, bikeLeft: false, parkL: false, parkR: false, roomL: 30, roomR: 30, bridge: false, crossF: false, crossB: false, ...s }
  })
  data.stops = stops.map(([edge, at]) => ({ edge, node: node(at) }))
  const xs = nodes.map((p) => p[0]), ys = nodes.map((p) => p[1]), [w, s, e, n] = [Math.min(...xs) - 100, Math.min(...ys) - 100, Math.max(...xs) + 100, Math.max(...ys) + 100], step = Math.max(5, (e - w) / 400), nx = Math.ceil((e - w) / step) + 2, ny = Math.ceil((n - s) / step) + 2
  const heights = new Int16Array(nx * ny).map((_, k) => Math.round(z(w + (k % nx) * step, s + Math.floor(k / nx) * step) * 100)), own = settings(kmh), streets: PackStreets = { nodes, edges, tracks: [], areas: [], walks: [], places: [] }
  return { settings: own, info: { bounds: [w, s, e, n] }, streets, data, ground: new Ground(heights, { x: w, y: s, step, nx, ny }), graph: new LaneGraph(streets, data, own) } as unknown as City
}
const at = (s: Stress) => (s.low === undefined || s.low === s.level ? `${s.level}` : `${s.low}-${s.level}`)

// Kilometres of street by class and limit, as the ruling counted them on the map of 2026-12-27. Laid out far from everything else.
const MAPPED: [string, number, number][] = [['trunk', 60, 9.1], ['residential', 20, 0.6], ['residential', 30, 4.4], ['residential', 40, 0.5], ['residential', 50, 0.5], ['residential', 60, 9.2], ['secondary', 50, 1.8], ['secondary', 60, 4.8], ['primary', 40, 0.4], ['primary', 60, 9.8], ['living_street', 20, 1.7], ['living_street', 30, 2.8], ['living_street', 40, 3.7], ['tertiary', 20, 0.4], ['tertiary', 50, 0.8], ['tertiary', 60, 1.9]]
const usual: Street[] = MAPPED.map(([cls, kmh, km], i) => ({ cls, kmh, pts: [[5000, 5000 + 100 * i], [5000 + km * 1000, 5000 + 100 * i]] }))
/** The streets of the fixture, by the tags that matter to a score. The real reader of tags is the pipeline's, and has its own tests. */
const toLocal = projection({ lon: 49.844, lat: 40.369 }).toLocal, NAMES = ['twoWayTrackRight', 'twoWayLaneLeft', 'twoWayLaneRight', 'laneLeftWithCars', 'shoulder', 'shoulderBothWays', 'oldCityLane', 'limit', 'noLimit'] as const
const real = NAMES.map((name): Street => {
  const w = bakuCase(name), t = w.tags!, side = (s: string) => ({ track: 'separated', lane: 'lane' } as Record<string, Bikeway>)[t[`cycleway:${s}`] ?? t['cycleway:both'] ?? t.cycleway] ?? null, oneway = t.oneway === 'yes', both = t['oneway:bicycle'] === 'no', own = side('right') ?? side('left'), lanes = Number(t.lanes ?? 0), bus = oneway ? Number(t['lanes:bus'] ?? 0) : 0
  const park = (s: string) => { const v = t[`parking:${s}`] ?? t['parking:both']; return v === undefined ? null : !/^no/.test(v) }
  return { pts: w.geometry!.map((g) => toLocal(g.lon, g.lat)), way: w.id, name: t.name ?? '', cls: t.highway, kmh: Number(t.maxspeed) || undefined, oneway, bikeBack: both, fwd: oneway ? Math.max(1, (lanes || 1) - bus) : Math.max(1, lanes / 2), back: oneway ? 0 : Math.max(1, lanes / 2), busF: bus, lanesKnown: lanes > 0, bikeLeft: oneway && !side('right') && !!side('left'), ...(both && own ? { bikeTogether: true as const } : {}), parkL: park('left'), parkR: park('right'), bike: [own, oneway ? (both ? own : null) : side('left')] }
})
const baku = (kmh = DEFAULT) => made([...real, ...usual], { kmh }), piece = (c: City, name: (typeof NAMES)[number]) => c.graph.edges.find((e) => e.src.way === CASES[name])!

test('the streets of the fixture get the scores the ruling gave them by hand, in both directions', () => {
  const c = baku(), score = (name: (typeof NAMES)[number], dir: Dir = 1) => at(streetStress(c.graph, piece(c, name), dir))
  assert.deepEqual([score('twoWayLaneLeft'), score('twoWayLaneLeft', -1)], ['3', '3']); assert.deepEqual([score('twoWayLaneRight'), score('twoWayLaneRight', -1)], ['2-3', '2-3'])
  assert.deepEqual([score('twoWayTrackRight'), score('twoWayTrackRight', -1)], ['1', '1']); assert.equal(score('laneLeftWithCars'), '3'); assert.equal(score('oldCityLane'), '2-4'); assert.equal(score('limit'), '2')
  // A shoulder is no bikeway: the rider shares with cars.
  for (const n of ['shoulder', 'shoulderBothWays'] as const) assert.match(streetStress(c.graph, piece(c, n), 1).reason, /No bike lane on the map: you share with cars/)
})
test('the ends of the range are the usual limits of the class, and a class with too few falls back on the law', () => {
  const c = made([...usual, { pts: [[0, 0], [100, 0]] }, { pts: [[0, 50], [100, 50]], cls: 'residential_link' }, { pts: [[0, 90], [100, 90]], cls: 'unclassified' }, { pts: [[0, 200], [300, 200]], cls: 'unclassified', kmh: 80 }]), n = usual.length, ends = (i: number) => { const u = usualLimits(c.graph, c.graph.edges[i]); return [Math.round(u.low * KM), Math.round(u.high * KM)] }
  assert.deepEqual(ends(n), [30, 60]); assert.deepEqual(ends(n + 1), [30, 60], 'slip roads count with their class'); assert.deepEqual(ends(MAPPED.findIndex(([k]) => k === 'living_street')), [20, 60])
  assert.deepEqual(ends(n + 2), [60, 80], '300 m is too little to go by, but the highest one seen still counts')
})
test('take a speed limit away and the score is never lower', () => {
  const more: Street[] = []
  for (const cls of ['trunk', 'secondary', 'tertiary', 'residential', 'living_street', 'unclassified']) for (const kmh of [20, 30, 40, 50, 60, 70, 90]) for (const bike of [null, 'lane', 'buffered', 'shared', 'separated'] as const) for (const fwd of [1, 2, 3]) more.push({ cls, kmh, fwd, back: fwd, lanesKnown: fwd > 1, bike: [bike, bike], parkL: null, pts: [[0, 7 * more.length], [15, 7 * more.length]] })
  for (const kmh of [60, 50]) {
    const g = made([...real, ...usual, ...more], { kmh }).graph; let n = 0
    for (const e of g.edges) if (e.speed) for (const dir of [1, -1] as Dir[]) { const known = streetStress(g, e, dir), bare = streetStress(g, { ...e, speed: null }, dir); n++; assert.ok(bare.level >= known.level, `${e.src.cls} ${Math.round(e.speed.mph * KM)}: ${known.level} became ${bare.level}`); assert.ok((bare.low ?? bare.level) <= bare.level); if (bare.low !== undefined) assert.ok(bare.unknown.includes('speed limit') && bare.atLeast) }
    assert.ok(n > 1000)
  }
  // The same for a crossing: the other street loses its limit.
  for (const kmh of [20, 30, 50, 60]) { const c = made([...usual, { pts: [[0, 0], [0, -100]] }, { pts: [[-100, 0], [0, 0]], name: 'Big', kmh }, { pts: [[0, 0], [100, 0]], name: 'Big', kmh }]), g = c.graph, e = g.edges[usual.length], known = crossingStress(g, e, -1)!; for (const o of g.edges) if (o.src.name === 'Big') o.speed = null; const bare = crossingStress(g, e, -1)!; assert.ok(bare.level >= known.level); assert.ok(bare.unknown.includes('speed limit')) }
})
test('from 60 to 50 is one number, and it moves the streets of a class with no 60 on the map, and no others', () => {
  const all = (kmh: number) => { const n = usual.length, c = made([...usual, ...['living_street', 'residential', 'primary'].map((cls, i): Street => ({ cls, pts: [[0, 50 * i], [100, 50 * i]] }))], { kmh }); return [0, 1, 2].map((i) => stressName(streetStress(c.graph, c.graph.edges[n + i], 1))) }
  assert.deepEqual(all(60), ['Not known: Easy to Hard', 'Not known: Easy to Hard', 'Hard+']); assert.deepEqual(all(50), ['Not known: Easy to Busy', 'Not known: Easy to Hard', 'Hard+'])
})
test('the words say what is not known, and what it would be', () => {
  const c = baku(), open = streetStress(c.graph, piece(c, 'oldCityLane'), 1), same = streetStress(c.graph, piece(c, 'twoWayLaneLeft'), 1)
  assert.match(`${stressName(open)}. ${open.reason}`, /^Not known: Easy to Hard\. No speed limit on the map\. Easy at 30 km\/h, Hard at 60\. /); assert.match(`${stressName(same)}. ${same.reason}`, /^Busy\+\. No limit on the map; Busy at every usual limit here\. /)
  assert.ok(isOpen(open) && !isOpen(same)); assert.doesNotMatch(open.reason + same.reason, /assumed\) *$|km\/h \(assumed\)/)
})

/** What a second of riding on a street is weighed at, for the choice of route. */
const weight = (c: City, id: number) => { const r = new Router(c) as unknown as { effort(e: Edge, d: Dir): number; ride(e: Edge, d: Dir): number }, e = c.graph.edges[id]; return r.effort(e, 1) / r.ride(e, 1) }
test('a street without a limit costs the average of its class, no more and no less', () => {
  const n = usual.length, c = made([...usual, ...['residential', 'trunk', 'living_street'].map((cls, i): Street => ({ cls, pts: [[0, 50 * i], [100, 50 * i]] }))]), mean = (cls: string) => { const own = MAPPED.map((m, i) => ({ m, w: weight(c, i) })).filter(({ m }) => m[0] === cls); return own.reduce((s, { m, w }) => s + m[2] * w, 0) / own.reduce((s, { m }) => s + m[2], 0) }
  // The lengths above are rounded to 0.1 km, the ruling's were not.
  for (const [i, cls, says] of [[0, 'residential', 3.54], [1, 'trunk', 5], [2, 'living_street', 1.15]] as const) { const w = weight(c, n + i); assert.ok(Math.abs(w - mean(cls)) < 1e-6, cls); assert.ok(Math.abs(w - says) < 0.03, `${cls}: ${w.toFixed(3)}, and ${says} by the ruling's own count`) }
})
test('hide the limits of half the streets: routes use them less than if they were known to be slow, more than if known to be fast', () => {
  // How much less or more depends on the net. With many streets known to be easy close by, a known one is rightly taken first. On the rough map of Baku the metres were the same within 2% (not in this test).
  const rnd = rng(11), N = 12, list: Street[] = []
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) for (const [dx, dy] of [[1, 0], [0, 1]]) if (i + dx < N && j + dy < N) list.push({ pts: [[i * 100, j * 100], [(i + dx) * 100, (j + dy) * 100]], kmh: rnd() < 1 / 3 ? 30 : 60, name: dx ? `Row ${j}` : `Column ${i}` })
  const spot = (): Vec => [rnd() * (N - 1) * 100, rnd() * (N - 1) * 100], trips = Array.from({ length: 80 }, () => [spot(), spot()]).filter(([a, b]) => Math.hypot(a[0] - b[0], a[1] - b[1]) > 400), gone = list.map(() => rnd() < 0.5)
  for (const mode of ['calm', 'direct'] as const) {
    const [slow, hidden, fast] = [30, undefined, 60].map((kmh) => { const r = new Router(made(list.map((s, i) => (gone[i] ? { ...s, kmh } : s)))); return trips.reduce((sum, t) => sum + r.find(t, mode)!.runs.reduce((m, u) => m + (gone[u.edge] ? Math.abs(u.s1 - u.s0) : 0), 0), 0) })
    assert.ok(slow > hidden * 1.05 && hidden > fast * 1.05, `${mode}: ${[slow, hidden, fast].map(Math.round)}`)
  }
})

const CROSS: Vec = [0, 0], big = (more: Partial<Street> = {}): Street[] => [{ pts: [[-200, 0], CROSS], name: 'Big', cls: 'trunk', lanesKnown: false, kmh: 60, ...more }, { pts: [CROSS, [200, 0]], name: 'Big', cls: 'trunk', lanesKnown: false, kmh: 60, ...more }], small: Street[] = [{ pts: [[0, -200], CROSS], name: 'Small', kmh: 30 }, { pts: [CROSS, [0, 200]], name: 'Small', kmh: 30 }]
test('an uncounted main road is as wide as its next piece, else as wide as such roads are, and never two lanes', () => {
  const over = (list: Street[]) => { const g = made([...small, ...list]).graph; return { ...lanesAcross(g, g.edges[2]), stress: crossingStress(g, g.edges[0], 1)! } }
  const next = over([...big(), { pts: [[-500, 0], [-200, 0]], name: 'Big', cls: 'trunk', fwd: 3, back: 3, kmh: 60 }]); assert.deepEqual([next.lanes, next.from, next.stress.level], [6, 'next piece', 4]); assert.match(next.stress.reason, /6 lanes \(as on its next piece\)/); assert.ok(next.stress.unknown.includes('number of lanes'))
  const alone = over(big()); assert.deepEqual([alone.lanes, alone.from, alone.stress.level], [4, 'class', 3]); assert.equal(over(big({ oneway: true, busF: 1 })).lanes, 3, 'two of its own and one for buses')
  assert.deepEqual(over(big({ lanesKnown: true, fwd: 2, back: 2 })).from, 'map'); assert.equal(over(big({ cls: 'residential' })).lanes, 2)
  // A street without a limit is crossed at the highest usual one, and its low end is kept.
  const open = crossingStress(made([...usual, ...small, ...big({ cls: 'living_street', kmh: undefined, lanesKnown: true })]).graph, made([...usual, ...small]).graph.edges[usual.length], 1)!; assert.equal(at(open), '1-2')
})
test('where nobody knows who must stop, the rider is told, loses two seconds, and it is counted', () => {
  const list = [...small, ...big()], ride = (c: City) => new Router(c).find([[0, -150], [0, 150]], 'shortest')!, c = made(list), r = ride(c)
  assert.ok(nobodyKnows(c.graph, c.graph.edges[0], 1)); assert.deepEqual([r.missing.junctions, r.missing.nobodyKnows], [1, 1]); assert.equal(r.watch.filter((w) => w.text.includes(NOBODY_KNOWS.slice(0, -1))).length, 1); assert.doesNotMatch(r.watch.map((w) => w.text).join(), /no sign\b|has a sign|does not stop/i)
  // Both arms of the other street have a stop sign on the map: known, and no wait.
  const signed = made(list, { stops: [[2, CROSS], [3, CROSS]] }), q = ride(signed); assert.ok(!nobodyKnows(signed.graph, signed.graph.edges[0], 1)); assert.deepEqual([q.missing.junctions, q.missing.nobodyKnows], [1, 0]); assert.ok(Math.abs(r.seconds - q.seconds - 2) < 1e-6)
  assert.ok(nobodyKnows(made(list, { stops: [[2, CROSS]] }).graph, c.graph.edges[0], 1), 'one sign of two leaves the other open')
  // Your own sign is known, and then the wait is that of a stop.
  assert.ok(!nobodyKnows(made(list, { stops: [[0, CROSS]] }).graph, c.graph.edges[0], 1))
  // Over a smaller street too: riders on an avenue must not learn that side streets wait.
  const avenue = new Router(c).find([[-150, 0], [150, 0]], 'shortest')!; assert.equal(avenue.missing.nobodyKnows, 1); assert.ok(avenue.watch.some((w) => w.text === NOBODY_KNOWS))
})
test('the summary keeps open metres out of every level, and names the hardest part that is known', () => {
  const c = made([...usual, { pts: [[0, 0], [300, 0]], name: 'Open' }, { pts: [[300, 0], [500, 0]], name: 'Quiet', kmh: 30 }, { pts: [[500, 0], [600, 0]], name: 'Main', cls: 'primary' }, { pts: [[600, 0], [700, 0]], name: 'Stones', kmh: 30, stone: true }]), r = new Router(c).find([[1, 0], [699, 0]], 'shortest')!, m = r.missing, close = (x: number, y: number) => assert.ok(Math.abs(x - y) < 3, `${x} for ${y}`)
  close(m.open, 299); close(m.couldBe[4], 299); close(m.noLimit, 399); close(r.byLevel[4], 100); close(r.byLevel[2], 299); close(m.stone, 99); assert.ok(Math.abs(Object.values(r.byLevel).reduce((s, x) => s + x, m.open) - r.length) < 1e-6)
  assert.equal(r.worst!.where, 'Main'); assert.ok(r.watch.some((w) => w.kind === 'surface' && w.text === 'Stone paving on Stones: rough, slippery when wet. Brake before it, not on it')); assert.ok(r.watch.some((w) => /^Open\. Not known: Easy to Hard\. /.test(w.text)))
  const all = new Router(c).find([[1, 0], [299, 0]], 'shortest')!; assert.equal(all.worst, null, 'nothing is known, so nothing is called the hardest part'); assert.ok(all.atLeast)
})
test('"lower stress" takes a street known to be easy before one that may be hard, and stone and climbs cost what they should', () => {
  const block = (south: Partial<Street>, north: Partial<Street> = {}, z?: (x: number, y: number) => number) => new Router(made([...usual, { pts: [[-100, 0], [0, 0]], kmh: 30 }, { pts: [[300, 0], [400, 0]], kmh: 30 }, { pts: [[0, 0], [0, -60], [300, -60], [300, 0]], name: 'South', kmh: 30, ...south }, { pts: [[0, 0], [0, 70], [300, 70], [300, 0]], name: 'North', kmh: 30, ...north }], { z })).find([[-90, 0], [390, 0]], 'calm')!.steps.map((s) => s.street).filter((s) => s === 'South' || s === 'North')[0]
  assert.equal(block({}), 'South'); assert.equal(block({ kmh: undefined }), 'North'); assert.equal(block({ kmh: 60 }), 'North'); assert.equal(block({ kmh: undefined }, { kmh: 60 }), 'South', 'unknown is not as bad as known to be hard'); assert.equal(block({ stone: true }), 'North')
})
test('hills that are estimates: only the certain part of a climb counts, and a way down is warned of at its worst', () => {
  const hill = (band: number | undefined, grade: number) => new Router(made([{ pts: [[0, 0], [200, 0]], kmh: 30, band }, { pts: [[200, 0], [400, 0]], kmh: 30, band: band === undefined ? 0 : band }], { z: (x) => Math.min(200, Math.max(0, x)) * grade })), cost = (r: Router) => (r as unknown as { effort(e: Edge, d: Dir): number; city: City }).effort((r as unknown as { city: City }).city.graph.edges[0], 1), ride = (r: Router) => (r as unknown as { ride(e: Edge, d: Dir): number }).ride((r as unknown as { city: City }).city.graph.edges[0], 1)
  const per = (band: number | undefined) => { const r = hill(band, 0.1); return cost(r) / ride(r) }
  assert.ok(Math.abs(per(0) - per(0.03) - 0.18) < 0.01, 'three points less'); assert.ok(Math.abs(per(0) - per(undefined) - 0.3) < 0.01, 'no known grade, no surcharge'); assert.equal(per(0.05), per(0.08))
  const down = (band: number | undefined, grade: number) => { const r = hill(band, grade).find([[199, 0], [1, 0]], 'shortest')!; return { m: r.missing, text: r.watch.find((w) => w.kind === 'hill')?.text } }
  assert.equal(down(0.03, 0.06).text, 'The way down here may be steep: about 6%, give or take 3, an estimate. Brake before it, not on it'); assert.equal(down(0.01, 0.06).text, undefined); assert.equal(down(undefined, 0.1).text, 'The way down here may be steep: nobody knows how steep. Brake before it, not on it')
  assert.ok(Math.abs(down(0.03, 0.06).m.climbBand - 198 * 0.03) < 0.1); assert.ok(down(undefined, 0.06).m.noGrade > 190); assert.match(hill(0.02, 0.1).find([[1, 0], [199, 0]], 'shortest')!.watch.find((w) => w.kind === 'hill')!.text, /^Steepest climb: about 10%, give or take 2, an estimate$/)
})
test('a two-way bikeway beside a one-way street: its own score, kerb and warnings in each direction', () => {
  const west: Street = { pts: [[0, 0], [100, 0]], name: 'Two', oneway: true, bikeBack: true, bikeTogether: true, bikeLeft: true, bike: ['lane', 'lane'], kmh: 30, parkL: true, parkR: false }, side: Street[] = [0, 100, 200, 300].map((x) => ({ pts: [[x, 0], [x, 80]], kmh: 30 }))
  const c = made([...[0, 100, 200].map((x): Street => ({ ...west, pts: [[x, 0], [x + 100, 0]] })), ...side]), g = c.graph
  for (const dir of [1, -1] as Dir[]) assert.match(streetStress(g, g.edges[0], dir).reason, /beside parked cars, 1 lane your way/); const free = made([{ ...west, parkL: false, parkR: true }]).graph; assert.match(streetStress(free, free.edges[0], -1).reason, /no parking beside it/)
  const against = new Router(c).find([[295, 0], [5, 0]], 'shortest')!.watch.map((w) => w.text), along = new Router(c).find([[5, 0], [295, 0]], 'shortest')!.watch.map((w) => w.text)
  assert.ok(against.includes('Two is one-way against you; its bikeway, on your right, runs both ways')); assert.equal(against.filter((t) => /Drivers turning here may not look your way/.test(t)).length, 1, 'junctions 100 m apart are one warning')
  assert.ok(along.includes('The bikeway on Two is on the left. Watch for cars turning left across it, and for doors on that side')); assert.ok(!along.some((t) => /look your way/.test(t)))
  const track = made([{ ...west, bike: ['separated', 'separated'], kmh: undefined }]).graph; for (const dir of [1, -1] as Dir[]) assert.equal(at(streetStress(track, track.edges[0], dir)), '1')
})
test('San Francisco and Saskatoon have no ranges, no unknown junctions and no estimates', { skip: skip || saskatoon.skip }, () => {
  for (const c of [load(), saskatoon.load()]) {
    const { graph: g, info } = c, r = new Router(c)
    for (const e of g.edges) for (const d of [1, -1] as Dir[]) { assert.equal(r.stressOf(e, d).low, undefined); assert.equal(r.crossingOf(e, d)?.low, undefined); assert.ok(!nobodyKnows(g, e, d)) }
    const pt = projection(info.origin).toLocal, m = r.find(c.settings.ride.stops.map(([lon, lat]) => pt(lon, lat)), 'calm')!.missing; assert.deepEqual([m.open, m.nobodyKnows, m.climbBand, m.noGrade, m.stone, m.crossing], [0, 0, 0, 0, 0, null]); assert.ok(m.junctions > 3)
  }
})
