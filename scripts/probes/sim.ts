// What does a step of traffic and people cost, and which part makes the slow ones? A rider is carried from the Mission to the ocean for four minutes.
// Times are this thread's own processor time, so a busy machine does not look like a slow step. Collections of memory are counted beside them.
// Usage: node scripts/probes/sim.ts
import { readFileSync } from 'node:fs'
import { PerformanceObserver } from 'node:perf_hooks'
import { gunzipSync } from 'node:zlib'
import { projection } from '../../src/geo/coords.ts'
import { Line } from '../../src/geo/polyline.ts'
import { Router } from '../../src/route/router.ts'
import { newBike } from '../../src/sim/bike.ts'
import { People } from '../../src/sim/people.ts'
import { Traffic } from '../../src/sim/traffic.ts'
import { openCity } from '../../src/world/city.ts'

const DIR = new URL('../../data/packs/sf-wiggle/', import.meta.url)
const json = (n: string) => { const b = readFileSync(new URL(n, DIR)); return JSON.parse((b[0] === 0x1f && b[1] === 0x8b ? gunzipSync(b) : b).toString()) }
const bin = (n: string) => { let b = readFileSync(new URL(n, DIR)); if (b[0] === 0x1f && b[1] === 0x8b) b = gunzipSync(b); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer }
const info = json('pack.json'), city = openCity(info, json('streets.json'), json('city.json'), bin('ground.bin'), bin('far.bin')), geo = projection(info.origin)
const cpu = () => { const u = process.threadCpuUsage(); return (u.user + u.system) / 1000 }
let collections = 0, large = 0, collecting = 0
new PerformanceObserver((l) => { for (const e of l.getEntries()) { collections++; collecting += e.duration; if ((e as unknown as { detail?: { kind?: number } }).detail?.kind !== 1) large++ } }).observe({ entryTypes: ['gc'] })

// Each part of a step adds its time here. Reading the clock costs a little, so the middle step reads higher than it is: compare parts and look at the slowest.
const spent: Record<string, number> = {}
const wrap = (proto: object, name: string, label = name) => { const p = proto as Record<string, (...a: unknown[]) => unknown>, f = p[name]; p[name] = function (this: unknown, ...a: unknown[]) { const t = cpu(); try { return f.apply(this, a) } finally { spent[label] = (spent[label] ?? 0) + cpu() - t } } }
for (const n of ['refreshStarts', 'fade', 'thin', 'meet', 'coming', 'spawn', 'decide', 'move']) wrap(Traffic.prototype, n)
wrap(People.prototype, 'step', 'people.step')

const router = new Router(city), route = router.find([geo.toLocal(-122.42178, 37.7646), geo.toLocal(-122.5085, 37.7655)], 'calm')!, line = new Line(route.pts)
for (const [label, cars, bikes, people, speed] of [['normal, 6 m/s', 80, 14, 90, 6], ['heavy, 6 m/s', 140, 22, 160, 6], ['normal, 11 m/s', 80, 14, 90, 11]] as const) {
  const q0 = line.place(2), bike = newBike(q0.p, q0.heading, city.ground.height(q0.p[0], q0.p[1])); bike.v = speed
  const traffic = new Traffic(city.graph, 1, cars, bikes, people, city.ground); traffic.fill(bike); for (let i = 0; i < 90; i++) traffic.step(1 / 30, { ...bike, v: 0 })
  const rows: { ms: number; wall: number; parts: Record<string, number>; i: number }[] = [], N = 30 * 240
  collections = large = collecting = 0
  for (let i = 0, s = 2; i < N; i++) {
    s = Math.min(line.length - 5, s + speed / 30); const q = line.place(s); bike.p = q.p; bike.heading = q.heading
    for (const k of Object.keys(spent)) delete spent[k]
    const a = cpu(), w = performance.now(); traffic.step(1 / 30, bike); rows.push({ ms: cpu() - a, wall: performance.now() - w, parts: { ...spent }, i })
  }
  await new Promise((ok) => setTimeout(ok, 50))
  const sorted = rows.slice().sort((a, b) => a.ms - b.ms), share = (q: number) => sorted[Math.floor(sorted.length * q)].ms.toFixed(2), over = (ms: number) => rows.filter((r) => r.ms > ms).length
  console.log(`\n${label}: ${N} steps, middle ${share(0.5)}, 99th percentile ${share(0.99)}, worst ${sorted.at(-1)!.ms.toFixed(1)} ms. Over 4 ms: ${over(4)}, over 8 ms: ${over(8)}, over 16 ms: ${over(16)}`)
  console.log(`memory collected ${collections} times (${large} of them large), ${collecting.toFixed(0)} ms in all`)
  const total: Record<string, number> = {}; for (const r of rows) for (const [k, v] of Object.entries(r.parts)) total[k] = (total[k] ?? 0) + v
  const all = rows.reduce((a, r) => a + r.ms, 0)
  console.log('share of step time:', Object.entries(total).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${((100 * v) / all).toFixed(0)}%`).join(', '))
  console.log('slowest steps: processor ms, clock ms, then the largest parts')
  for (const r of sorted.slice(-8).reverse()) console.log('  ', r.ms.toFixed(1).padStart(6), r.wall.toFixed(1).padStart(6), `step ${r.i}:`, Object.entries(r.parts).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', '))
}
