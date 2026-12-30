// Water lies flat and falls only downstream: BUG-56, FRQ-63, FRQ-65. The level of a river, its shore, the sheet it is drawn on, and that inland water is painted as water.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type * as THREE from 'three/webgpu'
import { boxed, contour, falling, river } from '../pipeline/water.ts'
import type { Vec } from '../src/geo/coords.ts'
import { area, inside, Line } from '../src/geo/polyline.ts'
import { Land } from '../src/render/land.ts'
import { lookOf } from '../src/render/parkland.ts'
import { inkOf, NAMES } from '../src/render/pen.ts'
import { riverShape } from '../src/render/river.ts'
import { Ground, levels, shoreOf } from '../src/world/ground.ts'
import { saskatoon } from './load.ts'

/** A river 100 m wide that runs east for 2 km and falls 2.5 m at x = 1200, as a survey smears it: with a bank under one edge of the outline, a bar in the middle, and a tongue of ground under a bridge. */
const OUT: Vec[] = [[0, -50], [2000, -50], [2000, 50], [0, 50]], BANK = 40, bed = (x: number) => 100 - 0.0001 * x - 2.5 * Math.min(1, Math.max(0, (x - 1150) / 100))
const seen = (x: number, y: number) => (y > BANK || y < -50 ? 104 : Math.abs(x - 500) < 40 && Math.abs(y) < 20 ? 101 : Math.abs(x - 1700) < 10 && y > -20 ? 106 : bed(x) + 0.02 * Math.sin(x + y))
const BRIDGE: Vec[] = [[1700, -90], [1700, 90]], PATH: Vec[] = [[800, -120], [800, -44], [900, -44], [900, -120]]
const made = river([OUT], seen, seen, [PATH], [BRIDGE])

test('BUG-56: levels that would rise are given their mean, and those that fall stay', () => {
  assert.deepEqual(falling([5, 4, 3]), [5, 4, 3]); assert.deepEqual(falling([5, 3, 4, 1]), [5, 3.5, 3.5, 1]); assert.deepEqual(falling([1, 2, 3]), [2, 2, 2])
})
test('BUG-56: a river gets its levels from the survey, downstream, and a weir stays a step', () => {
  const { flow, report } = made, l = new Line(flow.line); assert.equal(report.weirs, 1); assert.ok(flow.line[0][0] < flow.line.at(-1)![0], 'it runs the way it falls')
  flow.z.forEach((z, i) => { if (i) assert.ok(z <= flow.z[i - 1]) }); assert.ok(flow.how.every((h) => h === 'surveyed'))
  const top = flow.z.findIndex((z, i) => z - flow.z[i + 1] > 1), at = l.at[top]; assert.ok(flow.z[top] - flow.z[top + 1] > 2.3 && l.at[top + 1] - at < 9, 'the fall is steep'); assert.ok(Math.abs(flow.line[top][0] - 1200) < 40, `${flow.line[top]}`)
  const stands = levels(flow); for (const x of [100, 600, 1000, 1400, 1900]) { assert.ok(Math.abs(stands(x, 0) - bed(x)) < 0.1, `${x}: ${stands(x, 0)}`); assert.ok(Math.abs(stands(x, 45) - stands(x, -45)) < 0.05, 'level from bank to bank') }
})
test('BUG-56: the shore is where the survey saw ground come out of the water, a bar is an island, and what a bridge leaves in a survey is neither', () => {
  const wet = shoreOf(made.rings); assert.ok(wet(300, 36) && !wet(300, 44), 'the bank under the outline'); assert.ok(!wet(500, 0), 'the bar'); assert.ok(wet(1700, 0), 'under the bridge'); assert.ok(!wet(850, -46), 'a path stays dry'); assert.ok(wet(850, -20))
})
test('the lines round what is above zero have it on their left', () => {
  const n = 12, ring = (x: number, y: number) => 3.6 - Math.abs(Math.hypot(x - 5.5, y - 5.5) - 0.2) - (Math.hypot(x - 5.5, y - 5.5) < 1.6 ? 9 : 0), all = contour(Float32Array.from({ length: n * n }, (_, k) => ring(k % n, Math.floor(k / n))), n, n)
  assert.equal(all.length, 2); assert.deepEqual(all.map((r) => Math.sign(area(r))).sort(), [-1, 1])
  assert.deepEqual(boxed([[-5, -5], [5, -5], [5, 5], [-5, 5]], [0, 0, 9, 9]).length, 4)
})
test('BUG-57: lakes, ponds and rivers are painted with water, not with whatever is as blue', () => {
  const i = inkOf(lookOf({ kind: 'water', name: '', ring: [] }).base)!; assert.equal(NAMES[i.n], 'water')
})

