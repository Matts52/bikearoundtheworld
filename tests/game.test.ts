// The ride and the save, without a screen.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Game } from '../src/app/game.ts'
import { Store } from '../src/app/save.ts'
import { projection, type Vec } from '../src/geo/coords.ts'
import { dist, Line } from '../src/geo/polyline.ts'
import { REST } from '../src/sim/bike.ts'
import { light } from '../src/sim/signals.ts'
import { load, skip, tile } from './load.ts'

const box = (was: Record<string, string> = {}) => ({ was, getItem: (k: string) => was[k] ?? null, setItem: (k: string, v: string) => { was[k] = v } }) as unknown as Storage & { was: Record<string, string> }
const place = (lon: number, lat: number) => projection(load().info.origin).toLocal(lon, lat)
const START = place(-122.42723, 37.76935), HAIGHT = place(-122.4344, 37.772), END = place(-122.4425, 37.773)
const open = async (store = new Store(box()), seed = 1) => {
  Object.assign(globalThis, { window: { addEventListener() {} } })
  const g = new Game(load(), store, seed, tile); Object.assign(g.settings, { cars: 'off', bikes: 'off', people: 'off' })
  g.view = { settle: async () => {}, raise() {}, raze() {}, setRoute() {}, setMarkers() {}, setLabels() {}, cut() {} } as unknown as Game['view']
  return g
}
/** Carries the rider along a line at a steady speed, as the game would see it. */
const carry = (g: Game, pts: Vec[], v: number, from = 0, to = Infinity) => {
  const line = new Line(pts)
  for (let s = from; s < Math.min(to, line.length) && g.state === 'riding'; s += v / 60) { const q = line.place(s); g.bike.p = [q.p[0], q.p[1]]; g.bike.heading = q.heading; g.bike.v = v; g.step({ ...REST, pedal: 1 }) }
}

