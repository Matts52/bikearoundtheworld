// What is drawn as masonry in Baku is what stops the rider: the walls and gates of the Old City and the railing by the sea, all from src/world/masonry.ts.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { projection, type Vec } from '../src/geo/coords.ts'
import { dist, inside, Line } from '../src/geo/polyline.ts'
import type { City } from '../src/world/city.ts'
import { broadPlan, curtains, faces, footing, frontsOf, GATES, gatePlan, gatesOf, masonryOf, near, OPEN, plans, POST, railing, THICK } from '../src/world/masonry.ts'
import { Solid } from '../src/world/solid.ts'
import { walls } from '../src/render/walls.ts'
import { pack, saskatoon, skip } from './load.ts'

const baku = pack('baku'), R = 0.32 // as wide as the game takes a rider to be
/** All that stands in the city, with every tile open. */
const standing = (city: City, tile = baku.tile) => { const s = new Solid(city.graph, city.info.tiles.size, 0, city.ground, city.streets.areas, masonryOf(city)); for (const key of city.info.tiles.have) s.open(key, tile(key)); return s }
/** Someone who goes straight from a towards b in steps of a slow ride, and is put back by whatever they hit. Where they went. */
const go = (s: Solid, a: Vec, b: Vec, r = R): Vec[] => {
  const L = dist(a, b), u: Vec = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], way: Vec[] = [a]; let p = a
  for (let d = 0; d < L; d += 0.1) { p = [p[0] + u[0] * 0.1, p[1] + u[1] * 0.1]; for (let k = 0; k < 3; k++) { const hit = s.push(p, r); if (!hit) break; p = hit.p } way.push(p) }
  return way
}
const free = (s: Solid, p: Vec) => !s.push(p, R)

