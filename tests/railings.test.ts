// Railings hold. A rider who steers into the railing, from every few metres of every long bike path on a bridge, stays up there. Not the first 10 and last 20 m, nor the roadways.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Vec } from '../src/geo/coords.ts'
import { newBike, stepBike } from '../src/sim/bike.ts'
import { Solid } from '../src/world/solid.ts'
import { newYork, saskatoon, sample } from './load.ts'

for (const [name, city, least] of [['New York', newYork, sample(250, 1000)], ['Saskatoon', saskatoon, sample(50, 200)]] as const) test(`steering into the railings of ${name}'s bridges ends at the railings`, { skip: city.skip }, () => {
  const c = city.load(), { ground, graph } = c, solid = new Solid(graph, c.info.tiles.size, undefined, ground, c.streets.areas), falls: string[] = []; let tries = 0
  for (const d of ground.decks.values()) {
    const e = graph.edges[d.edge]; if (e.src.kind !== 'path' || d.line.length < 60) continue
    for (let s = 10; s < d.line.length - 20; s += sample(20, 5)) for (const side of [1, -1]) {
      const q = d.line.place(s), z0 = ground.on(d.edge, q.p); if (z0 - ground.height(...q.p) < 6) continue
      tries++
      const b = newBike(q.p, q.heading + side * 0.35, z0), h0 = b.heading; b.v = 4
      for (let k = 0, cool = 0; k < 240; k++, cool -= 1 / 60) {
        const before = b.z
        stepBike(b, { pedal: 0.5, brake: 0, steer: 0 }, 1 / 60, ground, null, true); b.heading = h0
        // As the game does it.
        for (const r of [0.45, -0.45]) {
          const at: Vec = [b.p[0] + Math.cos(h0) * r, b.p[1] + Math.sin(h0) * r], hit = solid.push(at, 0.32, b.z); if (!hit) continue
          b.p[0] += hit.p[0] - at[0]; b.p[1] += hit.p[1] - at[1]
          const into = -(Math.cos(h0) * hit.nx + Math.sin(h0) * hit.ny) * b.v; if (into > 1.6 && cool <= 0) { cool = 1; b.v *= 0.15 } else if (into > 0.3) b.v *= 0.9
        }
        if (b.z < before - 1.2) { falls.push(`${e.src.name}, way ${e.src.way}, ${s} m along: ${before.toFixed(1)} to ${b.z.toFixed(1)} m`); break }
      }
    }
  }
  assert.ok(tries > least, `${tries} tries`); assert.deepEqual(falls, [], `${falls.length} of ${tries}`)
})
