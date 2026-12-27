// Feature request 2: routes that are more direct, and places that can all be reached.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { projection } from '../src/geo/coords.ts'
import { rng } from '../src/geo/random.ts'
import { DIRECT, MODES, type Route, Router } from '../src/route/router.ts'
import { load, skip } from './load.ts'

const place = (lon: number, lat: number) => projection(load().info.origin).toLocal(lon, lat)
const END: [number, number] = [-122.4425, 37.773], HAIGHT: [number, number] = [-122.4344, 37.772]
/** 300 trips between the game's named places, at least 500 m apart. The same ones every time. */
const trips = () => {
  const c = load(), router = new Router(c), chance = rng(2), places = c.streets.places.filter((p) => p.door && (p.find || p.kind === 'stop')), out: { line: number; calm: Route; direct: Route; shortest: Route }[] = []
  for (let n = 0; n < 300;) {
    const [a, b] = [0, 0].map(() => places[Math.floor(chance() * places.length)])
    if (Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1]) < 500) continue
    n++
    const ends = [a.door!, b.door!], [calm, direct, shortest] = MODES.map((m) => router.find(ends, m))
    assert.ok(calm && direct && shortest, `${a.name} to ${b.name}: no route`)
    out.push({ line: Math.hypot(ends[0][0] - ends[1][0], ends[0][1] - ends[1][1]), calm, direct, shortest })
  }
  return out
}
test('FRQ-2: direct is direct, and calmer than the shortest', { skip }, () => {
  const all = trips(), at = (f: (t: (typeof all)[number]) => number, share: number) => all.map(f).sort((a, b) => a - b)[Math.floor(all.length * share)], busy = (r: Route) => r.byLevel[3] + r.byLevel[4], sum = (f: (t: (typeof all)[number]) => number) => all.reduce((s, t) => s + f(t), 0)
  assert.ok(at((t) => t.direct.length / t.shortest.length, 0.9) <= DIRECT, 'within a tenth of the shortest for nine trips in ten')
  assert.ok(all.every((t) => t.direct.length <= t.shortest.length * (DIRECT + 0.03) + 15), 'and hardly more for the rest')
  assert.ok(sum((t) => busy(t.direct)) < 0.85 * sum((t) => busy(t.shortest)), 'less busy street than the shortest')
  assert.ok(sum((t) => busy(t.calm)) < sum((t) => busy(t.direct)), 'lower stress still has the least')
  // The first table of the request. These may get better, not worse.
  assert.ok(at((t) => t.shortest.length / t.line, 0.5) < 1.4 && at((t) => t.direct.length / t.line, 0.5) < 1.45 && at((t) => t.calm.length / t.line, 0.5) < 1.55)
})
test('FRQ-2: every named place can be reached from every other, or the game says why not', { skip }, () => {
  const c = load(), router = new Router(c), hub = place(...HAIGHT), all = c.streets.places, shut = all.filter((p) => !p.door)
  // Without a stopping point the game says: No route goes here.
  assert.ok(shut.length < all.length * 0.02, `${shut.length} of ${all.length} cannot be ridden to`)
  // There and back by way of one place joins it to all the others. A route for the ones worth finding and the stops; for 300 of the rest, that both ends are on streets that join.
  const chance = rng(5), some = new Set(Array.from({ length: 300 }, () => all[Math.floor(chance() * all.length)]))
  for (const p of all) if (p.door) {
    if (p.find || p.kind === 'stop') { assert.ok(router.find([hub, p.door], 'shortest'), `no way to ${p.name}`); assert.ok(router.find([p.door, hub], 'shortest'), `no way from ${p.name}`) }
    else if (some.has(p)) { assert.equal(router.trouble([hub, p.door, hub]), null, p.name) }
  }
})
test('FRQ-2: when there is no route, the game says which end is the trouble and what works', { skip }, () => {
  const c = load(), router = new Router(c), hub = place(...HAIGHT), alamo = place(-122.43465, 37.77635)
  assert.equal(router.trouble([hub, place(...END)]), null)
  const park = router.trouble([hub, alamo])!; assert.deepEqual([park.stop, park.what], [1, 'nowhere to ride']); assert.ok(router.find([hub, park.near!.p], 'calm'))
  let told = 0
  for (const e of c.graph.edges) {
    if (!e.src.bikeOk || e.inner || told > 5) continue
    const p = e.line.place(e.line.length / 2).p, from = router.trouble([p, hub]), to = router.trouble([hub, p])
    if (from) { told++; assert.equal(from.stop, 0, e.src.name); assert.ok(router.find([from.near!.p, hub], 'calm')) }
    if (to) { told++; assert.equal(to.stop, 1, e.src.name); assert.ok(router.find([hub, to.near!.p], 'calm')) }
  }
  assert.ok(told > 0)
})

