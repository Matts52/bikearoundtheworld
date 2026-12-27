import assert from 'node:assert/strict'
import { test } from 'node:test'
import { projection, type Vec } from '../src/geo/coords.ts'
import { angleDiff, Line } from '../src/geo/polyline.ts'
import { rng } from '../src/geo/random.ts'
import { fromGpx, toGpx } from '../src/route/gpx.ts'
import type { Dir } from '../src/world/graph.ts'
import { DIRECT, EDGE, type Mode, MODES, type Route, Router } from '../src/route/router.ts'
import { streetStress } from '../src/route/stress.ts'
import { drag, steadySpeed } from '../src/world/effort.ts'
import type { Edge, LaneGraph } from '../src/world/graph.ts'
import type { PackBike } from '../src/world/pack.ts'
import { load, skip } from './load.ts'

const place = (lon: number, lat: number) => projection(load().info.origin).toLocal(lon, lat)
const START: [number, number] = [-122.42723, 37.76935], END: [number, number] = [-122.4425, 37.773], HAIGHT: [number, number] = [-122.4344, 37.772]

test('the signed Wiggle is found, turn by turn', { skip }, () => {
  const r = new Router(load()).find([place(...START), place(...HAIGHT), place(...END)], 'calm')!
  const streets = r.steps.map((s) => s.street).filter((s, i, a) => s && s !== a[i - 1])
  assert.deepEqual(streets, ['Duboce Avenue', 'Steiner Street', 'Waller Street', 'Pierce Street', 'Haight Street', 'Scott Street', 'Fell Street', 'the path'])
  assert.equal(r.byLevel[3] + r.byLevel[4], 0, 'no busy streets')
  assert.ok(r.steepest < 0.085, `steepest ${(r.steepest * 100).toFixed(1)}%`)
})
test('lower stress avoids the hill the shortest way climbs, and says what it costs', { skip }, () => {
  const router = new Router(load()), calm = router.find([place(...START), place(...END)], 'calm')!, short = router.find([place(...START), place(...END)], 'shortest')!
  assert.ok(short.length < calm.length); assert.ok(calm.climb < short.climb * 0.6); assert.ok(short.steepest > 0.2)
  assert.ok(calm.byLevel[3] + calm.byLevel[4] < short.byLevel[3] + short.byLevel[4])
})
test('no route goes against a one-way street or where bikes may not go', { skip }, () => {
  const c = load(), router = new Router(c), chance = rng(9), [w, s, e, n] = c.info.bounds
  let found = 0
  for (let i = 0; i < 60; i++) {
    const p = (): Vec => [w + chance() * (e - w), s + chance() * (n - s)], r = router.find([p(), p()], MODES[i % 3])
    if (!r) continue
    found++
    r.runs.forEach((run, k) => {
      const edge = c.graph.edges[run.edge]
      assert.ok(c.graph.bikeMay(edge, run.dir), `${edge.src.name} ridden the wrong way`)
      if (k && run.s0 === (run.dir === 1 ? 0 : edge.line.length)) { const last = r.runs[k - 1]; assert.equal(c.graph.end(c.graph.edges[last.edge], last.dir), c.graph.start(edge, run.dir), 'the route has a gap') }
    })
  }
  assert.ok(found > 45, `only ${found} of 60 pairs joined`)
})
test('nobody following a route is told they ride the wrong way, and going the wrong way is noticed', { skip }, () => {
  const c = load(), router = new Router(c), chance = rng(4), [w, s, e, n] = c.info.bounds
  for (let i = 0; i < 40; i++) {
    const p = (): Vec => [w + chance() * (e - w), s + chance() * (n - s)], r = i ? router.find([p(), p()], 'calm') : router.find([place(...START), place(...HAIGHT), place(...END)], 'calm')
    if (!r) continue
    const line = new Line(r.pts)
    let run = 0
    for (let d = 0; d < line.length; d++) { const q = line.place(d), bad = c.graph.against(q.p, q.heading); run = bad ? run + 1 : 0; assert.ok(run < 6, `${bad?.src.name} at ${d.toFixed(0)} m of route ${i}`) }
  }
  const oak = c.graph.locate(place(-122.4365, 37.7729), undefined, (x) => x.src.name === 'Oak Street')!, q = oak.edge.line.place(oak.edge.line.length / 2)
  assert.equal(c.graph.against(q.p, q.heading + Math.PI)?.src.name, 'Oak Street'); assert.equal(c.graph.against(q.p, q.heading), null)
})
/** Routes between random places. The same ones every time. */
const some = (n: number, seed: number, mode: Mode = 'calm') => {
  const c = load(), router = new Router(c), chance = rng(seed), [w, s, e, n2] = c.info.bounds, out: Route[] = []
  for (let i = 0; i < n; i++) { const p = (): Vec => [w + chance() * (e - w), s + chance() * (n2 - s)], r = router.find([p(), p()], mode); if (r) out.push(r) }
  return out
}
test('the words for a turn agree with the line you ride, where you ride it', { skip }, () => {
  let turns = 0, back = 0
  const vague: string[] = []
  const all = [...some(120, 21), ...some(120, 24, 'shortest'), ...some(120, 31337), ...some(120, 31338, 'shortest'), ...some(120, 41, 'direct')]
  for (const r of all) {
    const line = new Line(r.pts), at = r.steps.map((s) => s.at)
    assert.ok(Math.abs(line.length - r.length) < 0.01 && Math.abs(at[at.length - 1] - line.length) < 0.01)
    r.steps.forEach((s, i) => {
      if (s.turn === 'start' || s.turn === 'end') return
      if (/, then /.test(s.text)) { // across and on: the first bend goes the way it says, and the line ends up straight again
        const h = (d: number) => line.place(Math.max(0, Math.min(line.length, s.at + d))).heading, sides = [...Array(40)].map((_, k) => (angleDiff(h(k - 6), h(-12)) * 180) / Math.PI), far = sides.reduce((a, b) => (Math.abs(b) > Math.abs(a) ? b : a))
        turns++; if (s.turn === 'left' ? far < 22 : far > -22) vague.push(`${s.text}: ${far.toFixed(0)} degrees`)
        return
      }
      // Added up step by step, so a U-turn keeps its side. No further than a third of the way to the turns before and after.
      const reach = Math.max(6, Math.min(24, (at[i] - at[i - 1]) / 3, (at[i + 1] - at[i]) / 3)), h = (d: number) => line.place(Math.max(0, Math.min(line.length, s.at + d))).heading
      let bend = 0
      for (let d = -reach; d < reach; d += 0.5) bend += (angleDiff(h(d + 0.5), h(d)) * 180) / Math.PI
      turns++; if (/U-turn/.test(s.text)) back++
      const tell = `${s.text}: ${bend.toFixed(0)} degrees`
      assert.ok(s.turn === 'left' ? bend > -5 : s.turn === 'right' ? bend < 5 : true, `the wrong side: ${tell}`)
      if (!(s.turn === 'left' ? bend > 15 : s.turn === 'right' ? bend < -15 : Math.abs(bend) < 60)) vague.push(tell)
    })
  }
  assert.ok(turns > 2000 && back > 5, `${turns} turns, ${back} back`); assert.ok(vague.length <= turns * 0.005, `${vague.length} of ${turns}: ${vague.join('; ')}`)
  const castro = new Router(load()).find([place(-122.441871, 37.761604), place(-122.434634, 37.76379)], 'shortest')!
  assert.ok(castro.steps.some((s) => s.text === 'U-turn to the left, back along Market Street'), castro.steps.map((s) => s.text).join('; '))
})
test('routes stay where one can ride, inside the edge of the map', { skip }, () => {
  const [w, s, e, n] = load().info.bounds
  for (const r of [...some(150, 777), ...some(150, 778, 'shortest'), ...some(150, 779, 'direct')]) for (const p of r.pts) assert.ok(p[0] > w + EDGE - 2 && p[0] < e - EDGE + 2 && p[1] > s + EDGE - 2 && p[1] < n - EDGE + 2, `${r.steps.map((x) => x.street).join(' > ')} leaves the map`)
})
test('no route makes a turn the signs forbid', { skip }, () => {
  const c = load(), bans = new Set(c.data.bans.filter((b) => b.bikes).map((b) => `${b.node}:${b.from}>${b.to}`))
  assert.ok(bans.size > 100)
  for (const mode of MODES) for (const r of some(100, 33, mode)) r.runs.forEach((run, i) => { const b = r.runs[i - 1]; if (b && b.edge !== run.edge) assert.ok(!bans.has(`${c.graph.end(c.graph.edges[b.edge], b.dir)}:${b.edge}>${run.edge}`), `banned turn onto ${c.graph.edges[run.edge].src.name}`) })
  // Church southbound to 14th: the sign says no left turn, except Muni.
  const church = place(-122.42892, 37.76774)
  assert.ok(c.data.bans.some((b) => Math.hypot(c.graph.nodes[b.node][0] - church[0], c.graph.nodes[b.node][1] - church[1]) < 25))
})
test('lower stress stays off busy streets when there is another way', { skip }, () => {
  const c = load(), g = c.graph
  // A plain search, apart from the router's own, over streets and crossings of level 2 or less.
  const router = new Router(c), bans = new Set(c.data.bans.filter((x) => x.bikes).map((x) => `${x.node}:${x.from}>${x.to}`)), key = (r: { edge: number; dir: number }) => `${r.edge}:${r.dir}`
  const quietWay = (r: Route) => {
    const last = r.runs[r.runs.length - 1].edge, first = r.runs[0].edge, seen = new Set<string>(), queue = ([1, -1] as Dir[]).filter((d) => g.bikeMay(g.edges[first], d)).map((dir) => ({ edge: first, dir }))
    for (const at of queue) {
      if (at.edge === last && at.edge !== first) return true
      const e = g.edges[at.edge], node = g.end(e, at.dir)
      if ((router.crossingOf(e, at.dir)?.level ?? 1) > 2) continue
      for (const id of g.at[node]) { const o = g.edges[id], dir: Dir = o.src.a === node ? 1 : -1, next = { edge: id, dir }; if (id === at.edge || seen.has(key(next)) || !g.bikeMay(o, dir) || bans.has(`${node}:${at.edge}>${id}`) || (id !== last && router.stressOf(o, dir).level > 2)) continue; seen.add(key(next)); queue.push(next) }
    }
    return false
  }
  let forced = 0, quiet = 0
  for (const r of some(100, 5)) {
    const middle = r.runs.slice(1, -1).some((run) => router.stressOf(g.edges[run.edge], run.dir).level >= 3)
    if (!middle) { quiet++; continue }
    forced++; assert.ok(!quietWay(r), `${r.steps.map((s) => s.street).join(' > ')} uses a busy street though a quieter way exists`)
  }
  assert.ok(quiet > 50 && forced > 0, `${quiet} quiet, ${forced} forced`)
  // Both sides of a divided street count.
  for (const name of ['Divisadero Street', 'Guerrero Street', 'Dolores Street']) { const halves = g.edges.filter((e) => e.src.name === name && e.divided); assert.ok(halves.length > 3, name); for (const e of halves) if (e.whole >= 4 && !g.bike(e, 1)) assert.ok(streetStress(g, e, 1).level >= 3, `${name} ${e.whole} lanes`) }
})
/** 300 trips between the game's named places, at least 500 m apart. The same ones every time. */
const trips = () => {
  const c = load(), router = new Router(c), chance = rng(2), places = c.streets.places, out: { line: number; calm: Route; direct: Route; shortest: Route }[] = []
  for (let n = 0; n < 300;) {
    const [a, b] = [0, 0].map(() => places[Math.floor(chance() * places.length)])
    if (Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1]) < 500) continue
    n++
    const ends = [router.aim(a.p)!.p, router.aim(b.p)!.p], [calm, direct, shortest] = MODES.map((m) => router.find(ends, m))
    assert.ok(calm && direct && shortest, `${a.name} to ${b.name}: no route`)
    out.push({ line: Math.hypot(ends[0][0] - ends[1][0], ends[0][1] - ends[1][1]), calm, direct, shortest })
  }
  return out
}
test('FRQ-2: direct is direct, and calmer than the shortest', { skip }, () => {
  const all = trips(), at = (f: (t: (typeof all)[number]) => number, share: number) => all.map(f).sort((a, b) => a - b)[Math.floor(all.length * share)], busy = (r: Route) => r.byLevel[3] + r.byLevel[4], sum = (f: (t: (typeof all)[number]) => number) => all.reduce((s, t) => s + f(t), 0)
  assert.ok(at((t) => t.direct.length / t.shortest.length, 0.9) <= DIRECT, 'within a tenth of the shortest for nine trips in ten')
  assert.ok(all.every((t) => t.direct.length <= t.shortest.length * (DIRECT + 0.03) + 15), 'and hardly more for the rest')
  assert.ok(sum((t) => busy(t.direct)) < 0.85 * sum((t) => busy(t.shortest)), 'less busy street than the shortest')
  assert.ok(sum((t) => busy(t.calm)) < sum((t) => busy(t.direct)), 'lower stress still has the least')
  // The first table of the request. These may get better, not worse.
  assert.ok(at((t) => t.shortest.length / t.line, 0.5) < 1.4 && at((t) => t.direct.length / t.line, 0.5) < 1.45 && at((t) => t.calm.length / t.line, 0.5) < 1.55)
})
test('FRQ-2: every named place can be reached from every other', { skip }, () => {
  const c = load(), router = new Router(c), hub = place(...HAIGHT)
  for (const p of c.streets.places) {
    const end = router.aim(p.p)
    assert.ok(end, `${p.name}: nowhere to ride to`)
    // There and back by way of one place joins it to all the others.
    assert.ok(router.find([hub, end.p], 'shortest'), `no way to ${p.name}`); assert.ok(router.find([end.p, hub], 'shortest'), `no way from ${p.name}`)
  }
})
test('FRQ-2: when there is no route, the game says which end is the trouble and what works', { skip }, () => {
  const c = load(), router = new Router(c), hub = place(...HAIGHT), alamo = place(-122.43465, 37.77635)
  assert.equal(router.trouble([hub, place(...END)]), null)
  const park = router.trouble([hub, alamo])!; assert.deepEqual([park.stop, park.what], [1, 'nowhere to ride']); assert.ok(router.find([hub, park.near!.p], 'calm'))
  let told = 0
  for (const e of c.graph.edges) {
    if (!e.src.bikeOk || e.inner || told > 5) continue
    const p = e.line.place(e.line.length / 2).p, from = router.trouble([p, hub]), to = router.trouble([hub, p])
    if (from) { told++; assert.equal(from.stop, 0, e.src.name); assert.ok(router.find([from.near!.p, hub], 'calm')) }
    if (to) { told++; assert.equal(to.stop, 1, e.src.name); assert.ok(router.find([hub, to.near!.p], 'calm')) }
  }
  assert.ok(told > 0)
})
test('the line keeps clear of car doors', { skip }, () => {
  const g = load().graph
  for (const e of g.edges) for (const dir of [1, -1] as const) {
    if (e.src.kind !== 'street' || !g.bikeMay(e, dir)) continue
    const at = g.rideSide(e, dir)
    for (const s of e.section.strips) if (s.kind === 'park') { const gap = at < s.from ? s.from - at : at > s.to ? at - s.to : -1; assert.ok(gap >= 1.2, `${e.src.name}: ${gap.toFixed(2)} m from parked cars`) }
  }
})
test('GPX out and in gives the same ride', { skip }, () => {
  const c = load(), router = new Router(c), r = router.find([place(...START), place(...END)], 'calm')!, text = toGpx(c, r, 'A & B <test>')
  assert.match(text, /A &amp; B &lt;test&gt;/); assert.match(text, /openstreetmap\.org\/copyright/); assert.match(text, /DataSF/); assert.ok(!/\bsafe/i.test(text))
  assert.throws(() => fromGpx(c, router, '<gpx></gpx>'), /no track/); assert.throws(() => fromGpx(c, router, '<trkpt lat="51" lon="0"/><trkpt lat="51.1" lon="0"/>'), /outside/)
  const t0 = performance.now(); assert.throws(() => fromGpx(c, router, '<trkpt '.repeat(200_000)), /no track/); assert.throws(() => fromGpx(c, router, '<!--'.repeat(200_000)), /no track/); assert.ok(performance.now() - t0 < 1000, 'a damaged file is refused quickly')
  const plain = fromGpx(c, router, text); assert.ok(Math.abs(fromGpx(c, router, text.replace(/<trkpt lat="([^"]+)" lon="([^"]+)">/g, "<gpx:trkpt lon = '$2' lat='$1'>").replace('<trkseg>', '<trkseg><!-- <trkpt lat="37.76" lon="-122.43"/> -->')).route.length - plain.route.length) < 1)
  const off: string[] = []
  let n = 0
  for (const [i, x] of [r, ...some(100, 8), ...some(60, 9, 'shortest'), ...some(40, 10, 'direct')].entries()) {
    if (x.length < 150) continue
    n++
    try { const { route, missed } = fromGpx(c, router, toGpx(c, x, 'x')); if (Math.abs(route.length - x.length) > 40 || missed > 40) off.push(`${i}: ${x.length.toFixed(0)} > ${route.length.toFixed(0)}, missed ${missed}`) } catch (e) { off.push(`${i}: ${(e as Error).message}`) }
  }
  assert.ok(n > 120); assert.ok(off.length <= n * 0.02, `${off.length} of ${n} came back different: ${off.join('; ')}`)
})
test('stress follows the published tables, and missing facts are never calm', () => {
  const bike = (type: PackBike['type']): PackBike => ({ type, parkingBarrier: false, barrier: '', year: 2020, disputed: false, date: '' })
  const score = (mph: number | null, fwd: number, back: number, b: PackBike | null, parked = false, known = true) => {
        const e = { src: { kind: 'street', fwd, back, mid: 0, busF: 0, busB: 0, lanesKnown: known, name: 'x', parkL: parked, parkR: parked }, whole: fwd + back, divided: false, speed: mph === null ? null : { mph, assumedDefault: false }, section: { strips: [] } } as unknown as Edge
    return streetStress({ bike: () => b, lanes: () => [] } as unknown as LaneGraph, e, 1)
  }
  // Mixed traffic, lanes both ways. Volumes are unknown, so the starred lower values are never given.
  for (const [mph, f, b, want] of [[25, 1, 1, 2], [25, 2, 2, 3], [25, 3, 3, 4], [30, 1, 1, 3], [30, 2, 2, 4], [35, 1, 1, 4]] as const) assert.equal(score(mph, f, b, null).level, want, `${mph} mph, ${f + b} lanes`)
  assert.equal(score(25, 1, 1, bike('shared')).level, 2, 'a marked route scores as mixed traffic')
  assert.equal(score(25, 1, 1, bike('separated')).level, 1)
  for (const [mph, f, parked, want] of [[25, 1, false, 1], [25, 2, false, 3], [35, 1, false, 3], [40, 1, false, 4], [25, 1, true, 2], [25, 2, true, 3], [35, 1, true, 3], [40, 1, true, 4]] as const) assert.equal(score(mph, f, f, bike('lane'), parked).level, want, `lane, ${mph} mph, ${f} each way, parked ${parked}`)
  // At 25 mph beside parking the table needs the width (13.5 ft or less is 3). Nobody publishes it here, so: at least 2, and say why.
  const beside = score(25, 1, 1, bike('lane'), true); assert.ok(beside.atLeast); assert.ok(beside.unknown.includes('bike lane width'))
  const gap = score(null, 1, 1, null, false, false); assert.ok(gap.atLeast); assert.ok(gap.unknown.includes('speed limit') && gap.unknown.includes('number of lanes'))
})
test('power and speed agree, and hills cost what physics says', () => {
  for (const [w, g] of [[175, 0], [175, 0.05], [250, 0.1]]) { const v = steadySpeed(w, g, 30); assert.ok(Math.abs(drag(v, g) * v - w * 0.96) < 0.5) }
  assert.ok(steadySpeed(175, 0) > 7 && steadySpeed(175, 0) < 8.5); assert.ok(steadySpeed(175, 0.18) < 1.2)
})
