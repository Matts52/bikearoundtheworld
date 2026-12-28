// Downtown and the Embarcadero: cycle 3's acceptance criteria, against the built city.
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { Game } from '../src/app/game.ts'
import { Store } from '../src/app/save.ts'
import { projection, type Vec } from '../src/geo/coords.ts'
import { dist, inside } from '../src/geo/polyline.ts'
import { Router } from '../src/route/router.ts'
import { streetStress } from '../src/route/stress.ts'
import { Pilot } from '../src/sim/pilot.ts'
import { REST } from '../src/sim/bike.ts'
import { Traffic } from '../src/sim/traffic.ts'
import { onMap } from '../src/world/area.ts'
import { everything, load, skip, tile, newYork, saskatoon } from './load.ts'

const RAW = new URL('../data/raw/sf/buildings-downtown.json', import.meta.url)
const place = (lon: number, lat: number) => projection(load().info.origin).toLocal(lon, lat)
const open = async () => {
  Object.assign(globalThis, { window: { addEventListener() {} } })
  const box = { getItem: () => null, setItem() {} } as unknown as Storage, g = new Game(load(), new Store(box), 1, tile)
  Object.assign(g.settings, { cars: 'off', bikes: 'off', people: 'off' })
  g.view = { settle: async () => {}, raise() {}, raze() {}, setRoute() {}, setMarkers() {}, setLabels() {}, cut() {} } as unknown as Game['view']
  return g
}

