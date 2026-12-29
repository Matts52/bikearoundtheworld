// Where a line for bikes goes over the paths of cars at a junction with lights, and whose cars those are.
// Only for a city whose setting is `crossHeld`: there a bikeway of its own has no light of its own, and riders cross while the cars they cross are held.
import type { Vec } from '../geo/coords.ts'
import { angleDiff, dist, Line, type Place } from '../geo/polyline.ts'
import type { Approach, Dir, Edge, Junction, LaneGraph } from './graph.ts'

/** One stretch of road that a rider crosses in one go. `from` and `to` are metres along the line, at the edges of the outer car paths. */
export interface Mouth {
  /** The same for as long as it is the same crossing. */
  id: string
  junction: Junction; from: number; to: number
  /** The arms whose cars are crossed, and their phases. More than one phase: those cars are never held together, so the line is wrong there. */
  arms: Approach[]; groups: number[]
  /** The road one crosses, which can have another name than the street those cars come from, and how many of their lanes are crossed, those for buses as well. */
  street: string; lanes: number
  /** Pushed over, so at walking pace: known for a crossing that a route tells of. */ foot?: boolean
}
/** What cars from one lane drive over: from their line, through the junction, a little way into the next street. */
interface Flow { arm: Approach; lane: number; line: Line }

/** Half the width of a car's path, and the least room between two of them for a bike to stand, metres. ASSUMED. */
const HALF = 1.5, STAND = 2.2
/** Room between the middle of the bikes' way over and a car that waits there, metres: half a bikeway of 2.5 m. ASSUMED. */
const ROOM = 1.3
/** An angle smaller than this is riding along with the cars, not crossing them. */
const ACROSS = 0.5

/** Does this end of a bikeway go by the cars it crosses, and not by a light? */
export const noLight = (g: LaneGraph, ap: Approach) => !!g.rules.crossHeld && ap.control === 'signal' && g.edges[ap.edge].src.kind === 'path' && g.junctions[ap.junction].groups > 1

/** A smooth way from the end of one lane to the start of the next. */
export function corner(a: { p: Vec; heading: number }, b: { p: Vec; heading: number }): Vec[] {
  const d = dist(a.p, b.p), pts: Vec[] = []
  const bend = Math.abs(angleDiff(b.heading, a.heading)), k = d * (bend > 0.6 ? 0.42 : 0.33)
  const c1: Vec = [a.p[0] + Math.cos(a.heading) * k, a.p[1] + Math.sin(a.heading) * k], c2: Vec = [b.p[0] - Math.cos(b.heading) * k, b.p[1] - Math.sin(b.heading) * k]
  const n = Math.max(2, Math.ceil(d / 1.5))
  for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t, f = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]; pts.push([f[0] * a.p[0] + f[1] * c1[0] + f[2] * c2[0] + f[3] * b.p[0], f[0] * a.p[1] + f[1] * c1[1] + f[2] * c2[1] + f[3] * b.p[1]]) }
  return pts
}
/** Where one can go at the end of a street, looking through the short pieces inside a junction. */
export function exits(g: LaneGraph, edge: Edge, dir: Dir, may: (e: Edge, d: Dir) => boolean, bike: boolean): { edge: Edge; dir: Dir; turn: number }[] {
  const out: { edge: Edge; dir: Dir; turn: number }[] = [], end = g.end(edge, dir), into = g.leaving(edge, end) + Math.PI
  const seen = new Set<number>([edge.id]), stack = [{ node: end, depth: 0, by: edge.id }]
  while (stack.length) {
    const { node, depth, by } = stack.pop()!
    for (const id of g.at[node]) {
      const e = g.edges[id], to: Dir = e.a === node ? 1 : -1
      if (seen.has(id) || !may(e, to) || g.banned(node, by, id, bike)) continue
      seen.add(id)
      if (e.inner && depth < 4) { stack.push({ node: g.end(e, to), depth: depth + 1, by: id }); continue }
      const turn = angleDiff(g.leaving(e, node), into)
      if (Math.abs(turn) < 2.5) out.push({ edge: e, dir: to, turn })
    }
  }
  return out
}

