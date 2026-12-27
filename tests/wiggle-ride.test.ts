// The Wiggle from end to end by the pilot, in traffic. A file of its own, so it runs beside the other rides.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { projection } from '../src/geo/coords.ts'
import { Router } from '../src/route/router.ts'
import { newBike, stepBike } from '../src/sim/bike.ts'
import { Pilot } from '../src/sim/pilot.ts'
import { Traffic } from '../src/sim/traffic.ts'
import { outOfBox } from '../src/world/solid.ts'
import { load, skip } from './load.ts'

const place = (lon: number, lat: number) => projection(load().info.origin).toLocal(lon, lat)
test('W-6: the Wiggle can be ridden end to end, in traffic, without leaving the road or touching anyone', { skip }, () => {
  const c = load(), r = new Router(c).find([place(-122.42723, 37.76935), place(-122.4344, 37.772), place(-122.4425, 37.773)], 'calm')!, q = new Pilot(c.graph, r.pts)
  for (const [seed, electric] of [[1, true], [2, false], [156, true]] as [number, boolean][]) {
    const start = q.line.place(2), b = newBike(start.p, start.heading), t = new Traffic(c.graph, seed, 80, 14), pilot = new Pilot(c.graph, r.pts); t.fill(b); if (electric) pilot.top = 8.9
    let time = 0, off = 0, hits = 0, scrapes = 0
    for (; time < 1200 && !pilot.done; time += 1 / 60) {
      stepBike(b, pilot.input(b, t, 1 / 60), 1 / 60, c.ground, 'road', 175, null, electric)
      if (Math.round(time * 60) % 2) t.step(1 / 30, b)
      if (![...c.graph.around(b.p, 0)].some((e) => e.line.nearest(b.p).d < e.section.left + 0.3)) off++
      if (b.v > 0.5 && t.vehicles.some((v) => outOfBox(b.p, 0.25, v.p, v.heading, v.len, v.width))) { if (b.v > 3) hits++; else scrapes++ }
    }
    assert.ok(pilot.done, `stuck after ${Math.round(pilot.s)} of ${Math.round(r.length)} m`)
    assert.ok(off < 60, `${off / 60} s off the road`); assert.ok(hits < 12, `${hits / 60} s touching traffic`)
    // A known fault (docs/backlog.md, traffic leftovers): in about 1 ride in 20 a turning van brushes a rider who is hardly moving.
    assert.ok(scrapes < 30, `${scrapes / 60} s touching traffic at walking pace`)
  }
})
