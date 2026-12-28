// Where people walk: sidewalks, corners and crosswalks, all worked out from the lane graph.
// Sidewalk widths are INFERRED, as in section.ts. A crosswalk is taken to exist across every street at a junction, painted or not, as California law and Saskatchewan's driver's handbook have it.
import type { Vec } from '../geo/coords.ts'
import { dist, Grid, Line } from '../geo/polyline.ts'
import type { Approach, Dir, Edge, Junction, LaneGraph } from './graph.ts'

/** A crossing over the end of one street. */
export interface Crossing {
  key: string; edge: Edge; junction: Junction; group: number
  /** True where a light says when to walk. Elsewhere drivers and riders give way. */
  signal: boolean
  /** Middle of the crosswalk and half its depth, metres from where the junction starts. */
  back: number; half: number; line: Line
}
/** One stretch on foot, in one direction. */
export interface Way { key: string; kind: 'walk' | 'corner' | 'cross'; line: Line; to: string; room: number; cross: Crossing | null; edge: Edge }

const crossingKey = (edge: number, end: Dir) => `${edge}:${end}`
/** Middle and half depth of a crosswalk, back from the junction. Where nothing is painted, people cross just past the corner. */
const crosswalk = (j: Junction) => (j.marked ? { back: 2.35, half: 1.45 } : { back: 0.5, half: 0.7 })

/** One stretch both ways, each with the place it starts from. */
const ways = (kind: Way['kind'], pts: Vec[], a: string, b: string, room: number, cross: Crossing | null, edge: Edge): [string, Way][] => [
  [a, { key: `${kind[0]}${a}>${b}`, kind, line: new Line(pts), to: b, room, cross, edge }], [b, { key: `${kind[0]}${b}>${a}`, kind, line: new Line([...pts].reverse()), to: a, room, cross, edge }],
]

