// Crossings from a bikeway that has no light of its own, and pushes that are one walk: the safety critic's rulings in docs/critiques/baku-round-1.md. Only in a city whose settings ask for it.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { projection, type Vec } from '../src/geo/coords.ts'
import { dist, Line } from '../src/geo/polyline.ts'
import { cornersOf } from '../src/route/corners.ts'
import { type Route, Router, type Run } from '../src/route/router.ts'
import { type Dir, type Edge, type LaneGraph } from '../src/world/graph.ts'
import { masonryOf } from '../src/world/masonry.ts'
import { mouthsOf, mouthsOn, noLight } from '../src/world/mouths.ts'
import { Solid } from '../src/world/solid.ts'
import { pack } from './load.ts'
import { made, type Street } from './made-city.ts'

const arm = (to: Vec, name: string): Street => ({ pts: [to, [0, 0]], name, fwd: 2, back: 2, cls: 'primary' })
test('the corners of a junction lie off every road, one between each two streets', () => {
  const g = made([arm([200, 0], 'Main'), arm([0, 200], 'Side'), arm([-200, 0], 'Main'), arm([0, -200], 'Side')], { signals: [[0, 0]] }).graph, all = cornersOf(g, g.junctions.find((j) => j.signal)!)
  assert.equal(all.length, 4); assert.deepEqual(new Set(all.map(([x, y]) => `${Math.sign(x)},${Math.sign(y)}`)).size, 4)
  for (const p of all) for (const e of g.edges) assert.ok(e.line.nearest(p).d > e.section.left + 1.4, `${p}`)
})