/** Where two lines cross at more than a small angle: metres along each. */
function cuts(a: Line, b: Line): [number, number][] {
  const out: [number, number][] = []; let x0 = Infinity, y0 = Infinity, xn = -Infinity, yn = -Infinity
  for (const q of b.pts) { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); xn = Math.max(xn, q[0]); yn = Math.max(yn, q[1]) }
  for (let i = 1; i < a.pts.length; i++) if (!(Math.max(a.pts[i - 1][0], a.pts[i][0]) < x0 || Math.min(a.pts[i - 1][0], a.pts[i][0]) > xn || Math.max(a.pts[i - 1][1], a.pts[i][1]) < y0 || Math.min(a.pts[i - 1][1], a.pts[i][1]) > yn)) for (let k = 1; k < b.pts.length; k++) {
    const p = a.pts[i - 1], q = a.pts[i], u = b.pts[k - 1], v = b.pts[k], x1 = q[0] - p[0], y1 = q[1] - p[1], x2 = v[0] - u[0], y2 = v[1] - u[1], den = x1 * y2 - y1 * x2
    if (Math.abs(den) < 1e-9) continue
    const m = ((u[0] - p[0]) * y2 - (u[1] - p[1]) * x2) / den, n = ((u[0] - p[0]) * y1 - (u[1] - p[1]) * x1) / den, l1 = Math.hypot(x1, y1), l2 = Math.hypot(x2, y2)
    if (m >= 0 && m <= 1 && n >= 0 && n <= 1 && Math.abs(den) > Math.sin(ACROSS) * l1 * l2) out.push([a.at[i - 1] + m * l1, b.at[k - 1] + n * l2])
  }
  return out
}
const laneOf = (e: Edge, dir: Dir, side: number) => { const pts = e.line.offset(side, e.trimA, Math.max(e.trimA + 0.5, e.line.length - e.trimB)); return new Line(dir === 1 ? pts : pts.reverse()) }
/** The ways that bikes take over a junction from its bikeways, each with some metres before and after. */
function bikeWays(g: LaneGraph, j: Junction): Line[] {
  return j.approaches.filter((a) => noLight(g, a) && g.bikeMay(g.edges[a.edge], a.dir)).flatMap((a) => {
    const e = g.edges[a.edge], from = laneOf(e, a.dir, g.rideSide(e, a.dir))
    return exits(g, e, a.dir, (o, d) => g.bikeMay(o, d), true).filter((t) => t.edge.src.kind === 'path').map((t) => {
      const to = laneOf(t.edge, t.dir, g.rideSide(t.edge, t.dir)), before: Vec[] = [], after: Vec[] = [], a = from.place(from.length), b = to.place(0)
      for (let s = Math.max(0, from.length - 25); s < from.length - 0.3; s += 1) before.push(from.place(s).p)
      for (let s = 1; s < Math.min(25, to.length); s += 1) after.push(to.place(s).p)
      return [new Line([...before, ...corner(a, b), ...after]), ...[[0, 0], [5, 5], [0, 10], [10, 0]].map(([m, n]) => new Line([...before.slice(0, before.length - Math.min(m, before.length - 1)), ...after.slice(Math.min(n, after.length - 1))]))] // round the corner, straight over, and cutting it short
    }).flat()
  })
}

/** Those going straight on, or all of them where a street ends here: whoever turns gives way to people on a crossing (Article 75, part I), so a turn alone holds nobody up. */
function flowsOf(g: LaneGraph, j: Junction, back: (line: Line) => number): Flow[] {
  const out: Flow[] = []
  for (const arm of j.approaches) {
    const e = g.edges[arm.edge], lanes = [...g.lanes(e, arm.dir), ...g.lanes(e, arm.dir, 'bus')]
    if (e.src.kind !== 'street' || arm.control !== 'signal' || !g.carMay(e, arm.dir)) continue
    const all = exits(g, e, arm.dir, (o, d) => g.carMay(o, d), false), on = all.filter((t) => Math.abs(t.turn) < 0.6)
    for (const [i, l] of lanes.entries()) for (const t of on.length ? on : all) {
      const next = g.lanes(t.edge, t.dir); if (!next.length) continue
      const a = laneOf(e, arm.dir, (l.from + l.to) / 2), n = next[Math.min(i, next.length - 1)], b = laneOf(t.edge, t.dir, (n.from + n.to) / 2), pts: Vec[] = []
      for (let s = Math.max(0, a.length - back(a)); s < a.length; s += 1) pts.push(a.place(s).p)
      pts.push(...corner(a.place(a.length), b.place(0)))
      for (let s = 1; s < Math.min(20, b.length); s += 1) pts.push(b.place(s).p)
      out.push({ arm, lane: i, line: new Line(pts) })
    }
  }
  return out
}