/** Sidewalks and corners are worked out when first asked for: a whole city of them takes seconds. What comes back never depends on what was asked for before. */
export class Walks {
  readonly crossings = new Map<string, Crossing>()
  private blocks = new Map<number, Way[]>()
  /** Corners and crosswalks of a junction, by where they start. */
  private corners = new Map<number, Map<string, Way[]>>()
  private grid = new Grid<Crossing>(30)
  private graph: LaneGraph
  constructor(graph: LaneGraph) {
    this.graph = graph
    for (const j of graph.junctions) if (j.approaches.length > 2) for (const a of j.approaches) {
      const e = graph.edges[a.edge]
      if (e.src.kind !== 'street') continue
      const p = this.corner(a, 1), q = this.corner(a, -1), key = crossingKey(a.edge, a.dir)
      const cross: Crossing = { key, edge: e, junction: j, group: a.group, signal: a.control === 'signal' && j.groups > 1, ...crosswalk(j), line: new Line([p, q]) }
      this.crossings.set(key, cross); this.grid.add(cross, Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[0], q[0]), Math.max(p[1], q[1]))
    }
  }
  /** Sidewalks along a block, both sides and both ways, for choosing where people start. */
  along(edge: number): Way[] {
    let out = this.blocks.get(edge)
    if (out) return out
    this.blocks.set(edge, (out = []))
    const e = this.graph.edges[edge]
    if (e.src.kind !== 'street' || e.inner || e.src.cls === 'service') return out
    const s0 = this.reach(e, -1), s1 = e.line.length - this.reach(e, 1)
    if (s1 - s0 < 4) return out
    for (const side of [1, -1] as const) {
      const pts = this.aside(e.line.offset(side * this.out(e, side), s0, s1, 12))
      // Looked at every 4 m: a narrow street under a bridge fits between points further apart.
      if (!this.median(e, side) && !this.onRoad(new Line(pts).offset(0, 0, undefined, 4))) out.push(...ways('walk', pts, `${e.id}:-1:${side}`, `${e.id}:1:${side}`, this.room(e, side), null, e).map(([, way]) => way))
    }
    return out
  }
  /** Where a bike path runs along the sidewalk, as on a promenade, people keep to one edge of it and leave a line to ride. ASSUMED: real ones wander. */
  private aside(pts: Vec[]): Vec[] {
    const near = pts.map((p) => { let best: { p: Vec; d: number; half: number; heading: number } | null = null; for (const o of this.graph.around(p, 4)) if (o.src.kind === 'path' && o.src.bikeOk) { const h = o.line.nearest(p); if (h.s > 0 && h.s < o.line.length && (!best || h.d < best.d)) best = { p: h.p, d: h.d, half: o.section.left, heading: h.heading } } return best })
    if (near.filter((h) => h && h.d < h.half + 1).length < 2) return pts
    const along = Math.atan2(pts[pts.length - 1][1] - pts[0][1], pts[pts.length - 1][0] - pts[0][0]), sideOf = (p: Vec, q: Vec) => Math.sign(-(p[0] - q[0]) * Math.sin(along) + (p[1] - q[1]) * Math.cos(along)) || 1
    const most = Math.sign(pts.reduce((sum, p, i) => sum + (near[i] ? sideOf(p, near[i]!.p) : 0), 0)) || 1
    for (const side of [most, -most]) {
      const out = pts.map((p, i): Vec => { const h = near[i]; if (!h || h.d >= h.half + 1) return p; const turn = Math.cos(h.heading - along) < 0 ? -side : side, r = h.half + 0.5; return [h.p[0] - Math.sin(h.heading) * turn * r, h.p[1] + Math.cos(h.heading) * turn * r] })
      if (!this.onRoad(out)) return out
    }
    return pts
  }
  /** Where one can go on foot from the end of a sidewalk. */
  leaving(node: string): Way[] {
    const [edge, end, side] = node.split(':').map(Number), ap = this.graph.approachOf(edge, end as Dir), start = `w${node}>`
    return [...this.along(edge).filter((w) => w.key.startsWith(start) && w.to === `${edge}:${-end}:${side}`), ...(ap ? this.around(this.graph.junctions[ap.junction]).get(node) ?? [] : [])]
  }
  private around(j: Junction): Map<string, Way[]> {
    let out = this.corners.get(j.id)
    if (out) return out
    this.corners.set(j.id, (out = new Map()))
    const { graph } = this, add = (...list: [string, Way][]) => { for (const [from, way] of list) { const l = out!.get(from); if (l) l.push(way); else out!.set(from, [way]) } }
    // Streets in order round the junction. Each one's left corner is the next one's right corner.
    const ends = j.approaches.filter((a) => graph.edges[a.edge].src.kind === 'street').map((a) => ({ a, e: graph.edges[a.edge], p: this.corner(a, 1), q: this.corner(a, -1), round: this.round(j, a) })).sort((x, y) => x.round - y.round || x.a.edge - y.a.edge)
    if (ends.length > 1) ends.forEach((x, i) => {
      const y = ends[(i + 1) % ends.length]
      if (dist(x.p, y.q) > 45 || this.onRoad(new Line([x.p, y.q]).offset(0, 0, undefined, 2))) return
      add(...ways('corner', [x.p, y.q], this.node(x.a, 1), this.node(y.a, -1), Math.min(this.room(x.e, 1), 1), null, x.e))
    })
    for (const x of ends) { const cross = this.crossings.get(crossingKey(x.a.edge, x.a.dir)); if (cross) add(...ways('cross', [x.p, x.q], this.node(x.a, 1), this.node(x.a, -1), cross.half - 0.3, cross, x.e)) }
    return out
  }

  /** The crossings a path goes over, wherever it comes from: how far along the path, and how sharply (1 is square on). */
  over(path: Line): { cross: Crossing; s: number; at: Vec; square: number }[] {
    const out: { cross: Crossing; s: number; at: Vec; square: number }[] = [], xs = path.pts.map((p) => p[0]), ys = path.pts.map((p) => p[1])
    for (const cross of this.grid.near(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys))) {
      const [c, d] = cross.line.pts, ex = d[0] - c[0], ey = d[1] - c[1]
      for (let i = 0; i < path.pts.length - 1; i++) {
        const a = path.pts[i], b = path.pts[i + 1], ux = b[0] - a[0], uy = b[1] - a[1], turn = ux * ey - uy * ex
        if (Math.abs(turn) < 1e-9) continue
        const t = ((c[0] - a[0]) * ey - (c[1] - a[1]) * ex) / turn, k = ((c[0] - a[0]) * uy - (c[1] - a[1]) * ux) / turn
        if (t < 0 || t > 1 || k < -1.2 / cross.line.length || k > 1 + 1.2 / cross.line.length) continue // people stand a little past the ends
        out.push({ cross, s: path.at[i] + t * (path.at[i + 1] - path.at[i]), at: [a[0] + ux * t, a[1] + uy * t], square: Math.min(1, Math.abs(turn) / (Math.hypot(ux, uy) * Math.hypot(ex, ey))) }); break
      }
    }
    return out.sort((x, y) => x.s - y.s || (x.cross.key < y.cross.key ? -1 : 1))
  }

  /** How far from the end of the line people turn the corner or cross. */
  private reach(e: Edge, end: Dir) {
    const ap = this.graph.approachOf(e.id, end), trim = end === 1 ? e.trimB : e.trimA
    if (!ap) return trim
    const j = this.graph.junctions[ap.junction]
    return j.approaches.length > 2 ? Math.min(trim + crosswalk(j).back, e.line.length / 2) : trim
  }
  /** Metres from the centre line to the middle of where people walk: near the kerb on a wide sidewalk, but clear of the poles. */
  private out(e: Edge, side: 1 | -1) { return side === 1 ? e.section.left + Math.min(2, Math.max(0.7, e.section.sidewalkL * 0.58)) : e.section.right + Math.min(2, Math.max(0.7, e.section.sidewalkR * 0.58)) }
  /** Metres either side of that line people spread over. */
  private room(e: Edge, side: 1 | -1) { return Math.min(0.75, Math.max(0.25, (side === 1 ? e.section.sidewalkL : e.section.sidewalkR) * 0.25)) }
  /** A corner, by side as seen looking out from the junction: 1 is left. */
  private corner(a: Approach, side: 1 | -1): Vec {
    const e = this.graph.edges[a.edge], own = (a.dir === 1 ? -side : side) as 1 | -1, r = this.reach(e, a.dir)
    return e.line.place(a.dir === 1 ? e.line.length - r : r, own * this.out(e, own)).p
  }
  private node(a: Approach, side: 1 | -1) { return `${a.edge}:${a.dir}:${a.dir === 1 ? -side : side}` }
  private round(j: Junction, a: Approach) {
    const e = this.graph.edges[a.edge], r = this.reach(e, a.dir), p = e.line.place(a.dir === 1 ? e.line.length - r : r).p
    return Math.atan2(p[1] - j.p[1], p[0] - j.p[0])
  }
  /** Is this the side of a divided street that faces its other half? */
  median(e: Edge, side: 1 | -1) {
    if (!e.divided) return false
    const m = e.line.place(e.line.length / 2)
    return [...this.graph.around(m.p, 35)].some((o) => { if (o === e || !o.divided || o.src.name !== e.src.name) return false; const h = o.line.nearest(m.p); if (h.d > 35 || Math.cos(h.heading - m.heading) > -0.9) return false; return Math.sign(-(h.p[0] - m.p[0]) * Math.sin(m.heading) + (h.p[1] - m.p[1]) * Math.cos(m.heading)) === side })
  }
  /** Does this way run in a road? The sidewalk drawn beside half of a divided street can lie in the other half. */
  private onRoad(pts: Vec[]) {
    return pts.some((p) => [...this.graph.around(p, 2)].some((e) => {
      if (e.src.kind === 'path' || e.src.kind === 'freeway') return false
      return e.line.nearest(p).d < e.section.left + 0.5
    }))
  }
}
const known = new WeakMap<LaneGraph, Walks>()
/** The walking network of a city, worked out once. */
export const walksOf = (graph: LaneGraph) => { let w = known.get(graph); if (!w) known.set(graph, (w = new Walks(graph))); return w }
