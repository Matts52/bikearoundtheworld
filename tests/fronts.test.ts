// The fronts of buildings: every city has kinds of its own, records are followed, and a house has one door and at most two garages (BUG-24, BUG-25).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { rng } from '../src/geo/random.ts'
import { type About, choose, NEW_YORK, SHEETS } from '../src/render/facade-style.ts'
import { planOf } from '../src/render/facade-plan.ts'
import { CITIES } from '../src/world/cities.ts'
import { load, newYork, saskatoon, skip, tile } from './load.ts'

const about = (a: Partial<About>): About => ({ facts: {}, high: 15, floors: 5, size: 180, front: 7.6, street: 'residential', shop: false, core: false, across: false, ...a })
const share = (a: About, name: RegExp) => { const r = rng(5); let n = 0; for (let i = 0; i < 400; i++) if (name.test(choose(NEW_YORK, a, r()).name)) n++; return n / 400 }
test('every city has a style sheet of its own', () => { for (const c of CITIES) assert.ok(SHEETS[c.id]?.length, c.id); assert.equal(new Set(Object.values(SHEETS)).size, Object.keys(SHEETS).length) })
test('what records say of a house decides its kind', () => {
  assert.ok(share(about({ facts: { walls: 'brownstone', year: 1880, use: 'house' }, high: 12, floors: 4 }), /brownstone/) > 0.6)
  assert.ok(share(about({ facts: { year: 2015, use: 'elevator' }, high: 40, floors: 12, size: 800, front: 30 }), /glass|curtain/) > 0.8)
  assert.ok(share(about({ facts: { year: 1895, use: 'walkup' } }), /tenement/) > 0.6); assert.equal(share(about({ facts: { year: 1895 } }), /curtain|slab/) < 0.03, true)
})
for (const [name, place] of [['San Francisco', { load, skip, tile }], ['Saskatoon', saskatoon], ['New York', newYork]] as const) test(`one front door and at most two garages to a house in ${name}`, { skip: place.skip }, () => {
  const city = place.load(); let seen = 0, garages = 0
  for (const k of city.info.tiles.have.filter((_, i) => i % 17 === 0)) for (const b of place.tile(k).buildings) {
    const p = planOf(city, b, new Set()), gates = p.rows.filter((r) => r.pane.fill === 'garage').length; seen++; garages += gates
    if (p.style.base === 'garage') assert.ok(gates <= 2, `${b.id}: ${gates}`)
    for (const s of p.sides) { const n = p.doors.filter((d) => d.side === s).length; assert.ok(n <= 1, `${b.id}: ${n} doors on one wall`) }
    for (const r of p.rows) for (const v of Object.values(r.pane)) if (typeof v === 'number') assert.ok(Number.isFinite(v), `${b.id}`)
  }
  assert.ok(seen > 200); if (name === 'San Francisco') assert.ok(garages > seen * 0.2, `${garages} of ${seen}`)
})
