// Runs traffic without a screen at busy places and counts what goes wrong. For the traffic-tuning skill.
// Usage: npm run traffic:report -- [--city saskatoon] [--cars 80] [--bikes 14] [--people 90] [--minutes 8] [--seeds 1,2]
// Each place runs in a process of its own, a few at a time. The rider stands still beside the junction, on the sidewalk.
import { execFile } from 'node:child_process'
import { availableParallelism } from 'node:os'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import type { Vec } from '../src/geo/coords.ts'
import { projection } from '../src/geo/coords.ts'
import { light } from '../src/sim/signals.ts'
import { Traffic } from '../src/sim/traffic.ts'
import { HOME } from '../src/world/cities.ts'
import type { City } from '../src/world/city.ts'
import { outOfBox } from '../src/world/solid.ts'
import { load, pack as packOf, saskatoon } from '../tests/load.ts'
import { city, flag, placesOf } from './scenes.ts'

/** The packs traffic can be tried in. A city also needs its hard junctions, in scripts/scenes.ts or here. */
const PACKS: Record<string, () => City> = { [HOME]: load, saskatoon: saskatoon.load, baku: packOf('baku').load }
/** Baku's hard junctions, read off its built pack: a roundabout with lights, a cycleway beside turning traffic, two where nobody knows who must stop, and four lanes that become one. They belong in scripts/scenes.ts once Baku has its scenes there. */
const HARD: Record<string, [string, number, number][]> = {
  baku: [['Azneft, the roundabout', 49.83528, 40.36248], ['Bülbül and 28 May', 49.84332, 40.37507], ['Bülbül and Neftçilər', 49.84559, 40.37028], ['Behbudov and Hacıbəyli', 49.84738, 40.37321], ['Ələsgərov and Əliyeva, no signs known', 49.84418, 40.37669], ['İstiqlaliyyət by the Old City', 49.83469, 40.36915]],
}
const junctions = HARD[city] ?? placesOf(city).junctions, pack = PACKS[city]
if (!pack) { console.log(`tests/load.ts opens no pack for "${city}" yet, so its traffic cannot be tried.`); process.exit(1) }
const cars = Number(flag('cars', '80')), bikes = Number(flag('bikes', '14')), people = Number(flag('people', '90')), minutes = Number(flag('minutes', '8')), seeds = flag('seeds', '1,2').split(',').map(Number)

