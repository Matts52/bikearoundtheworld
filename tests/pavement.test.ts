import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Vec } from '../src/geo/coords.ts'
import { inside } from '../src/geo/polyline.ts'
import { Slabs } from '../src/render/pavement.ts'
import { clip, Pavement, SLAB } from '../src/world/pavement.ts'
import { walksOf } from '../src/world/walks.ts'
import { load, paved, saskatoon, skip, tile } from './load.ts'

const blocks = () => { const city = load(); return city.graph.edges.filter((e) => e.src.kind === 'street' && e.src.cls !== 'service' && !e.inner && e.line.length - e.trimA - e.trimB > 20) }

test('clip keeps the part of a square where the value is positive', () => {
  const square = (f: number[]) => clip([[0, 0], [1, 0], [1, 1], [0, 1]].map((p, i) => ({ p: p as Vec, f: f[i] })))
  assert.equal(square([1, 1, 1, 1]).edge, null); assert.equal(square([-1, -1, -1, -1]).ring.length, 0)
  assert.deepEqual(square([1, -1, -1, 1]), { ring: [[0, 0], [0.5, 0], [0.5, 1], [0, 1]], edge: [[0.5, 0], [0.5, 1]] })
})
test('sidewalks: nothing is raised on a road, a bikeway or a path', { skip }, () => {
  const city = load(), walk = paved()
  for (const e of city.graph.edges) {
    if (e.src.kind === 'freeway' || city.ground.decks.has(e.id)) continue // a bridge has its own surface; what lies under it is not on it
    for (let s = 0; s < e.line.length; s += 7) for (const share of [-0.98, -0.5, 0, 0.5, 0.98]) { const p = e.line.place(s, share * e.section.left).p; assert.equal(walk.lift(...p), 0, `raised on ${e.src.name || e.src.kind} ${e.id} at ${s}`) }
  }
})
test('sidewalks: people walk on the slab, not in the road', { skip }, () => {
  const city = load(), walk = paved()
  let all = 0, off = 0
  for (const e of city.graph.edges) for (const w of walksOf(city.graph).along(e.id)) if (w.kind === 'walk') for (let d = 0; d < w.line.length; d += 4) { all++; const p = w.line.place(d).p; if (!walk.lift(...p) && ![...city.graph.around(p, 3)].some((o) => o.src.kind === 'path' && o.line.nearest(p).d < o.section.left + 0.5)) off++ } // a path beside the street is a place to walk too
  assert.ok(all > 10000); assert.ok(off / all < 0.01, `${off} of ${all} places on foot are not on a sidewalk`)
})
test('sidewalks: a crosswalk meets a ramp that starts at the road and climbs to the slab', { skip }, () => {
  const city = load(), walk = paved(), { bounds: [x0, y0, x1, y1] } = city.info, ramps = [...walk.ramps(Math.min(x0, -400), Math.min(y0, -400), Math.min(x1, 400), Math.min(y1, 400))]
  assert.ok(ramps.length > 50, `${ramps.length} ramps`)
  // A handful, where two kerbs end beside each other, start with a step of up to 9 cm: 10 of 7,469 since the halves of divided streets are narrower (BUG-51), 6 before.
  const steep = ramps.map((r) => walk.rise(...r.p, Math.max(0, walk.at(...r.p).road))).filter((h) => h >= 0.05)
  assert.ok(steep.length <= ramps.length / 700 && steep.every((h) => h < 0.1), `${steep.length} of ${ramps.length} ramps start with a step, up to ${Math.max(...steep)} m`)
  for (const e of blocks().slice(0, 200)) { const p = e.line.place(e.line.length / 2, e.section.left + 0.8).p, at = walk.at(...p); if (at.road > 0.5 && at.walk < -0.5) assert.ok(walk.lift(...p) <= SLAB.high) }
})
test('sidewalks: paving reaches a wall close behind it, and never a mapped park', { skip }, () => {
  const walk = paved()
  let carried = 0
  for (const e of blocks()) for (const side of [1, -1] as const) for (let i = 5; i < e.line.length - 5; i += 10) {
    const own = side > 0 ? e.section.sidewalkL : e.section.sidewalkR, back = walk.back(e, side, i)
    assert.ok(back <= SLAB.widest + 0.01)
    if (back > own + 0.5) carried++
  }
  assert.ok(carried > 200, `${carried}`)
})
test('sidewalks: poles that a corner or a wide junction left in the road are moved on to the slab', { skip }, () => {
  const walk = paved()
  let moved = 0, stuck = 0, all = 0
  for (const e of blocks()) for (const [s, side] of [[e.trimA, 1], [e.line.length - e.trimB, -1]] as const) {
    const p = e.line.place(s, side * (e.section.left + 0.9)).p, q = walk.clear(p); all++
    if (!q) { stuck++; continue }
    const at = walk.at(...q); assert.ok(!at.cut && !at.open)
    if (q !== p) { moved++; assert.ok(at.road >= 0.4 && at.walk <= -0.4) }
  }
  assert.ok(moved > 20, `${moved} moved`); assert.ok(stuck < all * 0.0055, // 69 of 13,208 since BUG-51, 61 before
     `${stuck} of ${all} have nowhere to stand`)
})
test('sidewalks: the painter fills what a rounded corner gives to the road', { skip }, () => {
  const city = load(), walk = paved()
  let cut = 0, bare = 0
  for (const j of city.graph.junctions.filter((j) => j.approaches.length > 2).slice(0, 60)) for (let x = -14; x <= 14; x += 0.7) for (let y = -14; y <= 14; y += 0.7) {
    const p: Vec = [j.p[0] + x, j.p[1] + y]
    if (!walk.at(...p, false).cut) continue
    cut++
    if (!walk.cuts(p[0] - 0.3, p[1] - 0.3, p[0] + 0.3, p[1] + 0.3).some((r) => inside(p, r))) bare++
  }
  assert.ok(cut > 200, `${cut}`); assert.ok(bare / cut < 0.03, `${bare} of ${cut} left unpainted`)
})
test('sidewalks: the slab near a rider stays within its budget', { skip }, () => {
  const slabs = new Slabs(load())
  for (const k of ['-1,-1', '-1,0', '0,-1', '0,0']) slabs.open(k, tile(k))
  assert.equal(slabs.update(0, 0, () => false), 0)
  const meshes = slabs.group.children as unknown as { geometry: { attributes: Record<string, { count: number; array: ArrayLike<number> }> } }[]
  assert.ok(meshes.length <= 60, `${meshes.length} meshes`); assert.ok(meshes.reduce((n, m) => n + m.geometry.attributes.position.count / 3, 0) < 250_000)
  for (const m of meshes) for (const a of Object.values(m.geometry.attributes)) assert.ok(Array.prototype.every.call(a.array, Number.isFinite), 'a broken corner')
})
test('sidewalks: bridges carry none, no kerb crosses their ends, and the streets below keep theirs', { skip: saskatoon.skip }, () => {
  const city = saskatoon.load(), walk = saskatoon.paved(), { ground } = city, open = [...ground.decks.values()].filter((d) => !d.closed)
  let low = 0, high = 0
  assert.ok(open.length > 0)
  for (const d of open) for (let s = 0; s <= d.line.length; s += 2) for (const o of [-0.8, 0, 0.8]) {
    const p = d.line.place(s, o * (o > 0 ? d.left : d.right)).p, z = ground.on(d.edge, p), over = z - ground.height(...p)
    if (over > 0.01) { high++; assert.equal(walk.lift(...p, z), 0, `someone on bridge ${d.edge} is raised`) }
    if (over < 1) { low++; assert.ok(walk.at(...p).road <= 0, `a kerb across the end of bridge ${d.edge} at ${s}`) }
  }
  assert.ok(low > 20 && high > 200, `${low} low places, ${high} on bridges`)
  for (const e of city.graph.edges) {
    if (e.src.kind === 'freeway' || ground.decks.has(e.id)) continue
    for (let s = 0; s < e.line.length; s += 14) for (const share of [-0.98, 0, 0.98]) { const p = e.line.place(s, share * e.section.left).p; assert.equal(walk.lift(...p), 0, `raised on ${e.src.name || e.src.kind} ${e.id} at ${s}`) }
  }
})
test('sidewalks: walls count from when their tile opens until it closes, in whatever order that happens', { skip }, () => {
  const city = load(), walk = new Pavement(city), all = paved(), e = blocks().find((b) => Array.from({ length: 9 }, (_, i) => all.back(b, 1, 5 + i)).some((w) => w > b.section.sidewalkL + 0.5))!, seen = () => Array.from({ length: Math.floor(e.line.length) }, (_, i) => walk.back(e, 1, i))
  const bare = seen(), size = city.info.tiles.size, m = e.line.place(e.line.length / 2).p, near = city.info.tiles.have.filter((k) => { const [i, j] = k.split(',').map(Number); return Math.abs((i + 0.5) * size - m[0]) < 2 * size && Math.abs((j + 0.5) * size - m[1]) < 2 * size })
  for (const k of near) walk.open(k, tile(k))
  assert.deepEqual(seen(), Array.from({ length: bare.length }, (_, i) => all.back(e, 1, i))); assert.notDeepEqual(seen(), bare)
  for (const k of near) walk.close(k)
  assert.deepEqual(seen(), bare)
})
