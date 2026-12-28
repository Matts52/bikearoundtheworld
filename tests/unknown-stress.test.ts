// Scores and routes where most limits and signs are unknown: the ruling for FRQ-13, on real blocks of Baku and on small made-up streets.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { projection, type Vec } from '../src/geo/coords.ts'
import { rng } from '../src/geo/random.ts'
import { fromGpx, toGpx } from '../src/route/gpx.ts'
import { Router } from '../src/route/router.ts'
import { crossingStress, isOpen, lanesAcross, nobodyKnows, type Stress, streetStress, stressName, unsaid, usualLimits } from '../src/route/stress.ts'
import type { CityLaw } from '../src/world/cities.ts'
import type { City } from '../src/world/city.ts'
import { evidence } from '../src/world/evidence.ts'
import { type Dir, type Edge, LaneGraph } from '../src/world/graph.ts'
import type { Bikeway } from '../src/world/pack.ts'
import { bakuCase, CASES } from './baku-fixture.ts'
import { load, pack, saskatoon, skip } from './load.ts'
import { DEFAULT, KM, made, type Street } from './made-city.ts'

const bakuPack = pack('baku'), dated = (list: Street[]) => { const c = made(list); c.info.sources = { streets: { name: '', licence: '', taken: '2026-12-27', url: '' } }; return c }
const at = (s: Stress) => (s.low === undefined || s.low === s.level ? `${s.level}` : `${s.low}-${s.level}`)

// Kilometres of street by class and limit, as the ruling counted them on the map of 2026-12-27. Laid out far from everything else.
const MAPPED: [string, number, number][] = [['trunk', 60, 9.1], ['residential', 20, 0.6], ['residential', 30, 4.4], ['residential', 40, 0.5], ['residential', 50, 0.5], ['residential', 60, 9.2], ['secondary', 50, 1.8], ['secondary', 60, 4.8], ['primary', 40, 0.4], ['primary', 60, 9.8], ['living_street', 20, 1.7], ['living_street', 30, 2.8], ['living_street', 40, 3.7], ['tertiary', 20, 0.4], ['tertiary', 50, 0.8], ['tertiary', 60, 1.9]]
const usual: Street[] = MAPPED.map(([cls, kmh, km], i) => ({ cls, kmh, pts: [[5000, 5000 + 100 * i], [5000 + km * 1000, 5000 + 100 * i]] }))
/** The streets of the fixture, by the tags that matter to a score. The real reader of tags is the pipeline's, and has its own tests. */
const toLocal = projection({ lon: 49.844, lat: 40.369 }).toLocal, NAMES = ['twoWayTrackRight', 'twoWayLaneLeft', 'twoWayLaneRight', 'laneLeftWithCars', 'shoulder', 'shoulderBothWays', 'oldCityLane', 'limit', 'noLimit'] as const
const real = NAMES.map((name): Street => {
  const w = bakuCase(name), t = w.tags!, side = (s: string) => ({ track: 'separated', lane: 'lane' } as Record<string, Bikeway>)[t[`cycleway:${s}`] ?? t['cycleway:both'] ?? t.cycleway] ?? null, oneway = t.oneway === 'yes', both = t['oneway:bicycle'] === 'no', own = side('right') ?? side('left'), lanes = Number(t.lanes ?? 0), bus = oneway ? Number(t['lanes:bus'] ?? 0) : 0
  const park = (s: string) => { const v = t[`parking:${s}`] ?? t['parking:both']; return v === undefined ? null : !/^no/.test(v) }
  return { pts: w.geometry!.map((g) => toLocal(g.lon, g.lat)), way: w.id, name: t.name ?? '', cls: t.highway, kmh: Number(t.maxspeed) || undefined, oneway, bikeBack: both, fwd: oneway ? Math.max(1, (lanes || 1) - bus) : Math.max(1, lanes / 2), back: oneway ? 0 : Math.max(1, lanes / 2), busF: bus, lanesKnown: lanes > 0, bikeLeft: oneway && !side('right') && !!side('left'), ...(both && own ? { bikeBoth: 'right' as const } : {}), parkL: park('left'), parkR: park('right'), bike: [own, oneway ? (both ? own : null) : side('left')] }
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
  assert.deepEqual(all(60), ['Not known: Easy to Hard', 'Not known: Easy to Hard', 'Hard+']); assert.deepEqual(all(50), ['Not known: Easy or Busy', 'Not known: Easy to Hard', 'Hard+'])
})
test('the words say what is not known, and what it would be', () => {
  const c = baku(), open = streetStress(c.graph, piece(c, 'oldCityLane'), 1), same = streetStress(c.graph, piece(c, 'twoWayLaneLeft'), 1)
  assert.match(`${stressName(open)}. ${open.reason}`, /^Not known: Easy to Hard\. No speed limit on the map\. Easy at 30 km\/h, Hard at 60\. /); assert.equal(stressName({ ...open, low: 2, level: 3 }), 'Not known: Easy or Busy'); assert.match(`${stressName(same)}. ${same.reason}`, /^Busy\+\. No limit on the map; Busy at every usual limit here\. /)
  assert.ok(isOpen(open) && !isOpen(same)); assert.doesNotMatch(open.reason + same.reason, /assumed\) *$|km\/h \(assumed\)/)
})

