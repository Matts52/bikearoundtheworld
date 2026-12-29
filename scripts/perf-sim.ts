// What one step of traffic and people costs, outside the browser. About 25 seconds. Tests one thing: the time and the garbage of `Traffic.step`.
// Usage: npm run perf:sim -- [--city new-york] [--seconds 120] [--src <folder of an older src>] [--parts]
// A rider is carried through the streets of a city, straight on where they can, among normal and then heavy traffic.
// Times are this thread's own processor time, so a busy machine does not look like a slow step. The clock is only read here, never in src/sim.
// `print` is a number made from where everybody was: two builds with the same print moved everybody the same way.
// --parts also times the parts of a step, which costs a little itself: use it to find a cause, not to quote.
import { readFileSync } from 'node:fs'
import { cpus, loadavg } from 'node:os'
import { resolve } from 'node:path'
import { PerformanceObserver } from 'node:perf_hooks'
import { pathToFileURL } from 'node:url'
import { gunzipSync } from 'node:zlib'
import type { Dir, Edge, LaneGraph } from '../src/world/graph.ts'
import { flag, has } from './scenes.ts'

/** From docs/prd/02-quality.md: the worst step at normal traffic, milliseconds. */
const BUDGET = 4
const only = flag('city'), seconds = Number(flag('seconds', '120')), src = resolve(flag('src', 'src'))
const use = async <T>(file: string): Promise<T> => import(pathToFileURL(`${src}/${file}`).href) as Promise<T>
const { Traffic } = await use<typeof import('../src/sim/traffic.ts')>('sim/traffic.ts'), { People } = await use<typeof import('../src/sim/people.ts')>('sim/people.ts')
const { openCity } = await use<typeof import('../src/world/city.ts')>('world/city.ts'), { exits } = await use<typeof import('../src/world/mouths.ts')>('world/mouths.ts'), { projection } = await use<typeof import('../src/geo/coords.ts')>('geo/coords.ts')
const { Line } = await use<typeof import('../src/geo/polyline.ts')>('geo/polyline.ts')

/** Where the rider sets off, and the CROWD of src/app/game.ts. */
const STARTS: Record<string, [number, number]> = { 'sf-wiggle': [-122.42178, 37.7646], 'new-york': [-73.9907, 40.7235], saskatoon: [-106.6566, 52.1193], baku: [49.83778, 40.37227] }
const LEVELS = { normal: [80, 14, 90], heavy: [140, 22, 160] } as const, SPEED = 7
const cities = only ? [only] : ['sf-wiggle', 'new-york']

const cpu = () => { const u = process.threadCpuUsage(); return (u.user + u.system) / 1000 }
let collections = 0, collecting = 0
new PerformanceObserver((l) => { for (const e of l.getEntries()) { collections++; collecting += e.duration } }).observe({ entryTypes: ['gc'] })
const spent: Record<string, number> = {}
if (has('parts')) {
  const wrap = (proto: object, name: string) => { const p = proto as Record<string, (...a: unknown[]) => unknown>, f = p[name]; if (f) p[name] = function (this: unknown, ...a: unknown[]) { const t = cpu(); try { return f.apply(this, a) } finally { spent[name] = (spent[name] ?? 0) + cpu() - t } } }
  for (const n of ['refreshStarts', 'thin', 'meet', 'coming', 'spawn', 'decide', 'move', 'find', 'queue', 'cross']) wrap(Traffic.prototype, n)
  for (const n of ['step']) { const f = People.prototype.step; People.prototype[n as 'step'] = function (...a) { const t = cpu(); f.apply(this, a); spent.people = (spent.people ?? 0) + cpu() - t } }
}

