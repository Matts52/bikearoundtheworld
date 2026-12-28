// Rides as a phone records them: points that wander, and long waits. None may stop the page, give a length that is no number, or add riding that never was.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import type { Vec } from '../src/geo/coords.ts'
import { settled } from '../src/route/match.ts'
import { Router } from '../src/route/router.ts'
import { CITIES } from '../src/world/cities.ts'
import { pack } from './load.ts'
import { made } from './made-city.ts'

const LIMIT = 40_000 // a second or two, or a few times that on a busy machine
const child = (...args: string[]) => { const r = spawnSync(process.execPath, [fileURLToPath(new URL('recorded-child.ts', import.meta.url)), ...args], { timeout: LIMIT, killSignal: 'SIGKILL', encoding: 'utf8' }); assert.equal(r.signal, null, `${args.join(' ')}: no end after ${LIMIT / 1000} s`); assert.equal(r.status, 0, r.stderr); return JSON.parse(r.stdout) }
for (const { id, name } of CITIES) {
  const { skip } = pack(id)
  test(`${name}: a small recorded ride that once gave a line without an end is read, and has a length`, { skip }, () => {
    const { length, bad, NaNs } = child(id, 'kept'); assert.ok(length > 50 && length < 3000, `${length}`); assert.equal(bad, 0); assert.equal(NaNs, 0, 'in the file written from it')
  })
  test(`${name}: recorded rides with waits of three minutes come back as long as they were`, { skip }, () => {
    const { rides, off } = child(id, 'waits'); assert.ok(rides >= 6, `${rides}`); assert.deepEqual(off, [])
  })
}
test('a line that comes back to the place where it was cut has no two equal points, and every number is one', () => {
  const c = made([{ pts: [[-200, 0], [0, 0]], kmh: 30 }, { pts: [[0, 0], [0, 200]], kmh: 30 }, { pts: [[0, 0], [200, 0]], kmh: 30 }]), run = (edge: number, s0: number, s1: number) => ({ edge, dir: s1 < s0 ? -1 as const : 1 as const, s0, s1 })
  const r = new Router(c).describe([[run(0, 100, 200)], [run(0, 200, 195)], [run(0, 195, 194.5)], [run(0, 194.5, 200), run(1, 0, 100)]], 'shortest', [])!
  assert.ok(r.length > 150 && r.length < 250, `${r.length}`); assert.ok(r.pts.flat().every(Number.isFinite)); r.pts.forEach((p, i) => assert.ok(!i || Math.hypot(p[0] - r.pts[i - 1][0], p[1] - r.pts[i - 1][1]) > 0, `${i}`))
})
test('a wait becomes one point, and neither turning round, nor a curve, nor slow riding does', () => {
  const go = (from: Vec, to: Vec, step: number): Vec[] => { const n = Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) / step); return Array.from({ length: n }, (_, i) => [from[0] + ((to[0] - from[0]) * i) / n, from[1] + ((to[1] - from[1]) * i) / n]) }
  const wait: Vec[] = Array.from({ length: 120 }, (_, i) => [100 + 3 * Math.cos(i * 0.3), 3 * Math.sin(i * 0.3)]), all = settled([...go([0, 0], [100, 0], 5), ...wait, ...go([100, 0], [200, 0], 5)])
  assert.ok(all.length < 45, `${all.length}`); assert.equal(all.filter((p) => Math.abs(p[0] - 100) < 4).length, 1); const long = all.reduce((m, p, i) => (i ? m + Math.hypot(p[0] - all[i - 1][0], p[1] - all[i - 1][1]) : 0), 0); assert.ok(Math.abs(long - 200) < 8, `${long}`)
  const back = [...go([0, 0], [100, 0], 1), ...go([100, 0], [100, 4], 1), ...go([100, 4], [0, 4], 1)], round: Vec[] = Array.from({ length: 200 }, (_, i) => [15 * Math.cos(i / 15), 15 * Math.sin(i / 15)])
  for (const track of [back, round, go([0, 0], [300, 0], 0.7), []]) assert.deepEqual(settled(track), track)
})
