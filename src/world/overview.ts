// The whole city seen from above, as one small file: outlines, heights and trees, rounded to a hand, and which picture lies on the ground.
// Written by pipeline/overview.ts, read by the worker behind render/far.ts. Numbers are kept column by column, low bytes before high ones, because that packs best.
import type { Vec } from '../geo/coords.ts'
import { dist, inside } from '../geo/polyline.ts'

export type Box = [west: number, south: number, east: number, north: number]
/** What a wall is, in the order the file counts them. */
export const WALLS = ['unknown', 'brick', 'brownstone', 'stone', 'concrete', 'glass', 'wood', 'plaster', 'metal', 'iron'] as const
/** Outlines are kept in quarters of a metre, or in halves in a city that reaches so far that quarters no longer fit into two bytes. Heights in tenths. */
const FINE = 4, COARSE = 2, MOST = 32767, TENTH = 10
export interface Tower { ring: Vec[]; foot: number; top: number; /** Its square of the pack, or -1 beyond the riding area. */ tile: number; wall: number; seed: number }
export interface Overview {
  /** The ground: a picture of a wide box, and a sharper one of the riding area. `wet` tells water from land over the wide one. */
  wide: Box; near: Box
  tiles: string[]
  /** Who made what is in here and when, for the credits. */
  sources: Record<string, { name: string; licence: string; taken: string; url: string; notice?: string }>
}
export interface OverviewData { head: Overview; count: number; /** Metres to one step of `x` and `y`. */ grain: number; corners: Uint8Array; x: Int16Array; y: Int16Array; foot: Int16Array; high: Int16Array; tile: Int16Array; wall: Uint8Array; seed: Uint8Array; trees: { x: Int16Array; y: Int16Array; high: Uint8Array; wide: Uint8Array } }

const split = (a: Int16Array) => { const n = a.length, b = new Uint8Array(n * 2); for (let i = 0; i < n; i++) { b[i] = a[i] & 255; b[n + i] = (a[i] >> 8) & 255 } return b }
const join = (b: Uint8Array) => { const n = b.length / 2, a = new Int16Array(n); for (let i = 0; i < n; i++) a[i] = b[i] | (b[n + i] << 8); return a }
const steps = (a: number[]) => { const out = new Int16Array(a.length); let was = 0; a.forEach((v, i) => { out[i] = v - was; was = v }); return split(out) }
/** Undone in place: every number was kept as the step from the one before. Steps wrap round, and come out right all the same. */
const sums = (a: Int16Array) => { for (let i = 1; i < a.length; i++) a[i] += a[i - 1]; return a }

export function packOverview(head: Overview, towers: Tower[], trees: { p: Vec; high: number; wide: number }[]): Uint8Array {
  const far = towers.reduce((m, t) => t.ring.reduce((n, p) => Math.max(n, Math.abs(p[0]), Math.abs(p[1])), m), 0), fine = far * FINE < MOST ? FINE : COARSE, xs: number[] = [], ys: number[] = []
  if (far * fine >= MOST) throw new Error(`a building ${Math.round(far)} m from the middle is too far for this file`)
  for (const t of towers) for (const p of t.ring) { xs.push(Math.round(p[0] * fine)); ys.push(Math.round(p[1] * fine)) }
  const bytes = (f: (t: Tower) => number) => Uint8Array.from(towers, f)
  const parts = [bytes((t) => t.ring.length), steps(xs), steps(ys), split(Int16Array.from(towers, (t) => Math.round(t.foot * TENTH))), split(Int16Array.from(towers, (t) => Math.round((t.top - t.foot) * TENTH))), split(Int16Array.from(towers, (t) => t.tile)), bytes((t) => t.wall), bytes((t) => t.seed),
    steps(trees.map((t) => Math.round(t.p[0]))), steps(trees.map((t) => Math.round(t.p[1]))), Uint8Array.from(trees, (t) => Math.min(255, t.high * 4)), Uint8Array.from(trees, (t) => Math.min(255, t.wide * 10))]
  const text = new TextEncoder().encode(JSON.stringify({ ...head, ...(fine === FINE ? {} : { fine }), parts: parts.map((p) => p.length) })), out = new Uint8Array(4 + text.length + parts.reduce((n, p) => n + p.length, 0))
  new DataView(out.buffer).setUint32(0, text.length, true); out.set(text, 4)
  let at = 4 + text.length; for (const p of parts) { out.set(p, at); at += p.length }
  return out
}
export function openOverview(data: ArrayBuffer): OverviewData {
  const long = new DataView(data).getUint32(0, true), { parts, fine = FINE, ...head } = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, long))) as Overview & { parts: number[]; fine?: number }
  let at = 4 + long
  const [corners, x, y, foot, high, tile, wall, seed, tx, ty, th, tw] = parts.map((n) => { const p = new Uint8Array(data, at, n); at += n; return p })
  return { head, count: corners.length, grain: 1 / fine, corners, x: sums(join(x)), y: sums(join(y)), foot: join(foot), high: join(high), tile: join(tile), wall, seed, trees: { x: sums(join(tx)), y: sums(join(ty)), high: th, wide: tw } }
}
export const FROM_TENTH = 1 / TENTH
/** How far a corner may lie outside the outline it came from: they are rounded and thinned in the file. */
const OFF = 2.5
/** The numbers of the blocks that stand inside one of these outlines, whole or as an upper part: a model of their own stands there, and the plain blocks are left out. */
export function filling(city: OverviewData, outlines: Vec[][]): Set<number> {
  const out = new Set<number>(), all = outlines.map((ring) => { const x = ring.map((p) => p[0]), y = ring.map((p) => p[1]); return { ring, w: Math.min(...x) - OFF, s: Math.min(...y) - OFF, e: Math.max(...x) + OFF, n: Math.max(...y) + OFF } }); if (!all.length) return out
  const close = (p: Vec, ring: Vec[]) => inside(p, ring) || ring.some((a, i) => { const b = ring[(i + 1) % ring.length], L = dist(a, b) || 1, t = Math.min(1, Math.max(0, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / (L * L))); return dist(p, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]) < OFF })
  for (let b = 0, from = 0; b < city.count; from += city.corners[b++]) {
    const at = (i: number): Vec => [city.x[from + i] * city.grain, city.y[from + i] * city.grain], first = at(0)
    if (all.some((q) => first[0] > q.w && first[0] < q.e && first[1] > q.s && first[1] < q.n && Array.from({ length: city.corners[b] }, (_, i) => at(i)).every((p) => close(p, q.ring)))) out.add(b)
  }
  return out
}
