// New York: its bridges, and what its records do and do not say.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fromNewYorkFeet, toNewYorkFeet } from '../pipeline/lambert.ts'
import { plain } from '../pipeline/new-york.ts'
import { projection } from '../src/geo/coords.ts'
import type { Vec } from '../src/geo/coords.ts'
import { inside, within } from '../src/geo/polyline.ts'
import { rng } from '../src/geo/random.ts'
import { Router } from '../src/route/router.ts'
import { toGpx } from '../src/route/gpx.ts'
import { crossingStress, streetStress } from '../src/route/stress.ts'
import { evidence } from '../src/world/evidence.ts'
import type { Dir } from '../src/world/graph.ts'
import { SEA } from '../src/world/ground.ts'
import { Solid } from '../src/world/solid.ts'
import { newYork } from './load.ts'

const { load, skip } = newYork
const local = (lon: number, lat: number) => projection(load().info.origin).toLocal(lon, lat)

test('the city\'s feet and the map\'s degrees meet', () => {
  // The projection's own origin, by its definition: 984,250 feet east at 74 degrees west, 0 feet north at 40 degrees 10 minutes.
  const [x, y] = toNewYorkFeet(-74, 40 + 10 / 60); assert.ok(Math.abs(x - 984250) < 0.01 && Math.abs(y) < 0.01, `${x}, ${y}`)
  const [lon, lat] = fromNewYorkFeet(...toNewYorkFeet(-73.96, 40.71)); assert.ok(Math.abs(lon + 73.96) < 1e-9 && Math.abs(lat - 40.71) < 1e-9)
})
test('two spellings of a street are one, and two streets stay two', () => {
  for (const [a, b] of [['E 10 ST', 'East 10th Street'], ['EAST   10 STREET', 'East 10th Street'], ['12 ST', 'East 12th Street'], ['1 AV', '1st Avenue'], ['AVE C', 'Avenue C'], ['AV OF THE AMERICAS', '6th Avenue'], ['S 4 ST', 'South 4th Street'], ['CADMAN PLZ W', 'Cadman Plaza West']]) assert.equal(plain(a), plain(b), `${a} is ${b}`)
  for (const [a, b] of [['1st Avenue', '1st Street'], ['North 4th Street', 'South 4th Street'], ['East Broadway', 'Broadway']]) assert.notEqual(plain(a), plain(b), `${a} is not ${b}`)
})
test('each of the three bridges has a path a bike can ride, as steep and as high as the real ones roughly are', { skip }, () => {
  const c = load(), r = new Router(c)
  for (const [name, from, to] of [['Manhattan Bridge', [-73.9948, 40.7165], [-73.9866, 40.6990]], ['Brooklyn Bridge Bicycle Path', [-74.0045, 40.7135], [-73.9893, 40.6975]], ['Williamsburg Bridge', [-73.9868, 40.7185], [-73.9600, 40.7110]]] as [string, [number, number], [number, number]][]) for (const [a, b] of [[from, to], [to, from]]) {
    const way = r.find([local(...a), local(...b)], 'calm'); assert.ok(way, name)
    assert.ok(way.runs.some((q) => c.graph.edges[q.edge].src.name === name && Math.abs(q.s1 - q.s0) > 400), `goes by the ${name}`)
    const { z, steepest, descent } = c.ground.profile(way.pts, way.z0); assert.ok(Math.max(steepest, descent) < 0.11, `${name}: ${Math.round(Math.max(steepest, descent) * 100)}%`); assert.ok(Math.max(...z) > 38 && Math.max(...z) < 52, `${name}: ${Math.max(...z)} m at the top`)
  }
})
test('a building under a bridge is no wall to a rider on it, and is one to a rider below', { skip }, () => {
  const c = load(), solid = new Solid(c.graph, c.info.tiles.size, undefined, c.ground), { buildings } = newYork.everything(); for (const k of c.info.tiles.have) solid.open(k, newYork.tile(k))
  const e = c.graph.edges.find((x) => x.src.name === 'Manhattan Bridge' && x.src.kind === 'path' && x.line.length > 1000)!; let under = 0
  for (const b of buildings) for (let i = 0; i < b.ring.length; i++) {
    const [p, q] = [b.ring[i], b.ring[(i + 1) % b.ring.length]], m: Vec = [(p[0] + q[0]) / 2 + 0.05, (p[1] + q[1]) / 2 + 0.05]; if (e.line.nearest(m).d > 1.5 || c.ground.on(e.id, m) < c.ground.height(...m) + b.h + 1) continue
    under++; assert.equal(solid.push(m, 0.32, c.ground.on(e.id, m)), null); assert.equal(solid.push(m, 0.32, c.ground.height(...m))?.what, 'wall')
  }
  assert.ok(under > 3, `${under} walls under the path`)
})
test('streets that meet at a junction meet at one height', { skip }, () => {
  const { graph, ground } = load()
  graph.nodes.forEach((p, n) => { const z = graph.at[n].filter((id) => graph.edges[id].src.kind !== 'freeway').map((id) => ground.on(id, p)); if (z.length > 1) assert.ok(Math.max(...z) - Math.min(...z) < 0.6, `${graph.at[n].map((id) => graph.edges[id].src.name)}: ${z}`) })
})
test('nobody is sent onto the roadway of a bridge', { skip }, () => {
  for (const e of load().graph.edges) if (/^(Brooklyn|Manhattan|Williamsburg) Bridge$/.test(e.src.name) && e.src.kind === 'street') assert.ok(!e.src.bikeOk, `${e.src.name}, way ${e.src.way}`)
})
test('the river is water, and no street or shop is in it', { skip }, () => {
  const { ground, graph } = load(); assert.ok(ground.height(...local(-73.9905, 40.7073)) < SEA)
  for (const e of graph.edges) if (e.src.kind === 'street' && !ground.decks.has(e.id)) { const q = e.line.place(e.line.length / 2).p; assert.ok(ground.height(...q) > SEA, `${e.src.name} at ${ground.height(...q)} m`) }
})
test('traffic lights are said to be the map\'s, stop signs the city\'s, and a corner without either to be unknown', { skip }, () => {
  const c = load(), { graph } = c, seen = { light: 0, stop: 0, unsure: 0 }
  for (const e of graph.edges) if (e.src.kind === 'street') for (const dir of [1, -1] as Dir[]) {
    const a = graph.approachOf(e.id, dir), said = a && evidence(c, e, dir).find((f) => f.what === 'Next junction')
    if (!said) continue
    if (a.control === 'signal') { seen.light++; assert.equal(said.source, 'OpenStreetMap'); assert.equal(said.how, 'mapped') }
    if (a.control === 'stop' && !a.unsure) { seen.stop++; assert.equal(said.source, 'NYC Open Data') }
    if (a.unsure) { seen.unsure++; assert.equal(a.control, 'none'); assert.equal(said.how, 'unknown'); const x = crossingStress(graph, e, dir); if (x && /records do/.test(x.reason)) assert.ok(x.atLeast) }
  }
  assert.ok(seen.light > 1500 && seen.stop > 350 && seen.unsure > 100, JSON.stringify(seen))
})
test('known streets are what they are', { skip }, () => {
  const { graph } = load(), on = (name: string) => graph.edges.filter((e) => e.src.name === name && e.src.kind === 'street'), length = (l: typeof graph.edges) => l.reduce((s, e) => s + e.line.length, 0)
  const share = (name: string, ok: (e: (typeof graph.edges)[number]) => boolean) => length(on(name).filter(ok)) / length(on(name))
  assert.ok(share('1st Avenue', (e) => e.src.oneway && e.bikeF?.type === 'separated') > 0.8, 'the protected lane on 1st Avenue')
  assert.ok(share('2nd Avenue', (e) => e.src.oneway && e.bikeF !== null) > 0.8, 'the lane on 2nd Avenue')
  assert.ok(share('Chrystie Street', (e) => e.bikeF?.type === 'separated' || e.bikeB?.type === 'separated') > 0.6, 'the two-way track on Chrystie Street')
  assert.ok(on('Avenue A').every((e) => !e.speed || e.speed.mph <= 25))
  // One Manhattan Square, 8 Spruce Street and their like.
  assert.ok(newYork.everything().buildings.filter((b) => b.h > 150).length >= 5)
})
test('a route file says where its facts come from', { skip }, () => {
  const c = load(), r = new Router(c).find(c.settings.ride.stops.map((p) => local(...p)), 'calm')!, x = toGpx(c, r, 'Over the East River')
  assert.match(x, /bikeways, speeds and stop signs from NYC Open Data/); assert.doesNotMatch(x, /DataSF|signals/)
})
test('the quick test for a place in a long ring agrees with the plain one, on the river\'s own shape', { skip }, () => {
  const ring = load().streets.areas.filter((a) => a.kind === 'water').sort((a, b) => b.ring.length - a.ring.length)[0].ring, xs = ring.map((p) => p[0]), ys = ring.map((p) => p[1]), chance = rng(7), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0
  assert.ok(ring.length > 500); let wet = 0
  for (const p of [...ring, ...Array.from({ length: 20_000 }, (): Vec => [x0 + (chance() * 1.1 - 0.05) * w, y0 + (chance() * 1.1 - 0.05) * h])]) { assert.equal(within(p, ring), inside(p, ring), String(p)); if (inside(p, ring)) wet++ }
  assert.ok(wet > 1000)
})
test('a bikeway is on the side of the street, and goes the ways, that the records and the map give', { skip }, () => {
  const { graph, data } = load(), way = (id: number) => graph.edges.filter((e) => e.src.way === id), bikes = (e: (typeof graph.edges)[number]) => e.section.strips.filter((s) => s.kind === 'bike')
  // Two-way on one kerb: Kent Avenue on the river side, Chrystie Street on the park side.
  for (const [id, left] of [[40837877, true], [1136699157, false]] as const) for (const e of way(id)) { assert.equal(bikes(e).length, 2); assert.ok(bikes(e).every((s) => left ? s.from > 0 : s.to < 0), e.src.name); assert.deepEqual(new Set(bikes(e).map((s) => s.dir)), new Set([1, -1])); assert.ok(graph.rideSide(e, 1) < graph.rideSide(e, -1), 'everyone keeps right') }
  // Pieces of 1st Avenue for which the map gives no side.
  for (const id of [654560924, 954955253, 954955255, 420872176, 954178925]) for (const e of way(id)) assert.ok(e.src.bikeLeft && bikes(e).every((s) => s.from > 0), `1st Avenue, way ${id}`)
  assert.ok(data.sideUnsure!.every((i) => graph.edges[i].bikeF), 'what is assumed is a side, not a bikeway')
  // Two-way tracks do not change kerbs between one piece of a street and the next.
  const kerb = (e: (typeof graph.edges)[number]) => { const s = bikes(e)[0], h = e.line.place(e.line.length / 2).heading, out = s.from > 0 ? 1 : -1; return [-Math.sin(h) * out, Math.cos(h) * out] }
  for (const name of ['Chrystie Street', 'Kent Avenue']) { const two = graph.edges.filter((e) => e.src.name === name && e.src.bikeBoth && bikes(e).length === 2 && e.line.length > 20); assert.ok(two.length > 5); for (const e of two) for (const o of two) if (e !== o && [o.a, o.b].some((n) => n === e.a || n === e.b)) { const [p, q] = [kerb(e), kerb(o)]; assert.ok(p[0] * q[0] + p[1] * q[1] > 0.5, `${name}, ways ${e.src.way} and ${o.src.way}`) } }
  assert.ok(way(78288188).some((e) => e.bikeF?.type === 'lane'), 'Flushing Avenue has a lane beside its path')
  const alley = way(507432922)[0]; assert.match(streetStress(graph, alley, 1).reason, /not known/)
})
test('no route goes against a one-way bikeway, and Delancey Street is open both ways', { skip }, () => {
  const c = load(), { graph } = c, r = new Router(c), park = graph.edges.find((e) => e.src.way === 39250165)!
  assert.ok(park.src.oneway && !graph.bikeMay(park, -1), 'Rivington Street through the park runs west only')
  const over = r.find([local(-73.9859, 40.7178), local(-73.9903, 40.7192)], 'calm')!; assert.ok(over.length < 500, `${over.length} m along Delancey Street`)
})
test('streets do not climb what stands over them', { skip }, () => {
  const { graph, ground } = load(), climb = (name: RegExp) => Math.max(...graph.edges.filter((e) => name.test(e.src.name) && e.src.kind === 'street' && !e.src.bridge).flatMap((e) => Array.from({ length: Math.max(0, Math.ceil((e.line.length - 20) / 4)) }, (_, i) => Math.abs(ground.on(e.id, e.line.place(i * 4 + 20).p) - ground.on(e.id, e.line.place(i * 4).p)) / 20)))
  assert.ok(climb(/^East Houston Street$/) < 0.08, 'over the highway'); assert.ok(climb(/^(Broadway|Borinquen Place)$/) < 0.1, 'beside the elevated railway')
})
test('no car lane is drawn over the bike paths on Delancey Street and Flushing Avenue', { skip: newYork.skip }, () => {
  const g = newYork.load().graph, over: Record<string, number> = { 'Delancey Street': 0, 'Flushing Avenue': 0 }; let paths = 0
  for (const e of g.edges) if (e.src.kind === 'path' && e.src.bikeOk) for (let s = 1; s < e.line.length; s += 2) {
    const q = e.line.place(s)
    for (const o of g.around(q.p, 6)) {
      if (!(o.src.name in over)) continue
      const h = o.line.nearest(q.p); if (h.s < Math.max(1, o.trimA) || h.s > o.line.length - Math.max(1, o.trimB) || Math.abs(Math.cos(h.heading - q.heading)) < 0.9) continue
      paths++; if (o.section.strips.some((x) => h.side > x.from && h.side < x.to && ['drive', 'turn', 'bus'].includes(x.kind))) { over[o.src.name] += 2; break }
    }
  }
  assert.ok(paths > 50, 'paths run beside both'); assert.ok(Object.values(over).every((m) => m <= 14), JSON.stringify(over))
})