function measure(at: Vec, seed: number) {
  const { graph: g, ground } = pack(), t = new Traffic(g, seed, cars, bikes, people, ground), me = { p: at, heading: 0, v: 0 }, walkers = () => t.people?.list ?? []
  const out = { moving: 0, all: 0, touch: 0, pairs: 0, late: 0, entries: 0, laneBlocked: 0, stuck60: 0, worstWait: 0, hit: 0, onFoot: 0, crossed: 0, against: 0, longWalkWait: 0, stepMs: 0, worstMs: 0 }
  const lane = new Map<number, boolean>(), crossing = new Map<number, boolean>(), long = new Set<number>()
  t.fill(me)
  const steps = minutes * 60 * 30
  for (let i = 0; i < steps; i++) {
    const t0 = performance.now(); t.step(1 / 30, me); const ms = performance.now() - t0; out.stepMs += ms / steps; if (i > 300) out.worstMs = Math.max(out.worstMs, ms)
    for (const v of t.vehicles) {
      const on = v.leg.run !== null, ap = v.leg.approach
      if (lane.get(v.id) && !on && ap?.control === 'signal') { out.entries++; const j = g.junctions[ap.junction]; if (light(j, ap.group, t.time).light === 'red' && light(j, ap.group, t.time - 1).light === 'red') out.late++ }
      lane.set(v.id, on); out.worstWait = Math.max(out.worstWait, v.stuck); if (v.stuck > 60) long.add(v.id)
      for (const w of walkers()) if (v.v > 0.3 && Math.abs(w.p[0] - v.p[0]) < 8 && Math.abs(w.p[1] - v.p[1]) < 8 && outOfBox(w.p, 0.2, v.p, v.heading, v.len, v.width)) out.hit += 1 / 30
    }
    for (const w of walkers()) {
      const on = w.way.kind === 'cross' && w.s > 0.3, x = w.way.cross
      if (on && !crossing.get(w.id)) { out.crossed++; if (x?.signal && light(x.junction, x.group, t.time).light !== 'red') out.against++ }
      crossing.set(w.id, on); out.longWalkWait = Math.max(out.longWalkWait, w.wait)
    }
    if (i % 30) continue
    out.onFoot += walkers().length / (steps / 30)
    for (const v of t.vehicles) {
      out.all++; if (v.v > 0.3) out.moving++
      if (v.kind === 'bike' || v.leg.run || v.v > 0.1) continue
      // Stopped part way through a turn with some of the body over a bike lane.
      const over = [-0.45, -0.2, 0, 0.2, 0.45].some((k) => { const p: Vec = [v.p[0] + Math.cos(v.heading) * v.len * k, v.p[1] + Math.sin(v.heading) * v.len * k]; return [...g.around(p, 0)].some((e) => { if (e.inner) return false; const h = e.line.nearest(p); return h.s > e.trimA && h.s < e.line.length - e.trimB && e.section.strips.some((s) => s.kind === 'bike' && h.side > s.from - 0.5 && h.side < s.to + 0.5) }) })
      if (over) out.laneBlocked++
    }
    for (let a = 0; a < t.vehicles.length; a++) for (let b = a + 1; b < t.vehicles.length; b++) { const A = t.vehicles[a], B = t.vehicles[b]; if (Math.hypot(A.p[0] - B.p[0], A.p[1] - B.p[1]) > 9) continue; out.pairs++; if (outOfBox(A.p, Math.min(A.width, B.width) / 2 - 0.2, B.p, B.heading, B.len, B.width)) out.touch++ }
  }
  out.stuck60 = long.size
  return out
}

const only = flag('only', '')
if (only) {
  const [, lon, lat] = junctions[Number(only)], [x, y] = projection(pack().info.origin).toLocal(lon, lat), runs = seeds.map((s) => measure([x + 9, y + 9], s))
  console.log(JSON.stringify(Object.fromEntries(Object.keys(runs[0]).map((k) => { const v = runs.map((r) => r[k as 'all']); return [k, /worst|long|stepMs/.test(k) ? Math.max(...v) : k === 'onFoot' ? v.reduce((a, b) => a + b) / v.length : v.reduce((a, b) => a + b)] }))))
} else {
  const run = promisify(execFile), queue = junctions.map((_, i) => i), rows: Record<string, Record<string, string | number>> = {}
  const work = async () => { for (let i = queue.shift(); i !== undefined; i = queue.shift()) {
    const r = JSON.parse((await run(process.execPath, [fileURLToPath(import.meta.url), ...process.argv.slice(2), '--only', String(i)])).stdout)
    rows[junctions[i][0]] = { 'moving %': Math.round((100 * r.moving) / r.all), 'touching % of close pairs': +((100 * r.touch) / Math.max(1, r.pairs)).toFixed(2), 'late on red': `${r.late}/${r.entries}`, 'stopped over a bike lane, s': r.laneBlocked, 'stood over 60 s': r.stuck60, 'longest wait s': Math.round(r.worstWait), 'people': Math.round(r.onFoot), 'crossings': r.crossed, 'against the light': r.against, 'car touching person, s': +r.hit.toFixed(1), 'longest wait on foot s': Math.round(r.longWalkWait), 'step ms': +r.stepMs.toFixed(2), 'worst ms': +r.worstMs.toFixed(1) }
  } }
  await Promise.all(Array.from({ length: Math.max(1, Math.min(4, availableParallelism() - 2)) }, work))
  console.log(`${cars} vehicles, ${bikes} cyclists, ${people} people asked for; ${minutes} minutes each for seeds ${seeds.join(', ')}. All volumes are assumed.`)
  for (const [name] of junctions) console.log(name, JSON.stringify(rows[name]))
}