/** What a second of riding on a street is weighed at, for the choice of route. */
const weight = (c: City, id: number) => { const r = new Router(c) as unknown as { effort(e: Edge, d: Dir): number; ride(e: Edge, d: Dir): number }, e = c.graph.edges[id]; return r.effort(e, 1) / r.ride(e, 1) }
test('a living street without a limit is never called easy: the law has 20 km/h only where the zone\'s sign stands', () => {
  const zone = { speed: 20 / KM, article: '50', since: '2010-07-02' }, list: Street[] = [...usual, { pts: [[0, 0], [100, 0]], cls: 'living_street' }, { pts: [[0, 50], [100, 50]], cls: 'living_street', kmh: 20 }], n = usual.length, say = (law?: CityLaw) => { const { graph: g } = made(list, { law }), s = streetStress(g, g.edges[n], 1); return `${stressName(s)}. ${s.reason}` }
  assert.match(say({ name: '', asOf: '', rules: {}, zone }), /^Not known: Easy to Hard\. The map calls this a living street: 20 km\/h by law where the zone's sign stands, 60 where it does not\. No bike lane/)
  assert.match(say(), /^Not known: Easy to Hard\. No speed limit on the map\. /, 'no such law, no word of it')
})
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
  assert.ok(nobodyKnows(c.graph, c.graph.edges[0], 1)); assert.deepEqual([r.missing.junctions, r.missing.nobodyKnows, r.missing.nobodyKnowsAt.length], [1, 1, 1]); assert.ok(Math.abs(r.missing.nobodyKnowsAt[0] - 150) < 12, `at ${r.missing.nobodyKnowsAt[0]} m`); assert.equal(r.watch.filter((w) => w.text.includes(unsaid(c.graph).slice(0, -1))).length, 1); assert.doesNotMatch(r.watch.map((w) => w.text).join(), /no sign\b|has a sign|does not stop/i)
  // Both arms of the other street have a stop sign on the map: known, and no wait.
  const signed = made(list, { stops: [[2, CROSS], [3, CROSS]] }), q = ride(signed); assert.ok(!nobodyKnows(signed.graph, signed.graph.edges[0], 1)); assert.deepEqual([q.missing.junctions, q.missing.nobodyKnows], [1, 0]); assert.ok(Math.abs(r.seconds - q.seconds - 2) < 1e-6)
  assert.ok(nobodyKnows(made(list, { stops: [[2, CROSS]] }).graph, c.graph.edges[0], 1), 'one sign of two leaves the other open')
  // Your own sign is known, and then the wait is that of a stop.
  assert.ok(!nobodyKnows(made(list, { stops: [[0, CROSS]] }).graph, c.graph.edges[0], 1))
  // Over a smaller street too: riders on an avenue must not learn that side streets wait.
  const avenue = new Router(c).find([[-150, 0], [150, 0]], 'shortest')!; assert.equal(avenue.missing.nobodyKnows, 1); assert.ok(avenue.watch.some((w) => w.text === unsaid(c.graph)))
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
  assert.equal(down(0.03, 0.06).text, 'May be a steep way down, up to 10%. Slow down before it'); assert.equal(down(0.01, 0.06).text, undefined); assert.equal(down(undefined, 0.1).text, 'May be a steep way down: how steep is not known. Slow down before it')
  assert.ok(Math.abs(down(0.03, 0.06).m.climbBand - 198 * 0.03) < 0.1); assert.ok(down(undefined, 0.06).m.noGrade > 190); assert.match(hill(0.02, 0.1).find([[1, 0], [199, 0]], 'shortest')!.watch.find((w) => w.kind === 'hill')!.text, /^Steepest climb: about 10%$/)
})
test('where hills are estimates the steepest is the steepest known', () => {
  const steep = (band?: number) => new Router(made([{ pts: [[0, 0], [200, 0]], name: 'A', band: 0.02 }, { pts: [[200, 0], [400, 0]], name: 'B', band }], { z: (x) => (x < 200 ? x * 0.04 : 8 + (x - 200) * 0.12) })), up = (band?: number) => steep(band).find([[1, 0], [399, 0]], 'shortest')!.steepest, down = (band?: number) => steep(band).find([[399, 0], [1, 0]], 'shortest')!.descent
  for (const f of [up, down]) { assert.ok(Math.abs(f(0.02) - 0.12) < 0.005); assert.ok(Math.abs(f() - 0.04) < 0.005, `${f()}`); assert.ok(Math.abs(f(0.08) - 0.04) < 0.005, 'known to 8 points is not known') }
})
test('a ride exported over a street of unknown grade leaves its heights out, says where the others are from, and reads back the same', () => {
  const c = made([{ pts: [[0, 0], [200, 0]], name: 'A', band: 0.02 }, { pts: [[200, 0], [400, 0]], name: 'B' }, { pts: [[400, 0], [600, 0]], name: 'C', band: 0.02 }], { z: (x) => x * 0.1 })
  Object.assign(c.info, { origin: { lon: 49.844, lat: 40.369 }, sources: { streets: { taken: '2026-12-27' }, ground: { taken: '2026-12-27' } } }); Object.assign(c.data.dates, { speeds: '2026-12-27', bikeways: '2026-12-27', signals: '2026-12-27', stops: '2026-12-27' })
  const router = new Router(c), r = router.find([[590, 0], [10, 0]], 'shortest')!, text = toGpx(c, r, 'x'), { toLocal: local } = projection(c.info.origin), points = [...text.matchAll(/<(trkpt|wpt) lat="([^"]+)" lon="([^"]+)">(<ele>)?/g)].map((m) => ({ x: local(Number(m[3]), Number(m[2]))[0], ele: !!m[4] }))
  assert.ok(points.some((p) => p.ele) && points.some((p) => !p.ele)); for (const p of points) if (Math.abs(p.x - 200) > 15 && Math.abs(p.x - 400) > 15) assert.equal(p.ele, p.x < 200 || p.x > 400, `${p.x.toFixed(0)} m`)
  assert.match(text, /<trk><name>x<\/name><src>Heights estimated from made up, [^<]+<\/src><trkseg>/); assert.match(text, /Do not plan a hard climb on them/); assert.match(text, /May be a steep way down, up to 12%/); for (const [number] of text.matchAll(/[^>.]*\d+%/g)) assert.match(number, /about|up to/)
  const back = fromGpx(c, router, text), streets = (q: typeof r) => q.runs.map((u) => `${u.edge}:${u.dir}`).filter((k, i, all) => k !== all[i - 1]); assert.deepEqual(streets(back.route), streets(r)); assert.ok(back.missed < 10)
})
test('a two-way bikeway beside a one-way street: its own score, kerb and warnings in each direction', () => {
  const west: Street = { pts: [[0, 0], [100, 0]], name: 'Two', oneway: true, bikeBack: true, bikeBoth: 'left', bikeLeft: true, bike: ['lane', 'lane'], kmh: 30, parkL: true, parkR: false }, side: Street[] = [0, 100, 200, 300].map((x) => ({ pts: [[x, 0], [x, 80]], kmh: 30 }))
  const c = made([...[0, 100, 200].map((x): Street => ({ ...west, pts: [[x, 0], [x + 100, 0]] })), ...side]), g = c.graph
  for (const dir of [1, -1] as Dir[]) assert.match(streetStress(g, g.edges[0], dir).reason, /beside parked cars, 1 lane your way/); const free = made([{ ...west, parkL: false, parkR: true }]).graph; assert.match(streetStress(free, free.edges[0], -1).reason, /no parking beside it/)
  const against = new Router(c).find([[295, 0], [5, 0]], 'shortest')!.watch.map((w) => w.text), along = new Router(c).find([[5, 0], [295, 0]], 'shortest')!.watch.map((w) => w.text)
  assert.ok(against.includes('Two is one-way against you; its bikeway, on your right, runs both ways')); assert.equal(against.filter((t) => /Drivers turning here may not look your way/.test(t)).length, 1, 'junctions 100 m apart are one warning')
  assert.ok(along.includes('The bikeway on Two is on the left. Watch for cars turning left across it, and for doors on that side')); assert.ok(!along.some((t) => /look your way/.test(t)))
  const track = made([{ ...west, bike: ['separated', 'separated'], kmh: undefined }]).graph; for (const dir of [1, -1] as Dir[]) assert.equal(at(streetStress(track, track.edges[0], dir)), '1')
})
test('the lanes in the words are those of the table and of the drawing, and say so where nobody counted them', () => {
  const words = (c: City, e: Edge, dir: Dir) => { const s = streetStress(c.graph, e, dir).reason, m = s.match(/(\d+) lanes?( your way)?( in all, divided|, all one way)?( \(assumed)?/); return m && { n: Number(m[1]), yours: !!m[2], assumed: !!m[4], text: s } }
  const check = (c: City) => {
    let n = 0
    for (const e of c.graph.edges) for (const dir of [1, -1] as Dir[]) {
      const said = e.src.kind === 'street' && c.graph.bikeMay(e, dir) ? words(c, e, dir) : null
      if (!said) continue
      n++; const table = evidence(c, e, dir).find((f) => f.what === 'Lanes')!, drawn = e.section.strips.filter((x) => ['drive', 'bus', 'turn'].includes(x.kind))
      assert.equal(said.assumed, !e.src.lanesKnown, said.text); assert.equal(table.how, e.src.lanesKnown ? 'mapped' : 'assumed')
      if (said.yours) assert.ok(drawn.filter((x) => x.dir === dir).length === said.n || !drawn.some((x) => x.dir === dir), said.text)
      else { if (!e.divided) assert.equal(drawn.length, said.n, said.text); assert.ok(table.value.startsWith(`${said.n}, `) || table.value.includes(`; ${said.n} with the other side`), `${table.value}, and ${said.text}`) }
    }
    return n
  }
  const one = { oneway: true, back: 0, lanesKnown: false }, c = dated([...usual, { pts: [[0, 0], [200, 0]], ...one, cls: 'primary', kmh: 30 }, { pts: [[0, 50], [200, 50]], ...one, kmh: 30 }, { pts: [[0, 90], [200, 90]], ...one, lanesKnown: true, kmh: 30 }, { pts: [[0, 130], [200, 130]], ...one, cls: 'primary', kmh: 60 }, { pts: [[0, 170], [200, 170]], ...one, cls: 'primary', kmh: 30, bike: ['lane', null] }]), n = usual.length, say = (i: number) => streetStress(c.graph, c.graph.edges[n + i], 1)
  assert.match(say(0).reason, /cars\. 1 lane \(assumed, and scored as 2: a main road may have more\), 30 km\/h$/); assert.equal(say(0).level, 3, 'the score stays that of a wide road')
  assert.match(say(1).reason, /cars\. 1 lane \(assumed\), 30 km\/h$/); assert.match(say(2).reason, /cars\. 1 lane, 30 km\/h$/); assert.match(say(3).reason, /cars\. 1 lane \(assumed\), 60 km\/h$/, 'Hard with one lane too')
  const open = made([...usual, { pts: [[0, 0], [200, 0]], ...one, cls: 'secondary' }]).graph; assert.match(streetStress(open, open.edges[n], 1).reason, /1 lane \(assumed, and scored as 2/, 'it decides at the lowest usual limit')
  assert.match(say(4).reason, /, 1 lane your way \(assumed, and scored as 2: a main road may have more\), 30 km\/h$/)
  assert.equal(check(c), 2 * usual.length + 5)
  if (!bakuPack.skip) assert.ok(check(bakuPack.load()) > 900)
})
test('a street with a bikeway beside it says so, on the hand of whoever rides it, and keeps its score', () => {
  const street = (bikewayOn?: 'left' | 'right' | 'both') => dated([...usual, { pts: [[0, 0], [200, 0]], bikewayOn }]), of = (c: City, dir: Dir) => ({ s: streetStress(c.graph, c.graph.edges[usual.length], dir), row: evidence(c, c.graph.edges[usual.length], dir).find((f) => /^Bikeway/.test(f.what))!.value })
  const none = of(street(), 1); assert.match(none.s.reason, /No bike lane on the map: you share with cars/); assert.match(none.row, /the map shows none/)
  for (const [on, dir, side] of [['right', 1, 'on the right'], ['right', -1, 'on the left'], ['left', 1, 'on the left'], ['left', -1, 'on the right'], ['both', 1, 'on both sides'], ['both', -1, 'on both sides']] as const) {
    const { s, row } = of(street(on), dir); assert.ok(s.reason.includes(`Bikeway beside the street, ${side}. On the street you share with cars. 2 lanes`), s.reason); assert.equal(row, `None on the street itself. One runs beside it, ${side}`)
    assert.deepEqual([s.level, s.low, s.atLeast, s.unknown], [none.s.level, none.s.low, none.s.atLeast, none.s.unknown])
  }
})
test('only a small road where nobody knows who must stop may go without a word once the rider knows it', () => {
  const at = (road: Partial<Street>, me: Partial<Street> = {}, law?: 'yields') => { const c = made([...usual, { pts: [[0, 0], [0, -100]], ...me }, { pts: [[-100, 0], [0, 0]], name: 'Big', cls: 'secondary', kmh: 50, ...road }, { pts: [[0, 0], [100, 0]], name: 'Big', cls: 'secondary', kmh: 50, ...road }], law ? { law: { name: 'x', asOf: '2026-10-26', rules: { bikewayYields: { article: '1', since: '1998' } } } } : {}); return crossingStress(c.graph, c.graph.edges[usual.length], -1)! }
  const button = made([...usual, { pts: [[0, 0], [0, -100]] }, { pts: [[-100, 0], [0, 0]], name: 'Big', kmh: 50 }, { pts: [[0, 0], [100, 0]], name: 'Big', kmh: 50 }]), n = usual.length, ends = new Router(button).find([[0, -80], [80, 0]], 'shortest')!
  assert.deepEqual(ends.watch.filter((w) => w.once).map((w) => w.text), [crossingStress(button.graph, button.graph.edges[n], -1)!.reason], 'and the route says so')
  button.data.buttons = [1, 2].map((i) => ({ edge: n + i, node: button.streets.edges[n].a })); assert.equal(crossingStress(new LaneGraph(button.streets, button.data, button.settings), button.graph.edges[n], -1)!.once, undefined, 'a signal with a button')
  assert.equal(at({}).once, true); assert.match(at({}).short!, /^Crossing Big, 2 lanes\. Not known who must stop$/)
  assert.equal(at({ fwd: 2 }).once, undefined, 'three lanes'); assert.ok(at({ fwd: 2 }).short)
  const wide = at({ lanesKnown: false }); assert.equal(wide.once, undefined); assert.match(wide.short!, /^Crossing Big, 4 lanes \(assumed\)\. /)
  const way = at({}, { kind: 'path', cls: 'cycleway' }, 'yields'); assert.equal(way.once, undefined); assert.match(way.short!, /You give way$/)
})
test('San Francisco and Saskatoon have no ranges, no unknown junctions and no estimates', { skip: skip || saskatoon.skip }, () => {
  for (const c of [load(), saskatoon.load()]) {
    const { graph: g, info } = c, r = new Router(c)
    for (const e of g.edges) for (const d of [1, -1] as Dir[]) { assert.equal(r.stressOf(e, d).low, undefined); assert.equal(r.crossingOf(e, d)?.low, undefined); assert.ok(!nobodyKnows(g, e, d)) }
    const pt = projection(info.origin).toLocal, m = r.find(c.settings.ride.stops.map(([lon, lat]) => pt(lon, lat)), 'calm')!.missing; assert.deepEqual([m.open, m.nobodyKnows, m.climbBand, m.noGrade, m.stone, m.crossing], [0, 0, 0, 0, 0, null]); assert.ok(m.junctions > 3)
  }
})