test('FRQ-2: direct never takes more of the hardest streets than the shortest way does', { skip }, () => {
  const c = load(), router = new Router(c), chance = rng(9), places = c.streets.places.filter((p) => p.door && p.find)
  for (let i = 0; i < 80; i++) {
    const ends = [0, 0].map(() => places[Math.floor(chance() * places.length)].door!), direct = router.find(ends, 'direct'), shortest = router.find(ends, 'shortest')
    if (direct && shortest) assert.ok(direct.byLevel[4] <= shortest.byLevel[4] + 40, `${direct.byLevel[4].toFixed(0)} m against ${shortest.byLevel[4].toFixed(0)}`)
  }
})
test('FRQ-2: the Panhandle joins the park straight across Stanyan, both ways', { skip }, () => {
  const router = new Router(load()), panhandle = place(-122.4465, 37.7722), park = place(-122.459, 37.7712)
  for (const ends of [[panhandle, park], [park, panhandle]]) for (const mode of ['calm', 'direct'] as const) { const r = router.find(ends, mode)!; assert.ok(!r.watch.some((w) => /U-turn/.test(w.text)), mode); assert.equal(r.byLevel[4], 0); assert.ok(r.length < 1700, `${r.length}`) }
})
test('the new area holds what the first review found missing', { skip }, () => {
  const c = load(), router = new Router(c), g = c.graph, named = (name: string) => g.edges.filter((e) => e.src.kind === 'street' && e.src.name === name), stops = (street: string, lon: number, lat: number) => g.junctions.filter((j) => Math.hypot(j.p[0] - place(lon, lat)[0], j.p[1] - place(lon, lat)[1]) < 45).flatMap((j) => j.approaches).filter((a) => g.edges[a.edge].src.name === street && g.carMay(g.edges[a.edge], a.dir))
  // A path beside a road says nothing about the road.
  for (const e of named('Kezar Drive')) assert.ok(router.stressOf(e, 1).level >= 3, router.stressOf(e, 1).reason)
  const great = named('Great Highway').filter((e) => e.src.cls === 'primary'), metres = (list: typeof great) => list.reduce((s, e) => s + e.line.length, 0)
  assert.ok(metres(great.filter((e) => e.bikeF)) > 0.8 * metres(great), 'its bike lane is found in the records'); assert.ok(great.every((e) => !e.speed || e.speed.mph >= 30))
  for (const [street, lon, lat] of [['Judah Street', -122.48666, 37.76128], ['Church Street', -122.4274, 37.7518]] as const) { const all = stops(street, lon, lat); assert.ok(all.length > 1, street); assert.ok(all.every((a) => a.control === 'stop'), `${street}: ${all.map((a) => a.control)}`) }
  // A bridge is level, whatever the survey saw under it.
  const over = router.find([place(-122.4932, 37.7648), place(-122.4985, 37.7646)], 'shortest')!; assert.ok(over.steepest < 0.1 && over.descent < 0.1, `${over.steepest} ${over.descent}`)
})
