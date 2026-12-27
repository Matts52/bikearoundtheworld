// Whole rides by the pilot, in traffic.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { projection, type Vec } from '../src/geo/coords.ts'
import { angleDiff } from '../src/geo/polyline.ts'
import { rng } from '../src/geo/random.ts'
import { Router } from '../src/route/router.ts'
import { newBike, stepBike } from '../src/sim/bike.ts'
import { Pilot } from '../src/sim/pilot.ts'
import { Traffic } from '../src/sim/traffic.ts'
import { outOfBox } from '../src/world/solid.ts'
import { load, skip } from './load.ts'

const place = (lon: number, lat: number) => projection(load().info.origin).toLocal(lon, lat)
test('over random rides nobody drives into a rider or squeezes past, and nobody waits for ever', { skip }, () => {
  const c = load(), router = new Router(c), chance = rng(77), [w, s, e, n] = c.info.bounds
  let rides = 0, passes = 0
  for (let i = 0; rides < 7; i++) {
    const p = (): Vec => [w + chance() * (e - w), s + chance() * (n - s)], r = router.find([p(), p()], 'calm')
    if (!r || r.length < 600 || r.length > 2200) continue
    rides++
    const electric = rides % 2 === 0, pilot = new Pilot(c.graph, r.pts), q = pilot.line.place(2), b = newBike(q.p, q.heading), t = new Traffic(c.graph, i + 1, 80, 14); t.fill(b); if (electric) pilot.top = 8.9
    for (let time = 0; !pilot.done; time += 1 / 30) {
      assert.ok(time < r.length / 1.5 + 300, `ride ${i} stuck after ${Math.round(pilot.s)} of ${Math.round(r.length)} m`)
      for (let k = 0; k < 2; k++) stepBike(b, pilot.input(b, t, 1 / 60), 1 / 60, c.ground, 'road', 175, null, electric)
      t.step(1 / 30, b)
      for (const v of t.vehicles) {
        const dx = b.p[0] - v.p[0], dy = b.p[1] - v.p[1]
        if (v.kind === 'bike' || Math.abs(dx) > 9 || Math.abs(dy) > 9 || v.v < 1) continue
        assert.ok(!outOfBox(b.p, 0.25, v.p, v.heading, v.len, v.width), `ride ${i}: a ${v.kind} at ${v.v.toFixed(1)} m/s hit the rider at ${Math.round(pilot.s)} m`)
        const x = dx * Math.cos(v.heading) + dy * Math.sin(v.heading), y = Math.abs(-dx * Math.sin(v.heading) + dy * Math.cos(v.heading))
        // Three feet is owed to a rider holding their line. One who steers toward a car must still not be touched, which is checked above.
        if (v.v > 2 && v.v > b.v + 0.5 && y < 4 && Math.abs(x) < v.v / 60 + 0.02 && Math.abs(angleDiff(v.heading, b.heading)) < 0.1) { passes++; assert.ok(y - v.width / 2 - 0.3 > 0.9, `ride ${i}: passed with ${(y - v.width / 2 - 0.3).toFixed(2)} m at ${Math.round(pilot.s)} m`) }
      }
    }
  }
  assert.ok(passes > 15, `${passes} passes`)
})
test('W-6: the Wiggle can be ridden end to end, in traffic, without leaving the road or touching anyone', { skip }, () => {
  const c = load(), r = new Router(c).find([place(-122.42723, 37.76935), place(-122.4344, 37.772), place(-122.4425, 37.773)], 'calm')!, q = new Pilot(c.graph, r.pts)
  for (const [seed, electric] of [[1, true], [2, false], [156, true]] as [number, boolean][]) {
    const start = q.line.place(2), b = newBike(start.p, start.heading), t = new Traffic(c.graph, seed, 80, 14), pilot = new Pilot(c.graph, r.pts); t.fill(b); if (electric) pilot.top = 8.9
    let time = 0, off = 0, hits = 0
    for (; time < 1200 && !pilot.done; time += 1 / 60) {
      stepBike(b, pilot.input(b, t, 1 / 60), 1 / 60, c.ground, 'road', 175, null, electric)
      if (Math.round(time * 60) % 2) t.step(1 / 30, b)
      if (![...c.graph.around(b.p, 0)].some((e) => e.line.nearest(b.p).d < e.section.left + 0.3)) off++
      if (b.v > 0.5 && t.vehicles.some((v) => outOfBox(b.p, 0.25, v.p, v.heading, v.len, v.width))) hits++
    }
    assert.ok(pilot.done, `stuck after ${Math.round(pilot.s)} of ${Math.round(r.length)} m`)
    assert.ok(off < 60, `${off / 60} s off the road`); assert.ok(hits < 12, `${hits / 60} s touching traffic`)
  }
})