test('a ride that comes back to where it began is not over before it starts', { skip }, async () => {
  const g = await open(), loop = g.plan([START, HAIGHT, START], 'calm')!
  await g.begin(loop, 'Loop'); carry(g, loop.pts, 6, 2, loop.length * 0.6)
  assert.equal(g.state, 'riding'); assert.ok(g.hud.left!.metres < loop.length * 0.5 && g.hud.left!.metres > 50)
  carry(g, loop.pts, 6, loop.length * 0.6); assert.equal(g.state, 'arrived'); assert.equal(g.ride!.done, true)
  g.finish(false); assert.equal(g.store.data.rides.at(-1)!.done, true, 'leaving the arrival screen keeps the ride finished')
})
test('going back five seconds takes back everything those seconds counted', { skip }, async () => {
  const g = await open(), r = g.plan([START, HAIGHT, END], 'calm')!
  await g.begin(r, 'x'); carry(g, r.pts, 6, 2, 200)
  const before = structuredClone(g.ride!), at = [...g.bike.p] as Vec
  g.rewind(5)
  const d = before.metres - g.ride!.metres
  assert.ok(d > 24 && d < 36, `${d} m`); assert.ok(dist(at, g.bike.p) > 15)
  const sum = (x: typeof before) => x.byLevel.reduce((a, b) => a + b, 0); assert.ok(Math.abs(sum(before) - sum(g.ride!) - d) < 3)
  assert.ok(g.ride!.climb <= before.climb && g.ride!.seconds < before.seconds)
  const waiting = g.ride!.metres; for (let i = 0; i < 60; i++) g.step(REST); assert.equal(g.ride!.metres, waiting, 'nothing moves until the rider does')
})
test('rolling a stop sign or a red light is taught, and stopping is not told off', { skip }, async () => {
  const c = load(), g = await open()
  const taught = async (control: 'stop' | 'signal', v: number, pause: boolean) => {
    for (const j of c.graph.junctions) for (const a of j.approaches) {
      const e = c.graph.edges[a.edge], L = e.line.length - e.trimA - e.trimB
      if (Math.abs(j.p[0]) > 700 || Math.abs(j.p[1]) > 700 || a.control !== control || j.approaches.length < 3 || L < 60 || e.src.kind !== 'street' || !c.graph.bikeMay(e, a.dir)) continue
      const pts = e.line.offset(c.graph.rideSide(e, a.dir), e.trimA + 5, e.line.length - e.trimB - 0.2, 5); if (a.dir === -1) pts.reverse()
      await g.begin(pts[0], 'x'); g.bike.p = [...pts[0]]
      const line = new Line(pts), stop = line.length - (j.marked ? 6 : 3)
      carry(g, pts, v, 20, stop)
      if (control === 'signal') { let t = g.traffic.time; while (light(j, a.group, t).light !== 'red' || light(j, a.group, t).left < 8) t += 0.5; g.traffic.time = t }
      if (pause) for (let i = 0; i < 60; i++) { g.bike.v = 0; g.step({ ...REST, brake: 1, steer: 0 }) }
      carry(g, pts, pause ? 2.5 : v, stop)
      return g.ride!.notes.join()
    }
    return ''
  }
  assert.match(await taught('stop', 3, false), /stop sign/); assert.doesNotMatch(await taught('stop', 3, true), /stop sign/); assert.match(await taught('signal', 1.5, false), /red/)
})
test('streets you know are the same after you come back', { skip }, async () => {
  const store = new Store(box()), g = await open(store), r = g.plan([START, HAIGHT, END], 'calm')!
  await g.begin(r, 'x'); carry(g, r.pts, 7, 2); assert.equal(g.state, 'arrived')
  const now = g.explored(), again = (await open(store)).explored()
  assert.deepEqual(again, now); assert.ok(now.done * 1000 > r.length * 0.7 && now.done * 1000 < r.length * 1.3, `${now.done} km known after ${r.length} m`)
})
test('a new line after a wrong turn still goes by the places not yet reached', { skip }, async () => {
  const g = await open(), r = g.plan([START, HAIGHT, END], 'calm')!
  await g.begin(r, 'x'); carry(g, r.pts, 6, 2, 330)
  const off = g.router.find([place(-122.4313, 37.7694), place(-122.4313, 37.7745)], 'shortest')!
  carry(g, off.pts, 5, 0, off.length)
  assert.notEqual(g.route, r, 'a new line was drawn'); assert.equal(g.planned, r)
  assert.ok(new Line(g.route!.pts).nearest(r.stops[1]).d < 5); assert.ok(dist(g.route!.pts.at(-1)!, r.pts.at(-1)!) < 3)
})
test('a route can be changed while riding it, without starting again', { skip }, async () => {
  const g = await open(), r = g.plan([START, HAIGHT, END], 'calm')!
  await g.begin(r, 'x'); carry(g, r.pts, 6, 2, 300)
  const ridden = g.ride!.metres, by = place(-122.4313, 37.7738), wish = g.plan([START, by, END], 'calm')!
  assert.ok(g.change(wish)); assert.equal(g.ride!.metres, ridden); assert.equal(g.state, 'riding')
  assert.ok(new Line(g.route!.pts).nearest(wish.stops[1]).d < 5); assert.ok(dist(g.route!.pts[0], g.bike.p) < 12); assert.equal(g.planned, wish)
})
test('going back after changing the route does not end the ride or skip ahead', { skip }, async () => {
  const g = await open(), r = g.plan([START, HAIGHT, END], 'calm')!
  await g.begin(r, 'x'); carry(g, r.pts, 6, 2, 1000)
  const near = g.router.find([g.bike.p, new Line(r.pts).place(1300).p], 'calm')!
  assert.ok(near.length < 900); assert.equal(g.change(near), true)
  carry(g, near.pts, 6, 0, 12); g.rewind(5); for (let i = 0; i < 60; i++) g.step(REST)
  assert.equal(g.state, 'riding'); assert.ok(g.hud.left!.metres > near.length - 60, `${g.hud.left!.metres} of ${near.length} m left`)
})
test('a ride to a place chosen by name says its name, and finds are kept by record, not by name', { skip }, async () => {
  const c = load(), store = new Store(box({ 'bike-game': JSON.stringify({ version: 1, found: ['Duboce Park'] }) })), g = await open(store), cafe = c.streets.places.find((p) => p.name === 'The Grind Cafe')!
  assert.equal(g.explored().places, 1, 'a find from before still counts')
  const r = g.plan([START, cafe.door!], 'calm')!
  await g.begin(r, 'to the cafe', false, undefined, cafe); carry(g, r.pts, 6, 2, r.length - 20)
  assert.equal(g.hud.next?.text, 'Arrive at The Grind Cafe'); carry(g, r.pts, 6, r.length - 20); assert.equal(g.state, 'arrived')
  const park = c.streets.places.find((p) => p.name === 'Buena Vista Park')!; await g.begin(park.door!, 'x'); for (let i = 0; i < 12; i++) g.step({ ...REST, pedal: 1 })
  assert.equal(g.goal, null); assert.ok(g.wasFound(park), 'a big park is found at its edge'); assert.ok(store.data.found.includes(park.id))
})
test('a slow climb in traffic: no crash comes twice in a row, and the rider is not blamed for being hit from behind', { skip }, async () => {
  let hits = 0
  for (const seed of [2, 5, 8, 13]) {
    const g = await open(new Store(box()), seed); Object.assign(g.settings, { cars: 'normal', bikes: 'normal' })
    await g.begin(place(-122.4362, 37.76905), 'climb', false, Math.PI)
    const seen = new Set<number>(); let last = -99
    for (let i = 0; i < 60 * 75; i++) {
      const b = g.bike, near = g.traffic.vehicles.some((v) => { const dx = v.p[0] - b.p[0], dy = v.p[1] - b.p[1], fore = dx * Math.cos(b.heading) + dy * Math.sin(b.heading); return fore > 0 && fore - v.len / 2 < 3 && v.v < b.v + 0.3 && Math.abs(-dx * Math.sin(b.heading) + dy * Math.cos(b.heading)) < 1.5 })
      g.step(near ? { ...REST, brake: 0.5 } : { ...REST, pedal: 1 })
      for (const n of g.notes) if (/touched/.test(n.text) && !seen.has(n.id)) { seen.add(n.id); hits++; assert.doesNotMatch(n.text, /Leave more room|look behind|Do not pass/, n.text); assert.ok(i - last > 60 * 12, `seed ${seed}: hit again after ${((i - last) / 60).toFixed(0)} s`); last = i }
    }
    assert.ok(g.ride!.metres > 60)
  }
  assert.ok(hits <= 1, `${hits} crashes on four climbs`)
})
test('saving: two tabs keep each other\'s rides, and trouble is said out loud', () => {
  const shared = box(), a = new Store(shared), b = new Store(shared), pin = (n: string) => ({ at: [0, 0] as [number, number], kind: 'liked' as const, street: n, made: n })
  const route = (id: string) => ({ id, name: id, mode: 'calm' as const, stops: [], made: id })
  a.data.pins.push(pin('1')); a.data.routes.push(route('r1')); a.write(); b.data.pins.push(pin('2')); b.data.found.push('Park'); b.write(); a.data.pins.push(pin('3')); a.write()
  const now = new Store(shared).data
  assert.deepEqual(now.pins.map((p) => p.street).sort(), ['1', '2', '3']); assert.deepEqual(now.found, ['Park']); assert.equal(now.routes.length, 1)
  const old = new Store(box({ 'bike-game': JSON.stringify({ version: 1, settings: { units: 'km/h' }, routes: [route('old'), { ...route('new'), mode: 'direct' }, { ...route('odd'), mode: 'teleport' }] }) })); assert.deepEqual([old.data.settings.way, ...old.data.routes.map((r) => r.mode)], ['calm', 'calm', 'direct', 'calm'], 'old saves open, and an unknown kind of route becomes lower stress')
  a.forget('r1'); assert.equal(new Store(shared).data.routes.length, 0)
  a.write(); b.write(); assert.equal(new Store(shared).data.routes.length, 0, 'the other tab does not bring a deleted route back')
  b.data.settings.units = 'km/h'; b.write(); a.write(); assert.equal(new Store(shared).data.settings.units, 'km/h', 'a setting changed in one tab stays changed')
  const bad = box({ 'bike-game': JSON.stringify({ version: 1, rides: [{ id: 'x' }] }) }), e = new Store(bad); assert.equal(e.data.rides.length, 0); bad.setItem('bike-game', JSON.stringify({ version: 1, rides: [{ id: 'y' }] })); e.write(); assert.equal(e.problem, '')
  assert.match(new Store(null).problem, /not letting/)
  const full = new Store({ getItem: () => null, setItem() { throw new Error('full') } } as unknown as Storage); full.write(); assert.match(full.problem, /will not save/)
  const broken = box({ 'bike-game': '{oops' }), c = new Store(broken); assert.match(c.notice, /could not be read/); c.write(); assert.equal(c.problem, '')
  const odd = new Store(box({ 'bike-game': JSON.stringify({ version: 1, settings: { fov: 'x', effort: 'huge', cars: 7, keys: { pedal: 3 } }, pins: null }) })).data; assert.deepEqual([odd.settings.fov, odd.settings.effort, odd.settings.cars, odd.pins], [62, 'steady', 'normal', []]); assert.equal(odd.settings.keys.pedal, undefined); assert.equal(broken.was['bike-game-unreadable'], '{oops')
})
