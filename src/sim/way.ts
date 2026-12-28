// Ways along the streets for a rider that rides by itself: behind the title, and in the scripts that measure. The player goes where they like, and is never given one.
import type { Vec } from '../geo/coords.ts'
import { angleDiff, clamp, dist } from '../geo/polyline.ts'
import { rng } from '../geo/random.ts'
import { onMap } from '../world/area.ts'
import type { City } from '../world/city.ts'
import type { Dir, Edge, LaneGraph } from '../world/graph.ts'

/** Riders are held this far inside the edge of the map, metres. */
export const EDGE = 5
export interface Snap { edge: Edge; s: number; p: Vec }
/** `z0`: height of the street it starts on, which may be a bridge. `runs`: the streets it takes. */
export interface Way { pts: Vec[]; z0: number; runs: { edge: Edge; dir: Dir }[] }
interface Run { edge: Edge; dir: Dir; from: number; to: number }

/** The nearest street or path to ride on, on the same level as height `z` if given: not the path under the bridge one is on. */
export function snap({ graph, ground, info }: City, p: Vec, z = NaN): Snap | null {
  for (const r of [15, 40, 80, 250]) {
    let best: Snap | null = null, near = r
    for (const e of graph.around(p, r)) {
      if (!e.src.bikeOk || (e.inner && e.line.length < 12)) continue
      const h = e.line.nearest(p)
      if (h.d < near && onMap(info, h.p, EDGE) && ground.level(e.id, h.p, z)) { near = h.d; best = { edge: e, s: clamp(h.s, 1, Math.max(1, e.line.length - 1)), p: h.p } }
    }
    if (best) return best
  }
  return null
}
/** Where one can go at the end of a street, not turning back unless there is no other way. */
function onward(g: LaneGraph, e: Edge, dir: Dir): { edge: Edge; dir: Dir; turn: number }[] {
  const node = g.end(e, dir), into = g.leaving(e, node) + Math.PI
  return g.at[node].flatMap((id) => {
    const o = g.edges[id], way: Dir = o.a === node ? 1 : -1
    return o === e || !g.bikeMay(o, way) || g.banned(node, e.id, o.id, true) ? [] : [{ edge: o, dir: way, turn: angleDiff(g.leaving(o, node), into) }]
  })
}
/** Metres as they feel: a bikeway draws a rider, a wide road without one does not. */
const feels = (g: LaneGraph, e: Edge, dir: Dir) => e.line.length * (e.src.kind === 'path' || g.bike(e, dir) ? 0.8 : /trunk|primary|secondary/.test(e.src.cls) ? 1.8 : 1)

