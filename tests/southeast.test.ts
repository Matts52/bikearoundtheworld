// FRQ-71: the southeast of Saskatoon. One city with the old map, over the highways and not into them, with level ponds.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { projection, type Vec } from '../src/geo/coords.ts'
import { area, inside } from '../src/geo/polyline.ts'
import { wayThrough } from '../src/sim/way.ts'
import { beltOf } from '../src/world/house.ts'
import { packHeights, unpackHeights } from '../src/world/pack.ts'
import { saskatoon } from './load.ts'

const { load, skip } = saskatoon
const HOODS: [string, number, number][] = [['Rosewood', -106.5563, 52.093], ['Stonebridge', -106.6246, 52.0828], ['Briarwood', -106.57, 52.1055], ['Lakeview', -106.5969, 52.0985], ['Eastview', -106.6098, 52.0971]]
test('FRQ-71: one can ride from the riverbank to every new neighbourhood, and back', { skip }, () => {
  const c = load(), at = projection(c.info.origin), town = at.toLocal(-106.659, 52.1262)
  for (const [name, lon, lat] of HOODS) { assert.ok(wayThrough(c, [town, at.toLocal(lon, lat)]), `to ${name}`); assert.ok(wayThrough(c, [at.toLocal(lon, lat), town]), `from ${name}`) }
})
test('FRQ-71: streets cross Circle Drive and Highway 16 high enough over a road that is not lifted with them', { skip }, () => {
  const c = load(), { graph, ground } = c, at = projection(c.info.origin); let seen = 0
  for (const [name, lon, lat] of [['Clarence', -106.6466, 52.0898], ['Preston', -106.6226, 52.0893], ['Taylor', -106.6045, 52.1047], ['Boychuk', -106.5745, 52.0874]] as const) {
    const p = at.toLocal(lon, lat), over = [...ground.decks.values()].filter((d) => !d.closed && d.line.nearest(p).d < 25)
    assert.ok(over.length, `${name} has a bridge`)
    for (const d of over) for (let s = 0; s < d.line.length; s += 2) {
      const q = d.line.place(s).p, under = [...graph.around(q, 0)].filter((e) => e.src.kind === 'freeway' && !e.src.bridge && e.line.nearest(q).d < 2 && Math.min(e.line.nearest(q).s, e.line.length - e.line.nearest(q).s) > 1) // a ramp that ends at the bridge is no road under it
      for (const e of under) { seen++; const gap = ground.on(d.edge, q) - ground.on(e.id, q); assert.ok(gap > 4 && gap < 10, `${name}: ${gap.toFixed(1)} m over ${e.src.name}`) }
    }
  }
  assert.ok(seen > 20, `${seen} places`)
})
test('FRQ-71: a road goes on at the height of the bridge it leaves', { skip }, () => {
  const { graph, ground } = load()
  for (const d of ground.decks.values()) { const e = graph.edges[d.edge]; if (e.src.kind !== 'street') continue
    for (const [n, z] of [[e.a, d.z[0]], [e.b, d.z[d.z.length - 1]]] as const) if (graph.at[n].some((id) => { const o = graph.edges[id].src; return !o.bridge && o.kind === 'street' })) assert.ok(Math.abs(ground.height(...graph.nodes[n]) - z) < 1, `${e.src.name}: ${z} m, then ${ground.height(...graph.nodes[n]).toFixed(1)}`) }
})
// The sixth, on 8th Street east of Circle Drive, is BUG-70.
test('FRQ-71: where a ramp of Circle Drive meets a street, the light in the record is there, and the ramp has its turn', { skip }, () => {
  const c = load(), at = projection(c.info.origin)
  for (const [lon, lat] of [[-106.62267, 52.08869], [-106.62269, 52.09003], [-106.64658, 52.08907], [-106.64659, 52.09034], [-106.60361, 52.11469]] as const) {
    const j = c.graph.junctions.filter((x) => x.signal && Math.hypot(x.p[0] - at.toLocal(lon, lat)[0], x.p[1] - at.toLocal(lon, lat)[1]) < 25); assert.ok(j.length, `a light at ${lon}, ${lat}`)
    for (const x of j) assert.ok(x.groups >= 2, `${x.groups} phases at ${lon}, ${lat}`)
  }
})
test('FRQ-71: the ponds of the southeast lie level', { skip }, () => {
  const { streets, ground, info } = load(), east = projection(info.origin).toLocal(-106.6, 52.1)[0]; let ponds = 0
  for (const a of streets.areas) {
    if (a.kind !== 'water' || a.ring[0][0] < east || Math.abs(area(a.ring)) < 2000 || !a.ring.every(([x, y]) => info.ground.some((g) => x > g.x && y > g.y && x < g.x + (g.nx - 1) * g.step && y < g.y + (g.ny - 1) * g.step))) continue // beyond the boxes lies far land
    const xs = a.ring.map((p) => p[0]), ys = a.ring.map((p) => p[1]), z: number[] = []
    for (let x = Math.min(...xs); x < Math.max(...xs); x += 6) for (let y = Math.min(...ys); y < Math.max(...ys); y += 6) if (([[0, 0], [4, 0], [-4, 0], [0, 4], [0, -4]] as Vec[]).every(([i, j]) => inside([x + i, y + j], a.ring))) z.push(ground.height(x, y))
    if (z.length < 10) continue
    // Its rim keeps the height of the shore, like the river's, so the upper part of the readings is not water.
    ponds++; z.sort((p, q) => p - q); assert.ok(z[Math.floor(z.length * 0.6)] - z[Math.floor(z.length * 0.05)] < 0.1, `a pond of ${Math.round(Math.abs(area(a.ring)))} m² slopes at ${a.ring[0].map(Math.round)}`)
  }
  assert.ok(ponds >= 5, `${ponds} ponds`)
})
test('FRQ-71: nobody parks on Boychuk Drive, and the game does not claim to know', { skip }, () => {
  const { graph } = load(), all = graph.edges.filter((e) => e.src.name === 'Boychuk Drive' && e.src.cls === 'secondary' && !e.src.bridge && e.line.length > 60); assert.ok(all.length > 10)
  for (const e of all) { assert.ok(!e.section.strips.some((s) => s.kind === 'park')); assert.ok(e.src.parkR === null || e.src.parkR === false) }
  assert.ok(graph.edges.some((e) => e.src.name === 'Broadway Avenue' && e.section.strips.some((s) => s.kind === 'park')), 'Broadway keeps its cars')
})
test('FRQ-71: a neighbourhood has the houses of its years', { skip }, () => {
  const c = load(), at = projection(c.info.origin), of = (lon: number, lat: number) => beltOf(c, at.toLocal(lon, lat))
  assert.equal(of(-106.61, 52.097), 'sixties'); assert.equal(of(-106.59, 52.098), 'eighties'); assert.equal(of(-106.5563, 52.093), 'new'); assert.equal(of(-106.6246, 52.0828), 'new'); assert.equal(of(-106.57, 52.1165), 'sixties'); assert.equal(of(-106.66, 52.125), undefined)
})
test('heights come back as they were packed', () => {
  for (const [nx, ny] of [[1, 1], [1, 7], [7, 1], [13, 9]]) { const z = Int16Array.from({ length: nx * ny }, (_, i) => ((i * 7919) % 30000) - 15000); assert.deepEqual(unpackHeights(packHeights(z, nx), nx), z) }
})
