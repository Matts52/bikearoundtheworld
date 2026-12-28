// Trees from a satellite picture: BUG-53. Only where it is green, only where there is room, and the same every time.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Vec } from '../src/geo/coords.ts'
import { dist } from '../src/geo/polyline.ts'
import { standing } from '../src/world/standing.ts'
import { dayOf, BAKU_FROM_ORBIT, greenness, openGreen, packGreen, plantGreen } from '../pipeline/green.ts'
import { pack } from './load.ts'

const baku = pack('baku'), all = [0, 0, 200, 200] as [number, number, number, number]
test('a leaf is green, concrete is not, and the count the archive adds is taken off', () => { assert.ok(greenness(1400, 4200) > 0.7); assert.ok(Math.abs(greenness(3000, 3200)) < 0.1); assert.ok(greenness(1300, 1050) < 0) })
test('a packed picture reads back where it lay, and outside it nothing is green', () => {
  const g = openGreen(packGreen({ west: 0, south: 0, east: 3, north: 2, nx: 3, ny: 2, item: 'x' }, [0.1, 0.2, 0.3, -0.4, 0.5, 0.6]))
  assert.ok(Math.abs(g.at(0.5, 1.5) - 0.1) < 1e-9); assert.ok(Math.abs(g.at(0.5, 0.5) + 0.4) < 1e-9); assert.ok(Math.abs(g.at(2, 1.5) - 0.25) < 1e-9); assert.equal(g.at(9, 9), -1)
})
test('trees stand only where it is green, apart from each other and from those on the map, and the same every time', () => {
  const mapped: Vec[] = [[50, 50], [60, 50]], open = { open: (p: Vec) => p[1] < 150 }, grow = () => plantGreen((p) => (p[0] < 100 ? 0.8 : 0.1), all, open, mapped, () => false), { trees, left } = grow()
  assert.ok(trees.length > 200); assert.deepEqual(grow().trees, trees); assert.ok(left['green, but no room'] > 50)
  for (const [i, t] of trees.entries()) { assert.ok(t[0] < 100 && t[1] < 150); assert.notEqual(t[4], 'palm'); for (const m of mapped) assert.ok(dist(m, [t[0], t[1]]) >= 3.2); for (const o of trees.slice(i + 1)) assert.ok(dist([o[0], o[1]], [t[0], t[1]]) >= 3.2) }
})
test('in Baku none of them stands on a street, a walk, in a house or in the sea, and the pack says whose picture it is', { skip: baku.skip }, () => {
  const { graph, streets, ground, info, data } = baku.load(), { parkTrees, buildings } = baku.everything(), stand = standing(graph, streets, buildings)
  assert.ok(parkTrees.length > 8000); assert.equal(data.dates.parkTrees, dayOf(BAKU_FROM_ORBIT)); assert.match(info.sources.parkTrees.notice!, /Contains modified Copernicus Sentinel data 2026/)
  for (const t of parkTrees) { const p: Vec = [t[0], t[1]]; assert.ok(!ground.isSea(...p) && stand.open(p, 1), `${t[4]} at ${p}`) }
})