test('a rider goes through every gate both ways, with room for a bike beside them', { skip: baku.skip }, () => {
  const city = baku.load(), s = standing(city), gates = gatesOf(city); assert.equal(gates.length, GATES.length)
  for (const g of gates) {
    const { doors, put, back } = gatePlan(city, g), y0 = -back - 1.2, y1 = g.deep - back + 1.2; let led = 0
    // Straight through the middle of each arch, 1.2 m wide.
    for (const x of doors) for (const [a, b] of [[put(x, y0), put(x, y1)], [put(x, y1), put(x, y0)]]) assert.ok(dist(go(s, a, b, 0.6).at(-1)!, b) < 0.15, `arch at ${a.map(Math.round)}`)
    // Along whatever the map leads through it, wherever that crosses the wall.
    for (const l of [...city.streets.walks.filter((w) => !w.shape).map((w) => new Line(w.pts)), ...city.graph.edges.map((e) => e.line)]) {
      const across = new Line([g.from, g.to]), h = l.nearest(across.place(across.length / 2).p); if (h.d > across.length / 2) continue
      const s0 = Math.max(0, h.s - 6), s1 = Math.min(l.length, h.s + 6), a = l.place(s0).p, b = l.place(s1).p, side = (p: Vec) => (g.to[0] - g.from[0]) * (p[1] - g.from[1]) - (g.to[1] - g.from[1]) * (p[0] - g.from[0]); if (side(a) * side(b) >= 0) continue
      led++; for (const back of [false, true]) { let p = back ? b : a; for (let d = 0.25; d <= s1 - s0; d += 0.25) { const to = l.place(back ? s1 - d : s0 + d).p; if (dist(p, to) > 1e-6) p = go(s, p, to).at(-1)! } assert.ok(dist(p, back ? a : b) < 0.6, `the way through the gate at ${g.from} is blocked near ${p.map((v) => v.toFixed(1))}`) }
    }
    if (!g.id) assert.ok(led > 0, `nothing leads through the gate at ${g.from}`)
  }
})
test('no rider gets through a wall, a tower or the pillar of a gate', { skip: baku.skip }, () => {
  const city = baku.load(), s = standing(city); let tried = 0, all = 0
  for (const plan of plans(city)) {
    for (const { path } of curtains(plan)) {
      const { at, way, n, front, back } = faces(path, plan.out), l = new Line(at), outline = [...front, ...back.reverse()]
      // Straight at it and slantwise, from both sides, at every battlement.
      for (let i = 1; i + 1 < at.length; i++) for (const side of [1, -1]) for (const slant of [0, 1.5]) {
        const a: Vec = [at[i][0] + n[i][0] * side * 2, at[i][1] + n[i][1] * side * 2], b: Vec = [at[i][0] - n[i][0] * side * 2 + way[i][0] * slant, at[i][1] - n[i][1] * side * 2 + way[i][1] * slant]; all++; if (!free(s, a)) continue; tried++
        for (const p of go(s, a, b)) assert.ok(!inside(p, outline) && l.nearest(p).d > THICK / 2, `through the wall at ${at[i].map((v) => v.toFixed(1))}`)
      }
    }
    for (const t of plan.towers) if (!near(t.mid, OPEN)) { const ring = footing(t); for (let k = 0; k < 9; k++) { const c = (k / 8) * Math.PI, out = (d: number): Vec => [t.mid[0] - t.u[0] * Math.cos(c) * (t.wide + d) + t.n[0] * Math.sin(c) * (t.deep + d), t.mid[1] - t.u[1] * Math.cos(c) * (t.wide + d) + t.n[1] * Math.sin(c) * (t.deep + d)]; if (free(s, out(2))) for (const p of go(s, out(2), t.mid)) assert.ok(!inside(p, ring), `into the tower at ${t.mid.map(Math.round)}`) } }
  }
  assert.ok(tried > all * 0.75 && tried > 1000, `${tried} of ${all}`)
  const { ring, put, L } = broadPlan(); for (const x of [0.25, 0.5, 0.75]) for (const p of go(s, put(L * x, 8), put(L * x, 1))) assert.ok(!inside(p, ring), 'into the broad tower')
  for (const g of gatesOf(city)) { const { solid, put, back } = gatePlan(city, g); for (const [x0, x1] of solid) for (const [y0, y1] of [[-back - 1.5, g.deep - back + 1.5], [g.deep - back + 1.5, -back - 1.5]]) { const x = (x0 + x1) / 2, box = [put(x0, -back), put(x1, -back), put(x1, g.deep - back), put(x0, g.deep - back)]; for (const p of go(s, put(x, y0), put(x, y1))) assert.ok(!inside(p, box), `into a pillar of the gate at ${g.from}`) } }
})
test('the railing by the sea stops the rider all along, and opens where a path is led through it', { skip: baku.skip }, () => {
  const city = baku.load(), s = standing(city)
  const against = (c: City, solid: Solid) => { let n = 0; for (const f of frontsOf(c)) for (const run of railing(c, f)) { const l = new Line(run); for (let d = 0; d <= l.length; d += 2.3) for (const side of [1, -1]) { const at = Math.min(d, l.length - 0.01); n++; for (const p of go(solid, l.place(at, side * 2).p, l.place(at, -side * 2).p)) assert.ok(l.nearest(p).d > POST + 0.02, `through the railing at ${l.place(at).p.map(Math.round)}`) } } return n }
  assert.ok(against(city, s) > 900)
  // Part of it is by a tile the pack does not hold, which nothing opens; and what stands does not go when a tile closes.
  const size = city.info.tiles.size, have = new Set(city.info.tiles.have); assert.ok(frontsOf(city).some((f) => railing(city, f).flat().some((p) => !have.has(p.map((v) => Math.floor(v / size)).join())))); for (const key of have) s.close(key); assert.ok(against(city, s) > 900)
  // The same city with a path from the land to the water across the first railing.
  const f = frontsOf(city)[0], mid = (f.s0 + f.s1) / 2, a = f.shore.place(mid, f.side * (f.quay.inset + 6)).p, b = f.shore.place(mid, f.side * (f.quay.inset - 3)).p, open = { ...city, streets: { ...city.streets, walks: [...city.streets.walks, { ...city.streets.walks.find((w) => !w.shape)!, pts: [a, b] }] } } as City, s2 = standing(open)
  assert.equal(railing(open, frontsOf(open)[0]).length, railing(city, f).length + 1); assert.ok(dist(go(s2, a, b, 0.6).at(-1)!, b) < 0.15); assert.ok(dist(go(s2, b, a, 0.6).at(-1)!, a) < 0.15); assert.ok(dist(go(s, a, b).at(-1)!, b) > 2); assert.ok(against(open, s2) > 900)
})
test('masonry blocks no street or path: a rider on the middle line of each is never pushed aside by it', { skip: baku.skip }, () => {
  const city = baku.load(), s = new Solid(city.graph, city.info.tiles.size, 0, undefined, [], masonryOf(city)); for (const key of city.info.tiles.have) s.open(key, { buildings: [], trees: [] })
  for (const e of city.graph.edges) if (e.src.bikeOk) for (let d = 0; d <= e.line.length; d += 0.5) { const p = e.line.place(d).p; assert.ok(!s.push(p, 0.6), `${e.src.name || e.src.kind} at ${p.map(Math.round)}`) }
})
test('a city without masonry has the walls it had: the sides of its buildings and nothing else', { skip: skip || saskatoon.skip }, () => {
  for (const p of [pack('sf-wiggle'), saskatoon]) {
    const city = p.load(), one = () => new Solid(city.graph, city.info.tiles.size, undefined, city.ground, city.streets.areas), a = one(), b = new Solid(city.graph, city.info.tiles.size, undefined, city.ground, city.streets.areas, masonryOf(city)); assert.equal(masonryOf(city), null)
    for (const key of city.info.tiles.have.slice(0, 12)) { const tile = p.tile(key); a.open(key, tile); b.open(key, tile); assert.equal((b as unknown as { tiles: Map<string, { walls: unknown[] }> }).tiles.get(key)!.walls.length, tile.buildings.flatMap((o) => o.ring.filter((q, i) => dist(q, o.ring[(i + 1) % o.ring.length]) > 0.1)).length) }
    assert.deepEqual(b, a)
  }
})
test('BUG-40: iron bars fill the arch of the small north gate over a rider\'s head, nowhere lower, and the game has words for it', { skip: baku.skip }, () => {
  const city = baku.load(), g = gatesOf(city).filter((o) => o.iron); assert.equal(g.length, 1); assert.match(g[0].photo, /2026/)
  const { put, back, L } = gatePlan(city, g[0]), zero = Math.max(...[2, L / 2, L - 2].map((x) => city.ground.height(...put(x, 0)))), way = put(L / 2, g[0].deep / 2 - back)
  let bars = 0; const work = walls(city); let s = work.next(); while (!s.done) s = work.next()
  for (const m of s.value) { const p = m.geometry.getAttribute('position'), c = m.geometry.getAttribute('color'); for (let i = 0; i < p.count; i++) if (c.getX(i) < 0.02 && dist([p.getX(i), -p.getZ(i)], way) < g[0].half + 0.1 && Math.abs(c.getX(i) - c.getZ(i)) < 0.005) { bars++; assert.ok(p.getY(i) > zero + 2.2, `a bar at ${(p.getY(i) - zero).toFixed(2)} m`) } }
  assert.ok(bars > 60, `${bars}`)
  const words = city.settings.words ?? []; assert.equal(words.length, 1); assert.match(words[0].text, /may be shut/); assert.ok(dist(projection(city.info.origin).toLocal(...words[0].at), way) < 5)
})
