// BUG-43: what stands on the sidewalk stops the bike where it is drawn, bars no way the game rides, and holds nobody.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Game } from '../src/app/game.ts'
import { Store } from '../src/app/save.ts'
import { projection, type Vec } from '../src/geo/coords.ts'
import { rng } from '../src/geo/random.ts'
import { newBike, REST } from '../src/sim/bike.ts'
import { type Body, mayReach, thingsIn } from '../src/world/furniture.ts'
import { masonryOf } from '../src/world/masonry.ts'
import { outOfBox, Solid } from '../src/world/solid.ts'
import { pack, sample } from './load.ts'

const all = <T>(work: Generator<void, T>): T => { for (;;) { const s = work.next(); if (s.done) return s.value } }
/** How deep a point is in a thing, metres; none is 0. */
const deep = (p: Vec, r: number, b: Body) => { if (!b.v) return Math.max(0, b.u + r - Math.hypot(p[0] - b.x, p[1] - b.y)); const o = outOfBox(p, r, [b.x, b.y], b.h, b.u * 2, b.v * 2); return o ? Math.hypot(o.p[0] - p[0], o.p[1] - p[1]) : 0 }
const CITIES = ['sf-wiggle', 'saskatoon', 'new-york', 'baku']

for (const id of CITIES) test(`things on the sidewalk stop a bike in ${id}, whichever tile comes first, and never on a lane or path`, { skip: pack(id).skip }, () => {
  const { load, tile } = pack(id), c = load(), size = c.info.tiles.size, have = c.info.tiles.have.filter((_, i) => i % sample(24, 1) === 0), tiles = have.map((k) => [k, tile(k)] as const)
  const make = (list: typeof tiles, city: typeof c | null = c) => { const s = new Solid(c.graph, size, undefined, c.ground, c.streets.areas, masonryOf(c), city); for (const [k, t] of list) s.open(k, t); return s }
  const s = make(tiles), other = make([...tiles].reverse()), bare = make(tiles, null); let n = 0
  for (const [k, t] of tiles) for (const b of all(thingsIn(c, k, t)).bodies) {
    n++; assert.ok(mayReach(c, k, [b.x, b.y]), `${k} does not know that it reaches ${b.x}, ${b.y}`)
    const h = b.h + (b.u < b.v || !b.v ? 0 : Math.PI / 2), edge = Math.min(b.u, b.v || b.u), p: Vec = [b.x + Math.cos(h) * (edge + 0.1), b.y + Math.sin(h) * (edge + 0.1)]
    const hit = s.push(p, 0.3, b.z); assert.ok(hit, `nothing at ${p}`); assert.deepEqual(hit, other.push(p, 0.3, b.z)); assert.equal(s.push(p, 0.3, b.z + 6)?.what === 'street thing', false, 'not for someone on a bridge above')
  }
  assert.ok(n > 100, `${n}`)
  for (const e of c.graph.edges) if (e.src.bikeOk) for (const o of e.section.strips) if (['drive', 'bike', 'path', 'bus'].includes(o.kind)) for (let d = e.trimA; d < e.line.length - e.trimB; d += sample(3, 1)) { const p = e.line.place(d, (o.from + o.to) / 2).p, z = c.ground.on(e.id, p); if (s.push(p, 0.3, z)?.what === 'street thing') assert.ok(bare.push(p, 0.3, z), `${e.src.name || e.src.kind} is barred at ${p}`) }
})

test('nobody gets stuck among stoops, sheds, tables and bins, and nobody ends up inside one', { skip: pack('new-york').skip }, async () => {
  const { load, tile } = pack('new-york'), c = load(), tiles = new Map<string, ReturnType<typeof tile>>(), get = (k: string) => { let t = tiles.get(k); if (!t) tiles.set(k, (t = tile(k))); return t }
  Object.assign(globalThis, { window: { addEventListener() {} } })
  const g = new Game(c, new Store({ getItem: () => null, setItem() {} } as unknown as Storage), 1, get); Object.assign(g.settings, { cars: 'off', bikes: 'off', people: 'off' })
  g.view = { settle: async () => {}, raise() {}, raze() {}, rise() {}, setLabels() {}, cut() {}, draw() {} } as unknown as Game['view']
  // Second Avenue and St Marks Place, and Orchard Street: stoops, tables, bags and sheds.
  let held = 0, tries = 0, bumps = 0; const chance = rng(43)
  for (const at of [[-73.9868, 40.7284], [-73.98935, 40.7198]]) {
    const start = projection(c.info.origin).toLocal(at[0], at[1]); await g.begin(start, 'x')
    const near = [...tiles].flatMap(([k, t]) => all(thingsIn(c, k, t)).bodies).filter((b) => Math.hypot(b.x - start[0], b.y - start[1]) < 160)
    assert.ok(near.length > 80, `${near.length}`)
    for (let i = 0; i < sample(60, 400); i++) {
      const b = near[Math.floor(chance() * near.length)], way = chance() * Math.PI * 2, out = Math.max(b.u, b.v) + 1.6, p: Vec = [b.x + Math.cos(way) * out, b.y + Math.sin(way) * out]
      if (g.solid.push(p, 0.8, b.z)) continue
      tries++; g.bike = newBike(p, way + Math.PI + (chance() - 0.5) * 0.6, b.z); g.bike.v = 2 + chance() * 6; const steer = [0, 0, 1, -1][Math.floor(chance() * 4)]
      let far = 0
      // Twelve seconds of nothing but pedalling. Whoever is still there does what a player would: back a little, turn, and on.
      for (let k = 0; k < 60 * (far < 6 ? 30 : 12); k++) {
        const again = k - 720, part = again % 360; g.step(again < 0 ? { ...REST, pedal: 1, steer: k < 30 ? steer : 0 } : part < 90 ? { ...REST, brake: 1 } : { ...REST, pedal: 1, steer: part < 150 ? (again % 720 < 360 ? 1 : -1) : 0 }); const { p: q, heading: h } = g.bike; far = Math.max(far, Math.hypot(q[0] - b.x, q[1] - b.y))
        for (const o of near) if (Math.abs(o.x - q[0]) < 3 && Math.abs(o.y - q[1]) < 3) { for (const r of [0.45, -0.45]) assert.ok(deep([q[0] + Math.cos(h) * r, q[1] + Math.sin(h) * r], 0, o) < 0.01, `inside a thing at ${q}`); if (deep(q, 0.5, o)) bumps++ }
        assert.ok(Number.isFinite(q[0]))
      }
      if (far < 6) { held++; console.log(`held at ${g.bike.p.map((v) => v.toFixed(1))} by`, near.filter((o) => Math.hypot(o.x - g.bike.p[0], o.y - g.bike.p[1]) < 2.5).map((o) => `${o.u.toFixed(2)}x${o.v.toFixed(2)}`).join(' ')) }
    }
  }
  assert.ok(tries > 30 && bumps > 100, `${tries} rides, ${bumps} steps beside a thing`); assert.equal(held, 0, `${held} of ${tries} riders never got away`)
})