export class Mouths {
  private graph: LaneGraph
  private flows = new Map<number, Flow[]>()
  private ways = new Map<number, Line[]>()
  private known = new WeakMap<Line, Mouth[]>()
  /** Junctions where a bikeway comes to lights. Empty in a city without the setting. */
  readonly at: Junction[]
  /** All junctions with lights in such a city: who comes from a street and pushes the bike over goes by the cars they cross as well. */
  readonly lit: Junction[]
  constructor(graph: LaneGraph) { this.graph = graph; this.lit = graph.rules.crossHeld ? graph.junctions.filter((j) => j.signal && j.groups > 1) : []; this.at = this.lit.filter((j) => j.approaches.some((a) => noLight(graph, a))) }
  flowsAt(j: Junction) { let f = this.flows.get(j.id); if (!f) this.flows.set(j.id, (f = flowsOf(this.graph, j, (line) => this.back(j, line)))); return f }
  /** Metres before the end of a lane at which its cars wait: behind the place where bikes cross it, where that is before the usual line. */
  back(j: Junction, lane: Line): number {
    let back = j.marked ? 4.6 : 1.6, ways = this.ways.get(j.id)
    if (!ways) this.ways.set(j.id, (ways = this.at.includes(j) ? bikeWays(this.graph, j) : []))
    const end = lane.pts[lane.pts.length - 1], q: Place = { p: [0, 0], heading: 0 }
    for (const w of ways) for (let s = 0; s < w.length; s += 0.5) {
      const p = w.place(s, 0, q); if (dist(p.p, end) > 20 + 0.9 + ROOM) continue // no nearer than that to the stretch looked at below
      const h = lane.nearest(p.p, lane.length - 22)
      if (h.s > lane.length - 20 && h.s < lane.length - 0.1 && h.d < 0.9 + ROOM && Math.abs(Math.sin(angleDiff(h.heading, p.heading))) > Math.sin(ACROSS)) back = Math.max(back, lane.length - h.s + ROOM)
    }
    return Math.min(back, lane.length - 0.2)
  }
  /** Every such stretch on a line, in order. Only where the line comes to the junction on a bikeway: those who come by the street have the street's light. */
  on(line: Line): Mouth[] {
    let out = this.known.get(line)
    if (out) return out
    out = []
    for (const j of this.at) { const near = line.nearest(j.p); if (near.d < j.radius + 12) for (const s of this.entries(line, j)) out.push(...this.cut(line, j, s).filter((m) => !out!.some((o) => o.id === m.id && Math.abs(o.from - m.from) < 1))) }
    this.known.set(line, out.sort((a, b) => a.from - b.from))
    return out
  }
  /** Where the line leaves a bikeway for this junction, metres along it. */
  private entries(line: Line, j: Junction): number[] {
    const out: number[] = []
    for (const a of j.approaches) {
      if (!noLight(this.graph, a)) continue
      const e = this.graph.edges[a.edge], trim = a.dir === 1 ? e.trimB : e.trimA, turned = a.dir === 1 ? 0 : Math.PI
      for (let s0 = 0; s0 <= line.length;) { // a line may pass more than once
        let last = -1
        for (let back = Math.min(trim + 1, e.line.length - 1); back < Math.min(26, e.line.length) && last < 0; back += 1.5) {
          const p = e.line.place(a.dir === 1 ? e.line.length - back : back), h = line.nearest(p.p, s0)
          if (h.d < 3 && Math.cos(angleDiff(h.heading, p.heading + turned)) > 0.7) last = h.s
        }
        if (last < 0) break
        out.push(Math.max(0, last - 12)); s0 = last + 40 // cars may cross its last metres
      }
    }
    return out
  }
  /** The stretches of road from here on, until the line has left the junction. */
  cut(line: Line, j: Junction, start: number): Mouth[] {
    const hits: { s: number; f: Flow }[] = [], way: { p: Vec; s: number }[] = [], end = Math.min(line.length, start + 70), room = j.radius + 12
    let near = false
    for (const s of [start, ...line.at.filter((s) => s > start && s < end), end]) {
      const p = line.place(s).p, last = way.at(-1)
      if (last && s > last.s && line.nearest(j.p, last.s, s).d > room) { if (near) break } else near ||= last !== undefined
      way.push({ p, s })
    }
    if (way.length < 2) return []
    const path = new Line(way.map((w) => w.p)), off = way[0].s
    for (const f of this.flowsAt(j)) for (const [s] of cuts(path, f.line)) hits.push({ s: off + s, f })
    hits.sort((a, b) => a.s - b.s)
    const parts: (typeof hits)[] = []
    for (const h of hits) { const p = parts.at(-1); if (p && h.s - p.at(-1)!.s < 2 * HALF + STAND) p.push(h); else parts.push([h]) }
    return parts.map((p) => {
      const arms = [...new Set(p.map((h) => h.f.arm))], from = [...new Set(arms.map((a) => this.graph.edges[a.edge].src.name).filter(Boolean))], here = this.roads(line.place((p[0].s + p.at(-1)!.s) / 2)), names = here.some((n) => from.includes(n)) || !here.length ? from.filter((n) => !here.length || here.includes(n)) : here.slice(0, 1)
      return { id: `${j.id}:${arms.map((a) => a.edge * a.dir).sort((a, b) => a - b).join(',')}`, junction: j, from: p[0].s - HALF, to: p.at(-1)!.s + HALF, arms, groups: [...new Set(arms.map((a) => a.group))].sort(), street: names.join(', '), lanes: new Set(p.map((h) => `${h.f.arm.edge}:${h.f.arm.dir}:${h.f.lane}`)).size }
    })
  }
  /** The names of the roads that lie across here, the nearest first. */
  private roads(at: { p: Vec; heading: number }): string[] {
    return [...this.graph.around(at.p, 0)].map((e) => ({ e, h: e.line.nearest(at.p) })).filter(({ e, h }) => e.src.kind === 'street' && e.src.name && h.d < e.section.left + 2 && Math.abs(Math.sin(angleDiff(h.heading, at.heading))) > Math.sin(ACROSS)).sort((a, b) => a.h.d - b.h.d || a.e.id - b.e.id).map(({ e }) => e.src.name)
  }
  /** The arms whose cars drive over this place, for someone who is not going along with them. */
  over(p: Vec, heading: number, room: number, among: readonly Junction[] = this.at): Approach[] { const out = new Set<Approach>(); for (const j of among) this.mark(out, p, heading, room, j); return [...out] }
  /** The same at one junction, added to a set that is kept: asked for every bike at every step. */
  mark(out: Set<Approach>, p: Vec, heading: number, room: number, j: Junction) {
    if (dist(j.p, p) >= j.radius + 24) return
    for (const f of this.flowsAt(j)) if (!out.has(f.arm)) { const h = f.line.nearest(p); if (h.d < room && h.s > 0 && h.s < f.line.length && Math.abs(Math.sin(angleDiff(h.heading, heading))) > Math.sin(ACROSS)) out.add(f.arm) }
  }
}
const known = new WeakMap<LaneGraph, Mouths>()
/** Worked out when first asked for, once for a city. */
export const mouthsOf = (graph: LaneGraph) => { let m = known.get(graph); if (!m) known.set(graph, (m = new Mouths(graph))); return m }
/** The stretches of road on any line, for the router and its tests: one with two `groups` is a line that has to move. */
export const mouthsOn = (graph: LaneGraph, pts: Vec[]) => mouthsOf(graph).on(new Line(pts))
