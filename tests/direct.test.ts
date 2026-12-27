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
  const c = load(), router = new Router(c), chance = rng(2), places = c.streets.places, out: { line: number; calm: Route; direct: Route; shortest: Route }[] = []
  for (let n = 0; n < 300;) {
    const [a, b] = [0, 0].map(() => places[Math.floor(chance() * places.length)])
    if (Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1]) < 500) continue
    n++
    const ends = [router.aim(a.p)!.p, router.aim(b.p)!.p], [calm, direct, shortest] = MODES.map((m) => router.find(ends, m))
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
test('FRQ-2: every named place can be reached from every other', { skip }, () => {
  const c = load(), router = new Router(c), hub = place(...HAIGHT)
  for (const p of c.streets.places) {
    const end = router.aim(p.p)
    assert.ok(end, `${p.name}: nowhere to ride to`)
    // There and back by way of one place joins it to all the others.
    assert.ok(router.find([hub, end.p], 'shortest'), `no way to ${p.name}`); assert.ok(router.find([end.p, hub], 'shortest'), `no way from ${p.name}`)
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