/** Every way out of a bikeway arm at lights: the arm, the short pieces inside the junction, and a street or path beyond. */
function* ways(g: LaneGraph): Generator<Run[]> {
  const run = (e: Edge, dir: Dir, last = false): Run => { const L = e.line.length, m = Math.min(25, L), [a, b] = e.inner ? [0, L] : last ? [L - m, L] : [0, m]; return { edge: e.id, dir, s0: dir === 1 ? a : L - a, s1: dir === 1 ? b : L - b } }
  for (const j of mouthsOf(g).at) for (const ap of j.approaches) {
    const e = g.edges[ap.edge]; if (!noLight(g, ap) || !g.bikeMay(e, ap.dir)) continue
    const first = run(e, ap.dir, true), open: { node: number; by: number; runs: Run[] }[] = [{ node: g.end(e, ap.dir), by: e.id, runs: [first] }], seen = new Set([open[0].node])
    for (const x of open) for (const id of g.at[x.node]) {
      const o = g.edges[id], d: Dir = o.a === x.node ? 1 : -1, to = g.end(o, d)
      if (id === x.by || o === e || !g.bikeMay(o, d) || g.banned(x.node, x.by, id, true)) continue
      if (!o.inner) yield [...x.runs, run(o, d)]
      else if (!seen.has(to)) { seen.add(to); open.push({ node: to, by: id, runs: [...x.runs, run(o, d)] }) }
    }
  }
}
const baku = pack('baku'), { skip } = baku
test('no way out of a bikeway in Baku crosses the cars of two phases in one go, and such ways go from corner to corner on foot', { skip }, () => {
  const c = baku.load(), g = c.graph, router = new Router(c), solid = new Solid(g, c.info.tiles.size, undefined, c.ground, c.streets.areas, masonryOf(c)); let all = 0, round = 0
  for (const k of c.info.tiles.have) solid.open(k, baku.tile(k))
  for (const runs of ways(g)) {
    const r = router.describe([runs], 'shortest', []); if (!r) continue // hardly any length
    all++
    const over = mouthsOn(g, r.pts), step = r.steps.find((s) => /are held and have stopped/.test(s.text)), at = runs.map((x) => `${x.edge}:${x.dir}`).join(' ')
    for (const m of over) assert.equal(m.groups.length, 1, `${at}: the cars of ${m.street} are never all held`)
    if (!step) continue
    if (!over.length) { assert.ok(g.edges[runs[0].edge].line.length < 10, `${at}: a crossing the drivers would not know of`); continue } // a stub that no ride can come along
    round++; const { corners, junction } = { corners: cornersOf(g, over[0].junction), junction: over[0].junction }
    assert.ok(step.push === 'yes' && step.over && step.over.to > step.over.from + 10, at); assert.ok(corners.filter((p) => r.pts.some((q) => dist(p, q) < 0.01)).length, `${at}: by a corner of junction ${junction.id}`)
    for (const p of corners.filter((p) => r.pts.some((q) => dist(p, q) < 0.01))) for (const e of g.around(p, 2)) if (e.src.kind === 'street') { const h = e.line.nearest(p); assert.ok(h.d > (h.side > 0 ? e.section.left : e.section.right) + 0.7, `${at}: one waits in ${e.src.name}`) }
    const line = new Line(r.pts); for (let s = step.over!.from; s < step.over!.to; s += 0.25) { const p = line.place(s).p, hit = solid.push(p, 0.32, c.ground.height(...p)); assert.ok(!hit, `${at}: a ${hit?.what} in the way at ${s.toFixed(0)} m`) }
    assert.ok(!r.watch.some((w) => /Wait for green|^Cross |^Then /.test(w.text)), 'the step says it, and nothing else does'); assert.match(step.text, /^Get off and push across [^,]+(, then across [^,]+)*, (to the bikeway|then ride on along .+)\. Wait (at each corner )?until the cars you cross are held and have stopped$/)
  }
  assert.ok(all > 90 && round >= 12, `${all} ways, ${round} round the corners`)
})
test('a bikeway crossing in Baku goes while the cars are held, and never tells a rider to wait for green', { skip }, () => {
  const c = baku.load(), router = new Router(c), { toLocal } = projection(c.info.origin), r = router.find([[49.84864, 40.37986], [49.83723, 40.36614]].map(([x, y]) => router.aim(toLocal(x, y))!.p), 'calm')!, held = r.watch.filter((w) => w.held)
  assert.ok(held.some((w) => /^Cross Bülbül prospekti, three lanes\. The green beside you is also for the cars you cross\. Wait until they are held and have stopped\. Then Neftçilər prospekti, four lanes, one for buses: wait again, with about \d+ m of room$/.test(w.text) && /^Cross Bülbül prospekti, three lanes\. Wait until its cars are held and have stopped\. Then Neftçilər prospekti, four lanes, one for buses: wait again$/.test(w.short!)), held.map((w) => w.text).join(' | '))
  for (const w of held) assert.ok(w.kind === 'crossing' && w.short && !/green\.|Wait for green/.test(w.text))
})
test('the three rides on which the critic was sent off the bike again and again', { skip }, () => {
  const c = baku.load(), router = new Router(c), { toLocal } = projection(c.info.origin), go = (...p: [number, number][]) => router.find(p.map((q) => toLocal(...q)), 'calm')!, pushes = (r: Route) => r.steps.filter((s) => s.push)
  const a = go([49.846593, 40.374813], [49.831373, 40.363813]), b = go([49.825756, 40.365308], [49.858535, 40.377815]), d = go([49.854359, 40.373052], [49.831774, 40.363655])
  assert.deepEqual([a, b, d].map((r) => pushes(r).length), [4, 4, 6], 'the third is one more than the critic asked for: the crossing at Azadlıq, round its corners')
  const walk = b.steps.find((s) => /^Get off and walk/.test(s.text))!; assert.match(walk.text, /^Get off and walk (190|200) m along Rəşid Behbudov küçəsi, then right on Nizami küçəsi/); assert.equal(walk.turn, 'right')
  // Beside the road and not in it, all along the street.
  let s = 0, on = 0; const g = c.graph
  for (let i = 1; i < b.pts.length; i++) { s += dist(b.pts[i], b.pts[i - 1]); if (s > walk.over!.from + 25 && s < walk.over!.to - 1) { on++; for (const e of g.around(b.pts[i], 0)) if (e.src.name === 'Rəşid Behbudov küçəsi' && !e.inner) assert.ok(e.line.nearest(b.pts[i]).d > e.section.right, `in the road at ${s.toFixed(0)} m`) } }
  assert.ok(on > 5)
})
