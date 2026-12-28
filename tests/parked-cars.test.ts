// BUG-51: which way parked cars face, and where none stand. Photos of downtown Saskatoon show cars at the outer kerbs only, facing the way of the traffic beside them.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LaneGraph } from '../src/world/graph.ts'
import type { PackBike, PackCity, PackEdge } from '../src/world/pack.ts'
import { sectionOf } from '../src/world/section.ts'
import { Solid } from '../src/world/solid.ts'
import { pack } from './load.ts'

const street: PackEdge = { a: 0, b: 1, way: 1, name: 'S', kind: 'street', cls: 'residential', pts: [[0, 0], [200, 0]], fwd: 1, back: 0, mid: 0, busF: 0, busB: 0, lanesKnown: true, oneway: true, bikeBack: false, bikeOk: true, bikeLeft: false, parkL: null, parkR: null, roomL: 30, roomR: 30, bridge: false, crossF: false, crossB: false }
const none: PackCity = { bike: {}, speed: {}, signals: [], stops: [], bans: [], crosswalks: [], treeShapes: {}, species: [], dates: { parkTrees: '', bikeways: '', speeds: '', stops: '', signals: '', buildings: '' } }
const lane: PackBike = { type: 'lane', parkingBarrier: false, barrier: '', year: 0, disputed: false, date: '' }
const row = (more: Partial<PackEdge>, f: PackBike | null = null, b: PackBike | null = null, median = false) => sectionOf({ ...street, ...more }, f, b, median).strips.filter((s) => s.kind === 'park').map((s) => `${s.from >= 0 ? 'left' : 'right'}${s.dir}`).join(' ')

test('parked cars face the way of the traffic at their kerb', () => {
  assert.equal(row({}), 'left1 right1', 'one-way: both sides face along it')
  assert.equal(row({ oneway: false, back: 1 }), 'left-1 right1', 'two-way: each side its own way')
  assert.equal(row({ bikeBack: true }, lane, lane), 'left1 right1', 'a bike lane against the traffic turns no car round')
  assert.equal(row({ bikeLeft: true }, lane), 'left1 right1'); assert.equal(row({ bikeLeft: true, bikeBoth: 'left', bikeBack: true }, lane, lane), 'left1 right1'); assert.equal(row({ bikeBoth: 'right', bikeBack: true }, lane, lane), 'left1 right1')
  assert.equal(row({ busB: 1 }), 'left-1 right1', 'beside a bus lane against the traffic')
})
test('nobody is assumed to park at a median or in a turning lane, but a record still counts', () => {
  assert.equal(row({}, null, null, true), 'right1'); assert.equal(row({ parkL: true }, null, null, true), 'left1 right1')
  assert.equal(row({ bikeLeft: true }, { ...lane, type: 'separated', parkingBarrier: true }, null, true), 'left1 right1')
  assert.equal(row({ cls: 'primary_link' }), '')
})
test('the two halves of a divided street are told by the side they lie on', () => {
  const halves = (gap: number, name = 'S') => new LaneGraph({ nodes: [[0, 0], [200, 0], [200, gap], [0, gap]], tracks: [], areas: [], walks: [], places: [], edges: [street, { ...street, a: 2, b: 3, name, pts: [[200, gap], [0, gap]] }] }, none).edges.map((e) => e.median)
  assert.deepEqual(halves(14), [true, true], 'traffic keeps right: the other half is on the left')
  assert.deepEqual(halves(-14), [false, false], 'the other half on the right is no median on the left'); assert.deepEqual(halves(14, 'T'), [false, false]); assert.deepEqual(halves(80), [false, false], 'two one-way streets a block apart')
})
for (const id of ['saskatoon', 'sf-wiggle', 'new-york', 'baku']) {
  const { load, skip } = pack(id)
  test(`${id}: every parked car faces the way of the nearest lane`, { skip }, () => {
    const c = load(), size = c.info.tiles.size, solid = new Solid(c.graph, size), [w, s, e, n] = c.info.bounds.map((v) => Math.floor(v / size))
    for (let i = w; i <= e; i++) for (let j = s; j <= n; j++) solid.open(`${i},${j}`, { buildings: [], trees: [] })
    const wrong = new Map<string, number>(); let seen = 0
    for (const car of solid.parked) {
      let best = Infinity, off = 0, name = ''
      for (const o of c.graph.around(car.p, 12)) {
        if (o.src.kind !== 'street' || o.src.cls === 'service' || o.inner) continue
        const h = o.line.nearest(car.p)
        // Beside the end of a street, not beside the street.
        if (h.s < 1 || h.s > o.line.length - 1) continue
        for (const l of o.section.strips) if ((l.kind === 'drive' || l.kind === 'bus') && l.dir) { const d = Math.max(l.from - h.side, h.side - l.to); if (d < best) { best = d; off = Math.cos(h.heading + (l.dir === 1 ? 0 : Math.PI) - car.heading); name = o.src.name } }
      }
      if (best > 6) continue
      seen++; if (off < -0.7) wrong.set(name, (wrong.get(name) ?? 0) + 1)
    }
    const bad = [...wrong.values()].reduce((a, b) => a + b, 0)
    console.log(`${id}: ${seen} cars, ${bad} against`, [...wrong].sort((a, b) => b[1] - a[1]).slice(0, 8))
    assert.ok(seen > 1000); assert.ok(bad <= seen * 0.002, `${bad} of ${seen} face the traffic`)
  })
}
test('downtown Saskatoon: no cars along the medians the photos show bare', { skip: pack('saskatoon').skip }, () => {
  const { graph } = pack('saskatoon').load()
  for (const name of ['2nd Avenue North', '2nd Avenue South', '3rd Avenue South', '20th Street East']) {
    const long = graph.edges.filter((e) => e.src.name === name && e.src.oneway && !e.inner && e.line.length > 40)
    assert.ok(long.length > 1, name)
    for (const e of long) assert.ok(!e.section.strips.some((s) => s.kind === 'park' && s.from >= 0), `${name}, edge ${e.id}`)
  }
})