/** A way through the city: straight on where possible, preferring streets not yet ridden. */
function wander(g: LaneGraph, from: [number, number], metres: number) {
  const hit = g.locate(from, 0, (e) => e.src.kind === 'street' && !e.inner)!, been = new Map<number, number>(), pts = []
  let edge: Edge = hit.edge, dir: Dir = 1, length = 0
  while (length < metres) {
    const l = edge.line.pts; pts.push(...(dir === 1 ? l : [...l].reverse())); length += edge.line.length; been.set(edge.id, (been.get(edge.id) ?? 0) + 1)
    const on: { edge: Edge; dir: Dir } | undefined = exits(g, edge, dir, () => true, false).sort((a, b) => (been.get(a.edge.id) ?? 0) * 3 + Math.abs(a.turn) - (been.get(b.edge.id) ?? 0) * 3 - Math.abs(b.turn))[0]
    if (on) { edge = on.edge; dir = on.dir } else dir = -dir as Dir
  }
  return new Line(pts)
}
const rows: Record<string, unknown>[] = []
let over = false
for (const id of cities) {
  const dir = `data/packs/${id}/`, plain = (n: string) => { const b = readFileSync(dir + n); return b[0] === 0x1f && b[1] === 0x8b ? gunzipSync(b) : b }, json = (n: string) => JSON.parse(plain(n).toString()), bin = (n: string) => { const b = plain(n); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer }
  const info = json('pack.json'), city = openCity(info, json('streets.json'), json('city.json'), bin('ground.bin'), bin('far.bin')), line = wander(city.graph, projection(info.origin).toLocal(...(STARTS[id] ?? info.origin)), seconds * SPEED + 50)
  for (const [level, [cars, bikes, people]] of Object.entries(LEVELS)) {
    const q0 = line.place(0), me = { p: q0.p, heading: q0.heading, v: SPEED, z: city.ground.height(...q0.p) }, t = new Traffic(city.graph, 1, cars, bikes, people, city.ground)
    t.fill(me); for (let i = 0; i < 90; i++) t.step(1 / 30, me)
    for (const k of Object.keys(spent)) delete spent[k]
    const ms: number[] = [], n = seconds * 30
    let print = 0, made = 0, heap = process.memoryUsage().heapUsed
    collections = collecting = 0
    for (let i = 0; i < n; i++) {
      const q = line.place((i * SPEED) / 30); me.p = q.p; me.heading = q.heading; me.z = city.ground.height(q.p[0], q.p[1], me.z)
      const a = cpu(); t.step(1 / 30, me); ms.push(cpu() - a)
      if (i % 5 === 0) { const h = process.memoryUsage().heapUsed; if (h > heap) made += h - heap; heap = h }
      if (i % 30 === 0) for (const o of [...t.vehicles, ...t.people.list]) print = (Math.imul(print, 31) + Math.round(o.p[0] * 1e4) + Math.round(o.p[1] * 1e4) * 7) | 0
    }
    await new Promise((ok) => setTimeout(ok, 20))
    const s = ms.slice().sort((a, b) => a - b), at = (x: number) => +s[Math.min(n - 1, Math.floor(n * x))].toFixed(2), worst = at(1)
    if (level === 'normal' && worst > BUDGET) over = true
    rows.push({ city: id, traffic: level, 'middle ms': at(0.5), 'p99 ms': at(0.99), 'worst ms': worst, [`over ${BUDGET}`]: ms.filter((x) => x > BUDGET).length, 'garbage KB a step': Math.round(made / n / 1000), collections, 'collecting ms': Math.round(collecting), print: (print >>> 0).toString(36) })
    if (has('parts')) { const all = ms.reduce((a, b) => a + b); console.log(id, level, Object.entries(spent).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${((100 * v) / all).toFixed(0)}%`).join(', '), '| slowest steps', ms.map((x, i) => [x, i]).sort((a, b) => b[0] - a[0]).slice(0, 5).map(([x, i]) => `${i}: ${x.toFixed(1)}`).join(', ')) }
  }
}
console.log(JSON.stringify({ src, machine: cpus()[0].model, load: +loadavg()[0].toFixed(1), seconds, speed: SPEED })); console.table(rows)
console.log(over ? `OVER the budget of ${BUDGET} ms for a step at normal traffic.` : `Within the budget of ${BUDGET} ms for a step at normal traffic.`)
process.exit(over ? 1 : 0)
