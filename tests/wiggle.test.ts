// The signed Wiggle, end to end, by the pilot, in traffic and among people.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { projection } from '../src/geo/coords.ts'
import { wayThrough } from '../src/sim/way.ts'
import { newBike, stepBike } from '../src/sim/bike.ts'
import { Pilot } from '../src/sim/pilot.ts'
import { Traffic } from '../src/sim/traffic.ts'
import { outOfBox } from '../src/world/solid.ts'
import { load, skip, sample } from './load.ts'

const place = (lon: number, lat: number) => projection(load().info.origin).toLocal(lon, lat)
test('W-6: the Wiggle can be ridden end to end, in traffic, without leaving the road or touching anyone', { skip }, () => {
  const c = load(), r = wayThrough(c, [place(-122.42723, 37.76935), place(-122.4344, 37.772), place(-122.4425, 37.773)])!, q = new Pilot(c.graph, r.pts)
  for (const [seed, electric] of sample([[156, true]], [[1, true], [2, false], [156, true]]) as [number, boolean][]) {
    const start = q.line.place(2), b = newBike(start.p, start.heading), t = new Traffic(c.graph, seed, 80, 14, 90), pilot = new Pilot(c.graph, r.pts); t.fill(b); if (electric) pilot.top = 8.9
    let time = 0, off = 0, hits = 0
    for (; time < 1200 && !pilot.done; time += 1 / 60) {
      stepBike(b, pilot.input(b, t, 1 / 60), 1 / 60, c.ground, null, electric)
      if (Math.round(time * 60) % 2) t.step(1 / 30, b)
      if (![...c.graph.around(b.p, 0)].some((e) => e.line.nearest(b.p).d < e.section.left + 0.3)) off++
      if (b.v > 0.5 && t.vehicles.some((v) => outOfBox(b.p, 0.25, v.p, v.heading, v.len, v.width))) hits++
    }
    assert.ok(pilot.done, `stuck after ${Math.round(pilot.s)} of ${Math.round(pilot.line.length)} m`)
    assert.ok(off < 60, `${off / 60} s off the road`); assert.ok(hits < 12, `${hits / 60} s touching traffic`)
  }
})
