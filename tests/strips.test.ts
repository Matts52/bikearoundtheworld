// BUG-39: in Baku the narrow ground between a street and the bikeway beside it is a strip on the level of the road, all along a street or not at all.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Vec } from '../src/geo/coords.ts'
import { projection } from '../src/geo/coords.ts'
import { furniture } from '../src/world/furniture.ts'
import type { Edge } from '../src/world/graph.ts'
import { tileOf } from '../src/world/pack.ts'
import { stripAt } from '../src/world/strips.ts'
import { newYork, pack, saskatoon, skip, load } from './load.ts'

const baku = pack('baku')
const sides = (city: ReturnType<typeof load>, street: RegExp) => { let on = 0, off = 0; for (const e of city.graph.edges) if (street.test(e.src.name) && !e.inner) for (const side of [1, -1] as const) if (stripAt(city, e, side, e.line.length / 2)) on++; else off++; return { on, off } }
test('no other city has strips', { skip: skip || saskatoon.skip || newYork.skip }, () => {
  for (const c of [load(), saskatoon.load(), newYork.load()]) { assert.equal(c.settings.flushStrips, undefined); for (const e of c.graph.edges) for (const side of [1, -1] as const) assert.equal(stripAt(c, e, side, e.line.length / 2), 0) }
})
test('the strip in the photo is flat, no lamp or bin stands in a strip, and the far side of the bikeway keeps its sidewalk', { skip: baku.skip }, () => {
  const city = baku.load(), walk = baku.paved(), at = projection(city.info.origin).toLocal(49.83344, 40.37142); let metres = 0, raised = 0, beyond = 0, seen = 0
  const e = [...city.graph.around(at, 25)].filter((o) => o.src.kind === 'street' && ([1, -1] as const).some((side) => stripAt(city, o, side, o.line.nearest(at).s) > 0)); assert.ok(e.length, 'a strip at the place in the photo')
  for (const o of city.graph.edges) if (o.src.kind === 'street' && !o.inner) for (const side of [1, -1] as const) for (let s = o.trimA + 1; s < o.line.length - o.trimB - 1; s += 2) {
    const wide = stripAt(city, o, side, s); if (wide < 0.4) continue; metres += 2
    const p = o.line.place(s, side * (o.section.left + wide / 2)).p; if (walk.lift(...p) > 0) raised += 2
    seen++; if (Array.from({ length: 23 }, (_, k) => 1 + k / 2).some((d) => walk.lift(...o.line.place(s, side * (o.section.left + wide + d)).p) > 0)) beyond++
  }
  // At the other half the map has a park or a wall there, and no sidewalk was drawn before the strips either.
  assert.ok(metres > 1000, `${metres}`); assert.ok(raised < metres * 0.03, `${raised} m of ${metres} m is raised`); assert.ok(beyond > seen * 0.45, `${beyond} of ${seen}`)
  const inStrip = (p: Vec) => [...city.graph.around(p, 8)].some((o) => { if (o.src.kind !== 'street' || o.inner) return false; const n = o.line.nearest(p), side = n.side > 0 ? 1 : -1; return n.s > 0 && n.s < o.line.length && n.d > o.section.left && n.d - o.section.left < stripAt(city, o, side, n.s) })
  let wrong = 0, all = 0; const size = city.info.tiles.size, by = new Map<string, Edge[]>(); for (const o of city.graph.edges) { const k = tileOf(o.line.place(o.line.length / 2).p, size); by.set(k, [...(by.get(k) ?? []), o]) }
  for (const [k, edges] of by) { const f = furniture(city, city.info.tiles.have.includes(k) ? baku.tile(k) : { buildings: [], trees: [] }, edges); for (const o of [...f.lamps, ...f.bins]) { all++; if (inStrip(o.p)) wrong++ } }
  assert.ok(all > 1000 && wrong <= all * 0.005, `${wrong} of ${all} lamps and bins stand in a strip`)
})
test('a street has strips or a sidewalk, and does not change along it', { skip: baku.skip }, () => {
  const city = baku.load(); assert.ok(sides(city, /^Azərbaycan prospekti$/).on > 3); assert.equal(sides(city, /^Neftçilər prospekti$/).on, 0)
})
