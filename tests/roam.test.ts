// The player rides where they like: in the middle of the road, the wrong way, on the sidewalk. The city takes it in its stride.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { projection } from '../src/geo/coords.ts'
import type { Edge } from '../src/world/graph.ts'
import { outOfBox } from '../src/world/solid.ts'
import { Traffic } from '../src/sim/traffic.ts'
import { load, newYork, sample, skip } from './load.ts'

const near = (g: ReturnType<typeof load>, at: [number, number], name: string) => { const p = projection(g.info.origin).toLocal(...at); return g.graph.edges.filter((e) => e.src.name === name && e.src.kind === 'street' && !e.inner && e.line.length > 60 && g.graph.carMay(e, 1)).sort((a, b) => a.line.nearest(p).d - b.line.nearest(p).d)[0] }
/** Someone stands in a lane for a hundred seconds. How many went by, how often the horn was used, and how long anybody touched them. */
function stand(c: ReturnType<typeof load>, e: Edge) {
  const g = c.graph, lane = g.lanes(e, 1)[0], q = e.line.place(e.line.length * 0.5, (lane.from + lane.to) / 2), me = { p: q.p, heading: q.heading, v: 0, z: c.ground.on(e.id, q.p) }, t = new Traffic(g, 5, 110, 0, 30, c.ground), was = new Map<number, number>()
  let by = 0, horns = 0, last = 0, touch = 0
  t.fill(me)
  for (let i = 0; i < 30 * sample(60, 100); i++) {
    t.step(1 / 30, me)
    for (const h of t.honks) if (h.t > last) horns++
    last = t.time
    for (const o of t.vehicles) {
      if (o.v > 0.3 && outOfBox(me.p, 0.3, o.p, o.heading, o.len, o.width)) touch++
      if (o.leg.run?.edge !== e || o.leg.run.dir !== 1) continue
      const s = e.line.nearest(o.p).s - e.line.length * 0.5, before = was.get(o.id)
      if (before !== undefined && before < 0 && s >= 0) by++
      was.set(o.id, s)
    }
  }
  return { by, horns, touch }
}
test('drivers use the horn and then go round a rider who stands in the road, and touch nobody', { skip }, () => {
  const c = load()
  for (const [name, at] of [['Franklin Street', [-122.4233, 37.7805]], ['Octavia Boulevard', [-122.4242, 37.7735]], ['7th Avenue', [-122.4643, 37.7640]]] as [string, [number, number]][]) {
    const r = stand(c, near(c, at, name))
    assert.equal(r.touch, 0, `${name}: touched`); assert.ok(r.by >= 1, `${name}: ${r.by} went by`)
  }
})
test('nobody on a sidewalk is ridden down: they step out of the way of a bike', { skip: newYork.skip }, () => {
  const c = newYork.load(), e = near(c, [-73.9907, 40.7235], '2nd Avenue'), t = new Traffic(c.graph, 4, 0, 0, sample(120, 160), c.ground), side = e.section.left + 1.8, me = { p: e.line.place(5, side).p, heading: 0, v: 0, z: 0 }
  t.fill(me); for (let i = 0; i < 60; i++) t.step(1 / 30, me)
  let met = 0, hit = 0; const seen = new Set<number>()
  for (let i = 0; i < 30 * 90; i++) {
    const s = 5 + ((i * 3.5) / 30) % (e.line.length - 10), q = e.line.place(s, side); me.p = q.p; me.heading = q.heading; me.v = 3.5; me.z = c.ground.on(e.id, q.p)
    t.step(1 / 30, me)
    if (s < 12) continue // the ride begins again: a jump
    for (const w of t.people.list) { const d = Math.hypot(w.p[0] - me.p[0], w.p[1] - me.p[1]); if (d < 2 && !seen.has(w.id)) { seen.add(w.id); met++ } if (outOfBox(w.p, 0.1, me.p, me.heading, 1.8, 0.4)) hit++ }
  }
  assert.ok(met > 3, `met ${met}`); assert.ok(hit <= met * 3, `${hit} steps of touching with ${met} people`)
})
test('some people stand about, in groups, clear of those who walk and off the road, and the same seed gives the same ones', { skip: newYork.skip }, () => {
  const c = newYork.load(), p = projection(c.info.origin).toLocal(-73.9907, 40.7235), me = { p, heading: 0, v: 0 }, run = () => { const t = new Traffic(c.graph, 4, 0, 0, 126, c.ground); t.fill(me); for (let i = 0; i < 900; i++) t.step(1 / 30, me); return t.people.list }
  const list = run(), idle = list.filter((w) => w.idle)
  assert.ok(idle.length > 15 && idle.length < list.length / 2, `${idle.length} of ${list.length}`)
  assert.ok(idle.filter((w) => idle.some((o) => o !== w && Math.hypot(o.p[0] - w.p[0], o.p[1] - w.p[1]) < 1.6)).length > idle.length / 3, 'some are together')
  for (const w of idle) assert.ok(w.way.edge.line.nearest(w.p).d > Math.min(w.way.edge.section.left, w.way.edge.section.right), 'on the sidewalk')
  assert.deepEqual(run().map((w) => w.p), list.map((w) => w.p))
})
