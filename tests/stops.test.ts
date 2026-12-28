// A stop in mid-block, or a cut where a file was read in, is no junction (docs/bugs/bug-34-crossing-told-at-a-stop.md).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Vec } from '../src/geo/coords.ts'
import { rng } from '../src/geo/random.ts'
import { fromGpx, toGpx } from '../src/route/gpx.ts'
import { type Route, Router } from '../src/route/router.ts'
import { onMap } from '../src/world/area.ts'
import { CITIES } from '../src/world/cities.ts'
import { pack } from './load.ts'
import { made } from './made-city.ts'

const way = (r: Route) => r.runs.map((u) => u.edge).filter((e, i, all) => e !== all[i - 1]).join()
const crossings = (r: Route) => r.watch.filter((w) => w.kind === 'crossing')
test('a stop in mid-block tells of no crossing and waits at none, and the crossing after it is told once', () => {
  const c = made([{ pts: [[-300, 0], [0, 0]], name: 'Side' }, { pts: [[0, 0], [300, 0]], name: 'Side' }, { pts: [[0, -200], [0, 0]], name: 'Main', cls: 'primary', fwd: 2, back: 2, kmh: 60 }, { pts: [[0, 0], [0, 200]], name: 'Main', cls: 'primary', fwd: 2, back: 2, kmh: 60 }], { stops: [[0, [0, 0]]] }), router = new Router(c)
  const plain = router.find([[-280, 0], [280, 0]], 'shortest')!, stopped = router.find([[-280, 0], [-200, 0], [-120, 0], [280, 0]], 'shortest')!, told = (r: Route) => crossings(r).map((w) => [Math.round(w.at), w.text])
  assert.equal(told(plain).length, 1); assert.deepEqual(told(stopped), told(plain)); assert.ok(Math.abs(stopped.seconds - plain.seconds) < 0.1, `${stopped.seconds} s, not ${plain.seconds}`)
  assert.deepEqual([stopped.missing.junctions, stopped.missing.nobodyKnows], [plain.missing.junctions, plain.missing.nobodyKnows])
  // As far as the stop and back: the junction is never reached.
  assert.deepEqual(told(router.find([[-280, 0], [-60, 0], [-280, 0]], 'shortest')!), [])
})
for (const { id, name } of CITIES) {
  const { load, skip } = pack(id)
  test(`${name}: a stop put in mid-block on a ride, and the ride read back from its file, tell of the same crossings`, { skip }, () => {
    const c = load(), g = c.graph, router = new Router(c), [w, s, e, n] = c.info.bounds, chance = rng(34), place = (): Vec => { for (;;) { const p: Vec = [w + chance() * (e - w), s + chance() * (n - s)]; if (onMap(c.info, p)) return p } }, wrong: string[] = []
    let rides = 0, stops = 0, read = 0
    for (let i = 0; i < 60 && rides < 25; i++) {
      const a = place(), b = place(), r = router.find([a, b], 'calm')
      if (!r || r.length < 500 || r.length > 8000) continue
      rides++
      const same = (what: string, o: Route) => { const left = [...crossings(r)]; for (const w of crossings(o)) { const k = left.findIndex((x) => x.text === w.text && Math.abs(x.at - w.at) < 15); if (k < 0) wrong.push(`${i} ${what}: "${w.text.slice(0, 60)}" at ${w.at.toFixed(0)}`); else left.splice(k, 1) } for (const w of left) wrong.push(`${i} ${what}: no "${w.text.slice(0, 60)}" at ${w.at.toFixed(0)}`) }
      for (const u of r.runs.filter((u) => Math.abs(u.s1 - u.s0) > 60 && !g.edges[u.edge].inner).slice(1, 6)) {
        const o = router.find([a, g.edges[u.edge].line.place((u.s0 + u.s1) / 2, g.rideSide(g.edges[u.edge], u.dir)).p, b], 'calm')
        if (o && way(o) === way(r)) { stops++; same('with a stop', o); if (Math.abs(o.seconds - r.seconds) > 1) wrong.push(`${i}: ${o.seconds} s with a stop, ${r.seconds} without`) }
      }
      const back = fromGpx(c, router, toGpx(c, r, 'x')).route
      if (way(back) === way(r)) { read++; same('read in', back) }
    }
    assert.ok(rides > 10 && stops > 20 && read > 5, `${rides} rides, ${stops} stops, ${read} read in`); assert.deepEqual(wrong, [])
  })
}
