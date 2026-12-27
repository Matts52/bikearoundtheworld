// Saskatoon: over the river by the city's own ride, on the riverbank trail and the Broadway Bridge.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { crossing } from './crossing.ts'
import { saskatoon } from './load.ts'

const { load, skip } = saskatoon
test('CITY-3: a route over the river can be planned and ridden end to end', { skip }, () => crossing(load().settings.ride.stops, 'calm', false))
test('someone on a path below a bridge stays below, and someone on it stays on it', { skip }, () => {
  const { ground, graph } = load(), open = [...ground.decks.values()].filter((d) => !d.closed)
  let seen = 0
  for (const e of graph.edges) {
    if (ground.decks.has(e.id) || !e.src.bikeOk || e.src.kind !== 'path') continue
    for (let s = 2; s < e.line.length; s += 4) {
      const p = e.line.place(s).p, land = ground.height(...p), top = ground.height(...p, Infinity)
      if (top - land < 4) continue
      if (!open.some((d) => { const h = d.line.nearest(p); return h.d < Math.max(d.left, d.right) + 0.3 && Math.abs(ground.on(d.edge, p) - top) < 0.01 })) { assert.ok(ground.height(...p, top) < top, 'nobody rides on a freeway'); continue }
      seen++
      assert.equal(ground.height(...p, land), land); assert.equal(ground.height(...p, top), top)
    }
  }
  assert.ok(seen > 10, `${seen} places under bridges`)
})
