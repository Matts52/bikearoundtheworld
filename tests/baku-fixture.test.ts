// The fixture from Baku holds every case that docs/chores/chore-7-baku-test-fixture.md asks for. The faults themselves are tested elsewhere.
import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import { test } from 'node:test'
import { projection, type Vec } from '../src/geo/coords.ts'
import { Line } from '../src/geo/polyline.ts'
import { bakuBroken, bakuCase, bakuHeights, bakuJunction, bakuOsm, type BakuRecord, CASES, notes, type Source } from './baku-fixture.ts'

const tags = (name: keyof typeof CASES) => bakuCase(name).tags!
/** The tags that say what bikes have on a street. */
const bikes = (name: keyof typeof CASES) => Object.fromEntries(Object.entries(tags(name)).filter(([k]) => /cycleway|^oneway/.test(k)).sort(([a], [b]) => (a < b ? -1 : 1)))
const crosses = (a: BakuRecord, b: BakuRecord) => {
  const side = (p: Vec, q: Vec, r: Vec) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]), line = (w: BakuRecord) => w.geometry!.map((g): Vec => [g.lon, g.lat]), P = line(a), Q = line(b)
  return P.slice(1).some((p, i) => Q.slice(1).some((q, j) => side(P[i], p, Q[j]) * side(P[i], p, q) < 0 && side(Q[j], q, P[i]) * side(Q[j], q, p) < 0))
}