/** The line along some streets: on the side where a rider belongs, and round the corners in a curve. */
function drawn(city: City, runs: Run[]): Way | null {
  const g = city.graph, pts: Vec[] = []
  let from = NaN
  for (const { edge: e, dir, from: s0, to: s1 } of runs) {
    // The short pieces inside a junction have no lanes of their own: the curve goes over them.
    if (e.inner && e.line.length < 25 && runs.length > 1) continue
    const lo = Math.max(Math.min(s0, s1), Math.min(e.trimA, e.line.length * 0.4)), hi = Math.min(Math.max(s0, s1), e.line.length - Math.min(e.trimB, e.line.length * 0.4))
    if (hi - lo < 0.5) continue
    const piece = e.line.offset(g.rideSide(e, dir), lo, hi, 2)
    if (dir === -1) piece.reverse()
    if (pts.length && piece.length > 1) {
      const out = Math.atan2(piece[1][1] - piece[0][1], piece[1][0] - piece[0][0]), turn = angleDiff(out, from), short = (p: Vec, q: Vec, h: number) => (q[0] - p[0]) * Math.cos(h) + (q[1] - p[1]) * Math.sin(h) < 0.3
      // Two lines can overlap at a corner: cut both back, so that nobody has to turn round for a metre.
      if (Math.abs(turn) < 2.4) for (let i = 0; i < 6; i++) {
        if (pts.length > 2 && short(pts.at(-1)!, piece[0], from)) pts.pop()
        if (piece.length > 2 && short(pts.at(-1)!, piece[0], out)) piece.shift()
      }
      const a = pts.at(-1)!, b = piece[0], gap = dist(a, b)
      // Where the two lines would meet is what the curve leans to. Nearly in line, or behind, there is no such place.
      const t = ((b[0] - a[0]) * Math.sin(out) - (b[1] - a[1]) * Math.cos(out)) / Math.sin(turn || 1)
      const c: Vec = Math.abs(turn) > 0.3 && Math.abs(turn) < 2.8 && t > 0 && t < gap * 2 ? [a[0] + Math.cos(from) * t, a[1] + Math.sin(from) * t] : [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
      const n = Math.ceil(gap / 1.5)
      for (let k = 1; k < n; k++) { const u = k / n, v = 1 - u; pts.push([v * v * a[0] + 2 * u * v * c[0] + u * u * b[0], v * v * a[1] + 2 * u * v * c[1] + u * u * b[1]]) }
    }
    pts.push(...piece)
    const [y, z] = piece.slice(-2)
    if (z) from = Math.atan2(z[1] - y[1], z[0] - y[0])
  }
  return pts.length > 1 ? { pts, z0: city.ground.on(runs[0].edge.id, pts[0]), runs } : null
}

/** A short way through some places. Null where the streets do not join them. */
export function wayThrough(city: City, stops: Vec[], z?: number): Way | null {
  const at = stops.map((p, i) => snap(city, p, i ? undefined : z)), runs: Run[] = []
  for (let i = 1; i < at.length; i++) {
    const a = at[i - 1], b = at[i], leg = a && b && between(city, a, b)
    if (!leg) return null
    runs.push(...leg)
  }
  // A stop half way along a street cuts it in two: one piece again.
  const whole = runs.reduce<Run[]>((all, r) => { const was = all.at(-1); if (was && was.edge === r.edge && was.dir === r.dir) was.to = r.to; else all.push({ ...r }); return all }, [])
  return drawn(city, whole)
}
function between({ graph: g }: City, a: Snap, b: Snap): Run[] | null {
  const key = (e: Edge, dir: Dir) => e.id * 2 + (dir === 1 ? 0 : 1), last = (e: Edge, dir: Dir) => (dir === 1 ? e.line.length : 0), first = (e: Edge, dir: Dir) => (dir === 1 ? 0 : e.line.length)
  if (a.edge === b.edge) { const dir: Dir = b.s >= a.s ? 1 : -1; if (g.bikeMay(a.edge, dir)) return [{ edge: a.edge, dir, from: a.s, to: b.s }] }
  interface Step { edge: Edge; dir: Dir; cost: number; back: Step | null }
  const done = new Set<number>(), heap: Step[] = []
  const push = (s: Step) => { let i = heap.push(s) - 1; for (let up; i > 0 && heap[(up = (i - 1) >> 1)].cost > s.cost; i = up) { heap[i] = heap[up]; heap[up] = s } }
  const pop = () => {
    const top = heap[0], end = heap.pop()!
    if (!heap.length) return top
    let i = 0
    for (;;) { let k = 2 * i + 1; if (k >= heap.length) break; if (k + 1 < heap.length && heap[k + 1].cost < heap[k].cost) k++; if (heap[k].cost >= end.cost) break; heap[i] = heap[k]; i = k }
    heap[i] = end
    return top
  }
  for (const dir of [1, -1] as Dir[]) if (g.bikeMay(a.edge, dir)) push({ edge: a.edge, dir, cost: Math.abs(last(a.edge, dir) - a.s), back: null })
  while (heap.length) {
    const at = pop(), k = key(at.edge, at.dir)
    if (at.back && at.edge === b.edge) {
      const steps: Step[] = []; for (let s: Step | null = at; s; s = s.back) steps.unshift(s)
      return steps.map((s, i) => ({ edge: s.edge, dir: s.dir, from: i ? first(s.edge, s.dir) : a.s, to: i < steps.length - 1 ? last(s.edge, s.dir) : b.s }))
    }
    if (done.has(k)) continue
    done.add(k)
    for (const o of onward(g, at.edge, at.dir)) if (!done.has(key(o.edge, o.dir))) push({ edge: o.edge, dir: o.dir, cost: at.cost + feels(g, o.edge, o.dir) + Math.abs(o.turn) * 6, back: at })
  }
  return null
}

/** Rides on from a place for about so many metres, taking what comes. The same seed takes the same way. */
export function wander(city: City, from: Vec, heading: number, seed: number, metres = 2500, z?: number): Way | null {
  const g = city.graph, start = snap(city, from, z), chance = rng(seed)
  if (!start) return null
  const along = Math.cos(start.edge.line.place(start.s).heading - heading) > 0 ? 1 : -1
  let edge = start.edge, dir: Dir = g.bikeMay(edge, along) ? along : along === 1 ? -1 : 1, s = start.s, length = 0
  const runs: Run[] = [], been = new Map<number, number>()
  while (length < metres && runs.length < 400) {
    const to = dir === 1 ? edge.line.length : 0
    runs.push({ edge, dir, from: s, to }); length += Math.abs(to - s); been.set(edge.id, (been.get(edge.id) ?? 0) + 1)
    const ways = onward(g, edge, dir).filter((o) => onMap(city.info, g.nodes[g.end(o.edge, o.dir)], 60) && o.edge.src.cls !== 'service')
    if (!ways.length) break
    // Mostly straight on, rarely where it has been, and not into a street that leads nowhere.
    const liking = ways.map((o) => (Math.cos(o.turn) + 1.15) ** 2 * (o.edge.line.length / feels(g, o.edge, o.dir)) * 0.1 ** (been.get(o.edge.id) ?? 0) * (onward(g, o.edge, o.dir).length ? 1 : 0.001))
    let pick = chance() * liking.reduce((a, b) => a + b, 0), i = 0
    while (i < ways.length - 1 && (pick -= liking[i]) > 0) i++
    ;({ edge, dir } = ways[i]); s = dir === 1 ? 0 : edge.line.length
  }
  return drawn(city, runs)
}