test('T-1: one ride goes from Ocean Beach to the Ferry Building, and nothing off the map can be ridden', { skip }, () => {
  const c = load(), r = new Router(c)
  assert.equal(c.info.boxes.length, 2)
  for (const mode of ['calm', 'direct', 'shortest'] as const) {
    const way = r.find([place(-122.5095, 37.7695), place(-122.3937, 37.7955)], mode)
    assert.ok(way, mode); assert.ok(way.length > 10_500 && way.length < 17_000, `${mode}: ${way.length.toFixed(0)} m`)
    for (const p of way.pts) assert.ok(onMap(c.info, p), `${mode} leaves the map at ${p.map(Math.round)}`)
  }
  // The Marina and Bernal Heights lie inside the box around the map and off the map.
  for (const [lon, lat] of [[-122.4365, 37.8005], [-122.41, 37.742]] as const) assert.ok(!onMap(c.info, place(lon, lat)), `${lon}, ${lat}`)
  for (const e of c.graph.edges) if (e.src.bikeOk) assert.ok(e.src.pts.some((p) => onMap(c.info, p, -60)), `${e.src.name} lies off the map`)
})
test('T-2: the ten tallest buildings are as tall as their published heights', { skip: skip || (!existsSync(RAW) && 'no map download') }, () => {
  const { toLocal } = projection(load().info.origin), all = everything().buildings
  type Way = { type: string; id: number; tags?: Record<string, string>; geometry?: { lon: number; lat: number }[] }
  // The survey is of 2023. What the map calls a construction site is no test of the height.
  const known = (JSON.parse(readFileSync(RAW, 'utf8')).elements as Way[]).filter((o) => o.type === 'way' && o.geometry && !o.tags?.['bridge:support'] && o.tags?.building !== 'construction' && parseFloat(o.tags?.height ?? '') > 100)
    .map((o) => { const ring = o.geometry!.map((g) => toLocal(g.lon, g.lat)), xs = ring.map((p) => p[0]), ys = ring.map((p) => p[1]); return { o, said: parseFloat(o.tags!.height), mid: [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2] as Vec } }).sort((a, b) => b.said - a.said).slice(0, 10)
  assert.equal(known.length, 10)
  const off = known.map(({ o, said, mid }) => { const b = all.filter((x) => inside(mid, x.ring)).sort((p, q) => q.h - p.h)[0], roofs = b ? [b.h, ...(b.tiers ?? []).map((t) => t.h)].sort((p, q) => q - p).slice(0, 2) : [0]
    // The published height is of the roof for some and of the mast for others, so the nearer of the top two parts is compared.
    const tall = roofs.reduce((p, q) => (Math.abs(q - said) < Math.abs(p - said) ? q : p)); return { id: o.id, name: o.tags!.name ?? '', said, tall } }).filter((x) => Math.abs(x.tall - x.said) > Math.max(5, x.said * 0.05))
  // 488 Folsom Street: the survey puts its highest roof at 176 m above the street, the map says 188. The survey is our source for heights, so it stays.
  assert.deepEqual(off.filter((x) => x.id !== 693629257), []); assert.ok(off.every((x) => Math.abs(x.tall - x.said) < x.said * 0.08))
})
test('T-3: the bay is level, no ground lies under it, and no rider can get into it', { skip }, async () => {
  const c = load(), { ground } = c, g = await open()
  let wet = 0
  for (const a of c.streets.areas) if (a.kind === 'water') for (const p of a.ring) if (onMap(c.info, p)) { wet++; assert.ok(ground.height(...p) > -0.01, `below the sea at ${p.map(Math.round)}`) }
  assert.ok(wet > 100, `${wet} points of shore`)
  // Along the shore from Mission Bay to Aquatic Park, each heading out over the water.
  const spots: [string, number, number, number][] = [['Mission Bay', -122.3865, 37.7702, 0], ['the ballpark', -122.3878, 37.7793, 0], ['Pier 40', -122.3879, 37.7823, 0], ['Rincon Park', -122.3888, 37.7912, 0], ['Pier 14', -122.3917, 37.7936, 0.3], ['the Ferry Building', -122.3937, 37.7951, 0.5], ['Pier 7', -122.3968, 37.7989, 0.8], ['Pier 23', -122.4025, 37.8035, 0.8], ['Pier 39', -122.4085, 37.8086, 1.4], ['Aquatic Park', -122.4225, 37.8065, 1.57], ['the 3rd Street bridge', -122.3902, 37.7767, 0.6], ['the same bridge, the other way', -122.3902, 37.7767, 3.7]]
  for (const [name, lon, lat, heading] of spots) {
    const from = place(lon, lat); assert.ok(g.router.snap(from), name)
    await g.begin(from, 'Wander')
    let out = 0
    // Pushed at the water for half a minute: steered back to the same heading all the time.
    for (let i = 0; i < 1800; i++) { g.bike.heading = heading; g.bike.v = Math.max(g.bike.v, 5); g.step({ ...REST, pedal: 1 }); if (ground.sea(g.bike.p[0], g.bike.p[1], g.bike.z) !== false) out++; assert.ok(ground.height(g.bike.p[0], g.bike.p[1], g.bike.z) > 0.5, `${name}: in the bay`) }
    assert.ok(out < 60, `${name}: ${out} steps over water`)
  }
})
test('T-3: a rider who steers hard on the 3rd Street bridge stays on it, and can ride on', { skip }, async () => {
  const g = await open(), { ground, graph } = g.city, at = place(-122.3902, 37.7767)
  const lanes = [...graph.around(at, 25)].filter((e) => e.src.bridge && e.src.bikeOk && ground.decks.has(e.id)); assert.ok(lanes.length > 1, `${lanes.length} ways over the creek`)
  for (const e of lanes) for (const dir of [1, -1] as const) { if (!graph.bikeMay(e, dir)) continue; for (const steer of [-1, -0.6, 0.6, 1]) {
    const q = e.line.place(e.line.length / 2), name = `${e.src.name || e.src.kind} ${e.id}, ${dir}, steering ${steer}`
    await g.begin(q.p, 'Wander'); g.bike.heading = q.heading + (dir === 1 ? 0 : Math.PI); g.bike.z = ground.on(e.id, q.p); g.bike.v = 5
    for (let i = 0; i < 90; i++) { g.step({ ...REST, pedal: 1, steer }); assert.equal(ground.sea(g.bike.p[0], g.bike.p[1], g.bike.z), false, `${name}: in the creek`) }
    const was: Vec = [g.bike.p[0], g.bike.p[1]]; let far = 0
    for (let i = 0; i < 600; i++) { g.step({ ...REST, pedal: 1, steer: i < 200 ? -steer : 0 }); far = Math.max(far, dist(g.bike.p, was)) }
    assert.ok(far > 2, `${name}: stuck, moved ${far.toFixed(1)} m`)
  } }
})
test('T-4: on Market Street east of 10th there are buses and bikes, and no private cars', { skip }, () => {
  const { graph: g } = load(), market = g.edges.filter((e) => e.src.noCars && e.src.name === 'Market Street')
  assert.ok(market.reduce((s, e) => s + e.line.length, 0) > 2000)
  for (const e of market) for (const d of [1, -1] as const) { assert.ok(!g.privateMay(e, d)); if (g.bikeMay(e, d) && !['separated', 'path'].includes(g.bike(e, d)?.type ?? '')) assert.match(streetStress(g, e, d).reason, /closed to private cars/) }
  const at = place(-122.4032, 37.7879), b = { p: at, heading: 0.8, v: 0, z: load().ground.height(...at) }, t = new Traffic(g, 5, 90, 14, 0, load().ground)
  t.fill(b as never)
  let cars = 0, seen = 0
  for (let i = 0; i < 30 * 60; i++) { t.step(1 / 30, b as never); if (i % 30) continue; for (const v of t.vehicles) if (v.kind !== 'bike' && market.some((e) => dist(e.line.nearest(v.p).p, v.p) < 3 && Math.abs(Math.sin(e.line.nearest(v.p).heading - v.heading)) < 0.2)) { seen++; if (v.kind !== 'bus') cars++ } }
  assert.equal(cars, 0, `${cars} of ${seen} sightings`); assert.ok(seen > 0, 'some buses')
})
test('one-way streets count twice their lanes, as the method says, and the card says so', { skip }, () => {
  const { graph: g } = load(), plain = (n: number) => g.edges.filter((e) => e.src.kind === 'street' && e.src.oneway && !e.divided && !e.src.noCars && e.src.fwd === n && !e.src.busF && !e.src.busB && e.src.lanesKnown && !g.bike(e, 1) && e.speed?.mph === 25)
  for (const [n, level] of [[1, 2], [2, 3], [3, 4]] as const) { const l = plain(n); assert.ok(l.length > 10, `${l.length} with ${n}`); for (const e of l) assert.equal(streetStress(g, e, 1).level, level, `${e.src.name}, ${n} lanes`) }
  assert.match(streetStress(g, plain(3)[0], 1).reason, /3 lanes, all one way/)
  for (const e of g.edges) if (e.src.noCars) for (const d of [1, -1] as const) { const s = streetStress(g, e, d); if (/ride-hail/.test(s.reason)) assert.ok(e.src.hail, `${e.src.name}: the map lets no hired cars in`); if (['lane', 'buffered'].includes(g.bike(e, d)?.type ?? '') && e.src.parkL === null && e.src.parkR === null) assert.ok(!/no parking/.test(s.reason), e.src.name) }
  for (const e of g.edges) if (e.divided && !g.bike(e, 1) && e.src.fwd === 1 && e.whole === 2 && e.speed?.mph === 25 && !e.src.noCars && e.src.lanesKnown) assert.equal(streetStress(g, e, 1).level, 2, 'a divided street is counted across both sides already')
})
test('a bikeway for both directions lies at one kerb', { skip }, () => {
  const { graph: g } = load(), sides: Record<string, number> = {}
  for (const e of g.edges) if (e.src.bikeBoth) { const l = e.section.strips.filter((s) => s.kind === 'bike'); if (l.length < 2) continue
    assert.ok(l.some((s) => s.dir === 1) && l.some((s) => s.dir === -1), e.src.name)
    assert.ok(l.every((s) => (e.src.bikeBoth === 'left' ? s.from >= 0 : s.to <= 0)), `${e.src.name} ${e.id} has it on both sides`)
    const at = (d: 1 | -1) => { const s = l.find((x) => x.dir === d)!; return (s.from + s.to) / 2 }; assert.ok(at(1) < at(-1), `${e.src.name}: people keep right`)
    sides[e.src.name] = (sides[e.src.name] ?? 0) + e.line.length }
  for (const name of ['Folsom Street', 'Battery Street', 'The Embarcadero']) assert.ok(sides[name] > 700, `${name}: ${sides[name]} m`)
})
test('no street or path that a bike may use lies in the sea, in any city', { skip }, () => {
  for (const c of [load(), ...[saskatoon, newYork].filter((o) => o.built).map((o) => o.load())]) for (const e of c.graph.edges) if (c.graph.bikeMay(e, 1) || c.graph.bikeMay(e, -1)) for (let s = 0; s < e.line.length; s += 4) { const p = e.line.place(s).p; if (onMap(c.info, p)) assert.equal(c.ground.sea(p[0], p[1], c.ground.on(e.id, p)), false, `${c.info.name}: ${e.src.name || e.src.kind} ${e.id}`) }
})
test('landmarks with a tower on a wide roof have it', { skip }, () => {
  for (const [name, lon, lat, least, most] of [['the Ferry Building', -122.3937, 37.7955, 65, 90], ['City Hall', -122.4192, 37.7793, 80, 100], ['the Transamerica Pyramid', -122.4028, 37.7952, 220, 275], ['the Westin St. Francis', -122.40898, 37.78776, 110, 125]] as const) {
    const p = place(lon, lat), b = everything().buildings.find((x) => inside(p, x.ring)); assert.ok(b, name)
    const top = Math.max(b.h, ...(b.tiers ?? []).map((t) => t.h)); assert.ok(top > least && top < most, `${name}: ${top} m`)
  }
})
test('T-5: tunnels are off the surface, and the build names them', { skip }, () => {
  const c = load(), left = JSON.stringify(c.info.report)
  for (const name of ['Broadway', 'Stockton']) assert.match(left, new RegExp(`${name}[^"]*`), name)
  // Over the hill between the mouths of the Broadway tunnel, nothing wide called Broadway runs through the blocks.
  for (const e of c.graph.edges) if (e.src.name === 'Broadway' && e.src.cls === 'primary') { const q = e.line.nearest(place(-122.4153, 37.7971)); assert.ok(q.d > 100, `way ${e.src.way} is ${q.d.toFixed(0)} m away`) }
})
test('T-6: bridges meet their streets without a step, and no bike gets on to a freeway', { skip }, () => {
  const c = load(), { graph: g, ground } = c, bad: string[] = []
  for (const e of g.edges) if (e.src.bridge && e.src.bikeOk && ground.decks.has(e.id)) for (const n of [e.a, e.b]) for (const id of g.at[n]) { const o = g.edges[id]; if (id === e.id || o.src.kind === 'freeway') continue; const step = Math.abs(ground.on(e.id, g.nodes[n]) - ground.on(id, g.nodes[n])); if (step > 0.4) bad.push(`${e.src.name || e.src.kind} to ${o.src.name || o.src.kind}: ${step.toFixed(2)} m`) }
  assert.deepEqual(bad, [])
  assert.ok(ground.decks.size > 100, `${ground.decks.size} decks`)
  for (const e of g.edges) if (e.src.kind === 'freeway') assert.ok(!g.bikeMay(e, 1) && !g.bikeMay(e, -1), e.src.name)
})
test('T-6: a rider who pedals at a ramp is stopped at its foot', { skip }, async () => {
  const g = await open(), { graph, ground } = g.city, bad: string[] = []; let tried = 0
  for (const e of graph.edges) for (const [n, dir] of [[e.a, 1], [e.b, -1]] as const) {
    if (e.src.kind !== 'freeway' || e.line.length < 40 || !graph.at[n].some((id) => graph.edges[id].src.bikeOk)) continue
    const foot = e.line.place(dir === 1 ? 0 : e.line.length)
    await g.begin(foot.p, 'ramp', false, foot.heading + (dir === 1 ? 0 : Math.PI)); Object.assign(g.bike, { p: [...foot.p], z: ground.on(e.id, foot.p) }); tried++
    // Steers along the ramp for 30 seconds, as someone who wants to get up it would.
    let far = 0
    for (let i = 0; i < 60 * 30; i++) { const h = e.line.nearest(g.bike.p), s = dir === 1 ? h.s : e.line.length - h.s, on = e.line.place(dir === 1 ? h.s + 6 : h.s - 6).p; if (h.d < e.section.left && ground.level(e.id, g.bike.p, g.bike.z)) far = Math.max(far, s); g.bike.heading = Math.atan2(on[1] - g.bike.p[1], on[0] - g.bike.p[0]); g.step({ ...REST, pedal: 1 }) }
    if (far > 35) bad.push(`${e.src.name || 'ramp'} ${e.id}: ${far.toFixed(0)} of ${e.line.length.toFixed(0)} m`)
  }
  assert.ok(tried > 20, `${tried} ramps`); assert.deepEqual(bad, [])
})
test('T-8: the Embarcadero ride is planned, stays by the bay, and the pilot can ride it to its end', { skip }, async () => {
  const g = await open(), ride = g.city.settings.more!.embarcadero, r = g.suggest(ride)!
  assert.ok(r); assert.equal(g.suggest(ride), r); assert.ok(r.length > 4000 && r.length < 6000, `${r.length.toFixed(0)} m`); assert.ok(r.climb < 25, `${r.climb.toFixed(0)} m of climb`)
  assert.ok(r.byLevel[1] > r.length * 0.9 && r.byLevel[3] + r.byLevel[4] === 0, `metres by level: ${JSON.stringify(r.byLevel)}`)
  assert.ok(r.watch.some((w) => /shared with people on foot/.test(w.text)))
  const last = r.runs.at(-1)!.edge; assert.equal(g.city.graph.edges[last].src.kind, 'path', 'it ends on the promenade, not across the road'); assert.equal(new Set(r.runs.map((x) => x.edge)).size, r.runs.length, 'and never doubles back')
  g.settings.people = 'normal'; await g.begin(r, ride.name); const pilot = new Pilot(g.city.graph, r.pts)
  // With as many people about as the game starts with, there is a line to ride on the promenade.
  let crawl = 0, touched = 0
  for (let i = 0; i < 60 * 60 * 25 && g.state === 'riding'; i++) {
    if (g.hud.waiting) { touched++; g.step({ ...REST, pedal: 1 }); continue }
    g.step(pilot.input(g.bike, g.traffic, 1 / 60)); if (g.bike.v < 1.5 && g.traffic.people.list.some((w) => !w.way.cross && !w.go && dist(w.p, g.bike.p) < 4)) crawl += 1 / 60
  }
  assert.ok(crawl < 60, `${crawl.toFixed(0)} s at walking pace behind people`); assert.ok(touched < 7, `touched ${touched} times`) // the game goes back five seconds, so one person can count more than once
  assert.equal(g.state, 'arrived', `stopped after ${Math.round(g.ride!.metres)} of ${Math.round(r.length)} m`); assert.equal(g.ride!.done, true)
})
test('a kerbside bikeway is drawn once: no bike path lies in a car lane beside it', { skip }, () => {
  const g = load().graph, bad: string[] = []; let all = 0
  for (const e of g.edges) if (e.src.kind === 'path' && e.src.cls === 'cycleway' && e.src.bikeOk) {
    let m = 0
    for (let s = 1; s < e.line.length; s += 2) {
      const q = e.line.place(s)
      if ([...g.around(q.p, 0)].some((o) => {
        if (o.src.kind !== 'street' || o.src.bridge !== e.src.bridge || !o.section.strips.some((x) => x.kind === 'bike')) return false
        const h = o.line.nearest(q.p), on = o.section.strips.find((x) => h.side > x.from && h.side < x.to)
        return h.s > Math.max(1, o.trimA) && h.s < o.line.length - Math.max(1, o.trimB) && Math.abs(Math.cos(h.heading - q.heading)) > 0.9 && on !== undefined && ['drive', 'turn', 'park', 'bus'].includes(on.kind)
      })) m += 2
    }
    all += m; if (m > 14) bad.push(`way ${e.src.way}: ${m} m`)
  }
  assert.deepEqual(bad, []); assert.ok(all < 80, `${all} m in all`)
  const beale = g.edges.filter((e) => e.src.name === 'Beale Street' && e.src.bikeLeft); assert.ok(beale.length > 3, 'on Beale it is along the left kerb')
  // A path against the cars is another bikeway: it must not pull the one that goes with them across the street.
  for (const [name, lon, lat, left] of [['Beale Street', -122.39407, 37.78971, true], ['Polk Street', -122.41811, 37.77775, false], ['Polk Street', -122.41751, 37.77655, false], ['8th Street', -122.41474, 37.7787, false]] as const) { const p = place(lon, lat), e = [...g.around(p, 20)].filter((e) => e.src.name === name).sort((a, b) => a.line.nearest(p).d - b.line.nearest(p).d)[0]; assert.equal(!!e.src.bikeLeft, left, `${name} at ${lat}`) }
})
test('where the map has a stop sign and the city has none, the game says it does not know', { skip }, () => {
  const g = load().graph, p = place(-122.4131, 37.8003), j = g.junctions.filter((j) => { const names = j.approaches.map((a) => g.edges[a.edge].src.name); return names.includes('Union Street') && names.includes('Taylor Street') }).sort((a, b) => dist(a.p, p) - dist(b.p, p))[0]
  assert.ok(j.approaches.some((a) => a.unsure), 'Union and Taylor'); const page = g.junctions.filter((j) => ['Page Street', 'Lyon Street'].every((n) => j.approaches.some((a) => g.edges[a.edge].src.name === n)))[0]; assert.ok(page.approaches.every((a) => a.unsure || a.control === 'stop' || !g.carMay(g.edges[a.edge], a.dir)), 'an all-way stop on the map is about every street at Page and Lyon'); assert.ok(j.approaches.every((a) => a.control !== 'stop' || !a.unsure))
  const unsure = g.junctions.flatMap((j) => j.approaches).filter((a) => a.unsure).length; assert.ok(unsure > 200 && unsure < 450, `${unsure} street ends not known`)
})
