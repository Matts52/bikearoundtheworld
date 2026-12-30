// Saskatoon: over the river by the city's own ride, on the riverbank trail and the Broadway Bridge.
import { RIM } from '../src/world/ground.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type * as THREE from 'three/webgpu'
import { projection, type Vec } from '../src/geo/coords.ts'
import { inside } from '../src/geo/polyline.ts'
import { Movers } from '../src/render/movers.ts'
import { Rider } from '../src/render/rider.ts'
import { wayThrough } from '../src/sim/way.ts'
import { newBike, stepBike } from '../src/sim/bike.ts'
import { Pilot } from '../src/sim/pilot.ts'
import { SIZE, Traffic, type Vehicle } from '../src/sim/traffic.ts'
import { crossing } from './crossing.ts'
import { saskatoon } from './load.ts'

const { load, skip } = saskatoon
test('CITY-3: a route over the river can be planned and ridden end to end', { skip }, () => crossing(saskatoon, load().settings.ride.stops, false, 473.6))
test('someone on a path below a bridge stays below, and someone on it stays on it', { skip }, () => {
  const { ground, graph } = load(), open = [...ground.decks.values()].filter((d) => !d.closed)
  let seen = 0
  for (const e of graph.edges) {
    if (ground.decks.has(e.id) || !e.src.bikeOk || e.src.kind !== 'path') continue
    for (let s = 2; s < e.line.length; s += 4) {
      const p = e.line.place(s).p, land = ground.height(...p), top = ground.height(...p, Infinity)
      if (top - land < 4) continue
      if (!open.some((d) => { const h = d.line.nearest(p); return h.d < Math.max(d.left, d.right) + RIM && Math.abs(ground.on(d.edge, p) - top) < 0.01 })) { assert.ok(ground.height(...p, top) < top, 'nobody rides on a freeway'); continue }
      seen++
      assert.equal(ground.height(...p, land), land); assert.equal(ground.height(...p, top), top)
    }
  }
  assert.ok(seen > 10, `${seen} places under bridges`)
})
test('cars, cyclists and the rider are drawn on the bridge they are on, not at the river below', { skip }, () => {
  const city = load(), { ground } = city, deck = [...ground.decks.values()].filter((d) => !d.closed).sort((a, b) => b.line.length - a.line.length)[0], { p, heading } = deck.line.place(deck.line.length / 2), z = ground.on(deck.edge, p)
  assert.ok(z - ground.height(...p) > 4, 'high over the water')
  /** How high each part is drawn. Parts shrunk to nothing are hidden. */
  const heights = (group: THREE.Group) => {
    const out: number[] = []
    group.traverse((o) => { const { isInstancedMesh, visible, count, instanceMatrix } = o as THREE.InstancedMesh; if (isInstancedMesh && visible) for (let k = 0; k < count * 16; k += 16) if (Math.hypot(...[0, 1, 2].map((i) => instanceMatrix.array[k + i])) > 0) out.push(instanceMatrix.array[k + 13])
      const g = (o as THREE.Mesh).geometry as THREE.InstancedBufferGeometry | undefined, up = g?.attributes?.row1; if (visible && up) for (let i = 0; i < g!.instanceCount; i++) out.push(up.getW(i)) }) // vehicles bring their own places
    return out
  }
  const on = (group: THREE.Group, what: string) => { const all = heights(group); assert.ok(all.length > 0, what); for (const h of all) assert.ok(h > z - 0.5 && h < z + 3, `${what} drawn ${(h - z).toFixed(1)} m from the deck`) }
  for (const kind of ['car', 'bus', 'bike'] as const) for (const eye of [p, [p[0] + 200, p[1]]] as [number, number][]) {
    const movers = new Movers(city, 4), v = { id: 1, kind, tint: 0.3, len: SIZE[kind][0], width: SIZE[kind][1], p, was: p, z, heading, wasHeading: heading, v: 6, braking: true, blink: 0 } as unknown as Vehicle
    movers.update({ time: 0, vehicles: [v] } as unknown as Traffic, 0, eye, 1 / 60); on(movers.group, kind)
  }
  const rider = new Rider(); rider.update(newBike(p, heading, z), ground.height(p[0], p[1], z), 1 / 60, false, false, true); on(rider.group, 'the rider')
})
test('someone on foot below a bridge is no concern of a rider on it', { skip }, () => {
  const { ground, graph } = load(), t = new Traffic(graph, 5, 0, 0, 60, ground), deck = [...ground.decks.values()].filter((d) => !d.closed).sort((a, b) => b.line.length - a.line.length)[0], mid = deck.line.length / 2, { p, heading } = deck.line.place(mid), top = ground.on(deck.edge, p), land = ground.height(...p)
  const start = deck.line.place(mid - 6).p, rider = newBike(start, heading, top), town = load().streets.places.find((x) => x.name === 'Five Corners')!.p
  t.fill({ p: town, heading: 0, v: 0 }); const who = t.people.list[0]; assert.ok(who && who.z !== undefined, 'people know how high they are'); t.people.list.splice(1)
  Object.assign(who, { p, was: p, z: land }); assert.equal(t.people.ahead(rider, 20), null)
  who.z = top; assert.notEqual(t.people.ahead(rider, 20), null, 'on the bridge they count')
})
test('the pilot stays on the trail where the suggested ride passes under the bridge it crosses later', { skip }, () => {
  const c = load(), at = projection(c.info.origin), r = wayThrough(c, c.settings.ride.stops.map((p) => at.toLocal(...p)))!, pilot = new Pilot(c.graph, r.pts), q = pilot.line.place(2), b = newBike(q.p, q.heading, r.z0), t = new Traffic(c.graph, 1, 0, 0, 0, c.ground)
  let was = pilot.s, worst = 0
  // The clock runs, or a light that is red at the start stays red and the ride never ends.
  while (pilot.s < 700) { t.time += 1 / 60; assert.ok(t.time < 600, `still at ${Math.round(pilot.s)} m after ten minutes`); stepBike(b, pilot.input(b, t, 1 / 60), 1 / 60, c.ground, null, true); assert.ok(pilot.s - was < 5, `jumped from ${Math.round(was)} to ${Math.round(pilot.s)} m`); was = pilot.s; worst = Math.max(worst, pilot.line.nearest(b.p).d) }
  assert.ok(worst < 1.2, `${worst.toFixed(1)} m off the route`)
})
test('what the map has in the parks stands on dry land, clear of every way, with no other city\'s trees', { skip }, () => {
  const { streets, graph, ground } = load(), { things, barriers, parkTrees } = saskatoon.everything(), water = streets.areas.filter((a) => a.kind === 'water'), wet = (p: Vec) => ground.isSea(...p) || water.some((a) => inside(p, a.ring))
  assert.ok(things.filter((t) => t.kind === 'bench').length > 100); assert.equal(parkTrees.length, 0)
  for (const t of things) { assert.ok(!wet(t.p), `${t.kind} in the river`); for (const e of graph.around(t.p, 12)) if (e.src.kind !== 'freeway' && !ground.decks.has(e.id)) assert.ok(e.line.nearest(t.p).d > e.section.left, `${t.kind} on ${e.src.name}`) }
  for (const b of barriers) assert.ok(!b.pts.some(wet), `${b.kind} in the river`)
})
