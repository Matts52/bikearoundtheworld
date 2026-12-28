// Places to fly to: each on a street a rider may ride, looking along it.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { angleDiff } from '../src/geo/polyline.ts'
import { onMap } from '../src/world/area.ts'
import { CITIES } from '../src/world/cities.ts'
import { pack } from './load.ts'

for (const { id, name } of CITIES) {
  const { load, skip } = pack(id)
  test(`${name}: every place to fly to is on a street to ride, and looks along it`, { skip }, () => {
    const { graph, streets, info } = load(), spots = streets.spots ?? []
    assert.ok(spots.length >= 12 && spots.length <= 45, `${spots.length} places`); assert.equal(new Set(spots.map((s) => s.name)).size, spots.length)
    for (const rank of [1, 2, 3]) assert.ok(spots.some((s) => s.rank === rank))
    for (const s of spots) {
      assert.ok(onMap(info, s.p), s.name)
      const on = [...graph.around(s.p, 12)].some((e) => { const h = e.line.nearest(s.p); return e.src.bikeOk && h.d < e.section.left + 1 && Math.abs(Math.cos(angleDiff(h.heading, s.look!))) > 0.97 })
      assert.ok(on, `${s.name} lands on a street and looks along it`)
    }
  })
}