test('small, dated, licensed, with no editor and nothing traced from pictures we may not use', () => {
  const files = ['baku.json', 'baku-heights.json'].map((f) => new URL(`fixtures/${f}`, import.meta.url))
  assert.ok(files.reduce((sum, f) => sum + statSync(f).size, 0) < 200_000)
  assert.match(notes.map, /OpenStreetMap contributors, ODbL 1\.0 .*2026-12-27T/); assert.match(notes.heights, /^Made up\./)
  const text = readFileSync(files[0], 'utf8'); assert.doesNotMatch(text, /"(user|uid|changeset|version)":/); assert.doesNotMatch(text, /"(contact:[^"]*|phone|email|website)":/)
  const all = bakuOsm(); assert.equal(new Set(all.map((e) => `${e.type}${e.id}`)).size, all.length)
  for (const e of [...all, bakuBroken()]) assert.equal(e.id < 0, e.madeUp !== undefined, `${e.id}: made-up records have ids below 0 and say so`)
  for (const e of all) { assert.ok(e.madeUp || e.timestamp, `${e.id} has no date`); assert.doesNotMatch(e.tags!.source ?? '', /bing|google|apple/i); if (e.type === 'way') assert.ok(e.geometry!.length > 1 && e.geometry!.length === e.nodes!.length && e.geometry!.every((g) => g.lat > 40.35 && g.lat < 40.4 && g.lon > 49.8 && g.lon < 49.9), `${e.id}`) }
  assert.equal(all.filter((e) => e.madeUp).length, 2)
})
test('BUG-7: bikeways that serve both directions, one, or none', () => {
  assert.deepEqual(bikes('twoWayTrackRight'), { 'cycleway:right': 'track', oneway: 'yes', 'oneway:bicycle': 'no' })
  assert.deepEqual(bikes('twoWayLaneLeft'), { 'cycleway:left': 'lane', 'cycleway:left:oneway': 'no', oneway: 'yes', 'oneway:bicycle': 'no' })
  assert.deepEqual(bikes('twoWayLaneRight'), { 'cycleway:left': 'no', 'cycleway:right': 'lane', 'cycleway:right:oneway': 'no', oneway: 'yes', 'oneway:bicycle': 'no' })
  assert.deepEqual(bikes('contraflowAlone'), { 'cycleway:left': 'lane', 'cycleway:left:oneway': '-1', 'cycleway:right': 'no', oneway: 'yes', 'oneway:bicycle': 'no' }); assert.ok(bakuCase('contraflowAlone').madeUp)
  assert.deepEqual(bikes('laneEachWay'), { 'cycleway:both': 'lane', 'cycleway:left:oneway': '-1', oneway: 'yes', 'oneway:bus': 'no' })
  assert.deepEqual(bikes('laneLeftWithCars'), { 'cycleway:left': 'lane', oneway: 'yes' })
  assert.deepEqual(bikes('trackLeftTwoWayStreet'), { 'cycleway:left': 'track', oneway: 'no' })
  assert.deepEqual(bikes('trackDrawnTwice'), { 'cycleway:right': 'track', oneway: 'yes', 'oneway:bicycle': 'no' })
  const path = bakuCase('trackDrawnTwicePath'), pt = projection({ lon: 49.83, lat: 40.374 }).toLocal, street = new Line(bakuCase('trackDrawnTwice').geometry!.map((g) => pt(g.lon, g.lat)))
  assert.equal(path.tags!.highway, 'cycleway'); const near = path.geometry!.filter((g) => street.nearest(pt(g.lon, g.lat)).d < 15).length; assert.ok(near >= 10, `${near} corners beside the street`) // it runs on past the end of this street
})
test('a shoulder is on the map three ways, and is never more than a shoulder', () => {
  assert.deepEqual(bikes('shoulder'), { 'cycleway:both': 'shoulder', oneway: 'yes' })
  assert.deepEqual(bikes('shoulderBothWays'), { 'cycleway:both': 'shoulder', 'cycleway:left:oneway': '-1', oneway: 'yes', 'oneway:bicycle': 'no' })
  assert.deepEqual(bikes('shoulderAndTrack'), { cycleway: 'shoulder', 'cycleway:right': 'track', oneway: 'yes' })
})
test('BUG-6: a street in a tunnel under another, one under a square, and one through a building', () => {
  const below = bakuCase('tunnel'), above = bakuCase('aboveTunnel')
  assert.deepEqual([below.tags!.tunnel, below.tags!.layer, below.tags!.highway, above.tags!.highway, above.tags!.tunnel, above.tags!.layer], ['yes', '-1', 'primary', 'trunk', undefined, undefined])
  assert.ok(crosses(below, above)); assert.ok(!below.nodes!.some((n) => above.nodes!.includes(n)), 'they share no point')
  for (const name of ['tunnel', 'tunnelUnderSquare'] as const) for (const end of [0, -1]) { const n = bakuCase(name).nodes!.at(end)!; assert.ok(bakuOsm().some((w) => w.id !== CASES[name] && w.tags!.highway && !w.tags!.tunnel && w.nodes?.includes(n)), 'a street in the open leads to each mouth') }
  assert.deepEqual([tags('tunnelUnderSquare').tunnel, tags('tunnelUnderSquare').layer], ['yes', '-1'])
  assert.deepEqual([tags('throughBuilding').tunnel, tags('throughBuilding').layer, tags('throughBuilding').highway], ['building_passage', undefined, 'residential'])
})
test('FRQ-15: steps with a count, a pedestrian street, an underpass, a lane of the Old City', () => {
  assert.deepEqual([tags('steps').highway, tags('steps').step_count, tags('steps').incline], ['steps', '22', 'down'])
  assert.equal(tags('pedestrian').highway, 'pedestrian'); assert.equal(tags('pedestrian').bicycle, undefined, 'the map does not say whether bikes may ride')
  assert.deepEqual([tags('underpass').highway, tags('underpass').tunnel, tags('underpass').layer], ['footway', 'yes', '-1'])
  assert.deepEqual([tags('oldCityLane').name, tags('oldCityLane').maxspeed, tags('oldCityLane').width], ['Böyük Qala küçəsi', undefined, '4'])
})
test('FRQ-13: junctions with nothing mapped, a signal and a stop sign; streets with a limit and without', () => {
  const kinds = (name: Parameters<typeof bakuJunction>[0]) => bakuJunction(name).mapped.map((n) => n.tags!.highway)
  for (const name of ['unmapped', 'signal', 'stop'] as const) { const { node, ways } = bakuJunction(name); assert.ok(ways.reduce((arms, w) => arms + (w.nodes![0] === node || w.nodes!.at(-1) === node ? 1 : 2), 0) >= 3, `${name} is a junction`) }
  const none = bakuJunction('unmapped'); assert.ok(!none.mapped.some((n) => n.id === none.node)); assert.ok(!kinds('unmapped').some((k) => /stop|give_way|signals/.test(k)))
  const signal = bakuJunction('signal'); assert.equal(signal.mapped.find((n) => n.id === signal.node)?.tags!.highway, 'traffic_signals')
  const stop = bakuJunction('stop').mapped.filter((n) => n.tags!.highway === 'stop'); assert.deepEqual(stop.map((n) => [n.id, n.tags!.direction]), [[11879170231, 'forward']])
  assert.equal(tags('limit').maxspeed, '30'); assert.equal(tags('noLimit').maxspeed, undefined)
})
test('BUG-4, BUG-5, FRQ-14: names with ə, ı and İ, with and without an English one', () => {
  assert.deepEqual([tags('nameWithEnglish').name, tags('nameWithEnglish')['name:en']], ['İstiqlaliyyət küçəsi', 'Istiglaliyyat Street'])
  assert.deepEqual([tags('nameWithoutEnglish').name, tags('nameWithoutEnglish')['name:en']], ['İsmayıl bəy Qutqaşınlı küçəsi', undefined])
  assert.deepEqual((['nameNizami', 'name28May', 'nameQizQalasi', 'nameBaki'] as const).map((n) => tags(n).name), ['Nizami küçəsi', '28 May küçəsi', 'Qız Qalası', 'Bakı Slavyan Universiteti'])
})
test('FRQ-16: a building with a height, one with floors, one with neither', () => {
  const known = (name: keyof typeof CASES) => { const t = tags(name); assert.ok(t.building); return [t.height, t['building:levels']] }
  assert.deepEqual([known('buildingHeight'), known('buildingFloors'), known('buildingUnknown')], [['20', undefined], [undefined, '4'], [undefined, undefined]])
})
test('BUG-2, BUG-3, FRQ-11: heights from the sea to 100 m, with each source\'s own mark for none', () => {
  const cells = (source: Source) => { const h = bakuHeights(source); assert.equal(h.raw.length, h.nx * h.ny); return Array.from({ length: h.nx * h.ny }, (_, k) => { const i = k % h.nx, j = Math.floor(k / h.nx); return { z: h.cell(i, j), raw: h.raw[k], land: h.land(i, j), at: h.lonLat(i, j) } }) }
  const srtm = cells('srtm'), aw = cells('aw3d30'), cop = cells('cop30')
  assert.deepEqual([bakuHeights('srtm').mark, bakuHeights('aw3d30').mark, bakuHeights('cop30').mark], [-32768, 0, null])
  const heights = srtm.flatMap((c) => c.z ?? []); assert.deepEqual([Math.min(...heights), Math.max(...heights)], [-29, 100])
  assert.equal(srtm.filter((c) => c.raw === -32768 && c.z === null && c.land).length, 3); assert.ok(srtm.some((c) => c.land && c.z === 0), '0 m is a height here')
  assert.ok(aw.filter((c) => !c.land).every((c) => c.raw === 0 && c.z === null)); assert.ok(aw.some((c) => c.land && c.raw === 0), 'and here land at 0 m looks like the sea')
  assert.ok(cop.filter((c) => !c.land).every((c) => c.z === -28)); assert.ok(cop.some((c) => c.land && c.z === -28), 'so -28 is no mark'); assert.ok(cop.every((c) => c.z !== null))
  assert.ok(cop.filter((c) => c.land && c.z! < 0.7).length > 300, 'much of the land is lower than the 0.7 m of src/world/ground.ts')
  // Water lies on the right of the shore, as the map draws it.
  const shore = bakuCase('shore').geometry!; assert.equal(tags('shore').natural, 'coastline')
  for (const { at: [lon, lat], land } of cop) { const k = shore.findIndex((g, i) => i > 0 && g.lat >= lat), a = shore[k - 1], b = shore[k]; assert.equal(lon <= a.lon + ((b.lon - a.lon) * (lat - a.lat)) / (b.lat - a.lat), land) }
})
test('one broken record, kept apart from the good ones', () => {
  const b = bakuBroken(); assert.ok(b.madeUp && b.tags!.highway); assert.equal(b.geometry!.length, 3); assert.equal(b.geometry![1], null)
  assert.ok(!bakuOsm().some((e) => e.id === b.id))
})