const { load: city, skip } = saskatoon
/** Points every 25 m that lie in the river, in the riding box and 200 m round it. */
const wetPoints = () => { const { ground, info: { bounds: [w, s, e, n] } } = city(), out: Vec[] = []; for (let x = w - 200; x < e + 200; x += 25) for (let y = s - 200; y < n + 200; y += 25) if (ground.isSea(x, y)) out.push([x, y]); return out }
/** Is this well inside a riding box, on fine ground? Between and beyond the boxes lies far land, which is coarser and crosses the shore by up to a metre. */
const fine = (x: number, y: number) => city().info.ground.some((g) => x > g.x + 10 && y > g.y + 10 && x < g.x + (g.nx - 1) * g.step - 10 && y < g.y + (g.ny - 1) * g.step - 10)
test('BUG-56: in Saskatoon the river varies by under 0.2 m from bank to bank and never rises downstream', { skip }, () => {
  const { ground, streets } = city(), flow = streets.flow!, line = new Line(flow.line), all = wetPoints(); assert.ok(all.length > 1200, `${all.length}`)
  flow.z.forEach((z, i) => { if (i) assert.ok(z <= flow.z[i - 1], `it rises at ${flow.line[i]}`) }); assert.ok(Math.max(...flow.z.map((z, i) => (i ? flow.z[i - 1] - z : 0))) > 2, 'the weir is there')
  const by = new Map<number, number[]>(); for (const p of all) { const z = ground.water(...p)!, s = Math.floor(line.nearest(p).s / 25); by.set(s, [...(by.get(s) ?? []), z]) }
  let last = Infinity; for (const [s, l] of [...by].sort((a, b) => a[0] - b[0])) { const lo = Math.min(...l), hi = Math.max(...l); assert.ok(hi - lo < 0.2, `${hi - lo} m across at ${s * 25} m`); assert.ok(hi <= last + 0.01); last = hi }
  // The ground in the pack is as level, all but a rim of 5 m that keeps the land's own height, so that the bank does not dip.
  const deep = all.filter(([x, y]) => fine(x, y) && [0, 1, 2, 3, 4, 5, 6, 7].every((k) => ground.isSea(x + 9 * Math.cos(k * 0.785), y + 9 * Math.sin(k * 0.785)))); for (const p of deep) assert.ok(Math.abs(ground.height(...p) - ground.water(...p)!) < 0.05, `${p}: ${ground.height(...p)}`)
})
test('FRQ-63: far land takes the same levels, and no street or path is under water', { skip }, () => {
  const { ground, graph, info: { far }, far: z, info } = city(); let seen = 0
  for (let j = 0; j < far.ny; j++) for (let i = 0; i < far.nx; i++) { const x = far.x + i * far.stepX, y = far.y + j * far.stepY; if (ground.isSea(x, y)) { seen++; assert.ok(Math.abs(z[j * far.nx + i] / 100 + info.base! - ground.water(x, y)!) < 0.02) } }
  assert.ok(seen > 800, `${seen}`)
  for (const e of graph.edges) if (!ground.decks.has(e.id)) for (let s = 0; s < e.line.length; s += 3) assert.ok(!ground.isSea(...e.line.place(s).p), `${e.src.name || e.src.kind} at ${e.line.place(s).p.map(Math.round)}`)
})
test('FRQ-63: a rider is held out of the river, and the bridges over it stay open', { skip }, () => {
  const { ground, graph } = city(), mid = wetPoints().find((p) => ground.sea(...p) === null)!; assert.ok(mid, 'open water')
  let over = 0; for (const d of ground.decks.values()) if (!d.closed) for (let s = 0; s < d.line.length; s += 5) { const { p } = d.line.place(s); if (ground.isSea(...p)) { over++; assert.equal(ground.sea(...p, ground.on(d.edge, p)), false, `${graph.edges[d.edge].src.name}`) } }
  assert.ok(over > 200, `${over} places on bridges over the river`)
})
test('FRQ-63: the ground leaves the river to its sheet, and the sheet covers it', { skip }, () => {
  const c = city(), { ground, streets } = c, geo = riverShape(streets.sea!, streets.flow!), p = geo.attributes.position, id = geo.index!, under: Vec[] = wetPoints().filter((_, i) => i % 7 === 0), hit = under.map(() => NaN)
  assert.ok(id.count / 3 < 7500, `${id.count / 3} triangles`)
  // One fold of under a square metre is let through, at a sharp bend far beyond the riding boxes. Inside them none is.
  for (let i = 0; i < id.count; i += 3) { const t = [0, 1, 2].map((o): Vec => [p.getX(id.getX(i + o)), -p.getZ(id.getX(i + o))]); assert.ok(area(t) >= (t.some((q) => fine(...q)) ? -1e-3 : -1), `the sheet folds at ${t[0].map(Math.round)}`); under.forEach((q, k) => { if (inside(q, t)) hit[k] = p.getY(id.getX(i)) }) }
  under.forEach((q, k) => assert.ok(Math.abs(hit[k] - ground.water(...q)!) < 0.2, `${q}: ${hit[k]} for ${ground.water(...q)}`))
  const land = new Land(c, 1) as unknown as { geometry(x: number, y: number, size: number): THREE.BufferGeometry }, [x, y] = under.find((p) => fine(...p))!, g = land.geometry(x - 32, y - 32, 64), at = g.index!
  for (let i = 0; i < at.count; i += 3) { if (Math.abs(area([0, 1, 2].map((o): Vec => [g.attributes.position.getX(at.getX(i + o)), -g.attributes.position.getZ(at.getX(i + o))]))) < 1e-3) continue // the drop at the shore, which stands on the line itself
    const m = [0, 1].map((k) => [0, 1, 2].reduce((t, o) => t + (k ? -g.attributes.position.getZ(at.getX(i + o)) : g.attributes.position.getX(at.getX(i + o))), 0) / 3) as Vec; assert.ok(!ground.isSea(...m), 'ground in the river') }
})
test('a ground without a river says how high its sea stands, or nothing', () => {
  const g = { x: 0, y: 0, step: 2, nx: 2, ny: 2 }, z = new Int16Array(4), box: Vec[][] = [[[0, 0], [9, 0], [9, 9]]]
  assert.equal(new Ground([{ z, g }], 0, [], undefined, { rings: box, level: -28 }).water(1, 1), -28); assert.equal(new Ground([{ z, g }], 0).water(1, 1), undefined)
})
