// Heights of bridges, from a survey of the ground and a survey of whatever stands on it. Shared by the cities that have both.
import { clamp } from '../src/geo/polyline.ts'
import type { Edge, LaneGraph } from '../src/world/graph.ts'
import { cm, type Height, type Records } from './frame.ts'

/** `roof` is NaN where the survey saw nothing. `reachAll`: a bridge longer than twice this many metres is no single curve, so each place on it is fitted to the stretch this far each way, and to its lowest readings: trusses, cables and trains can only add to it. */
export function bridges(surface: Height, roof: Height, reachAll = Infinity): Required<Pick<Records, 'road' | 'decks'>> {
  // ---------- Beside a bridge the bare-earth model also cuts away the solid end that the street stands on, so take the road's own height there.
  /** A footbridge over a ditch: a straight line between its ends will do, and trees hide it from above. */
  const small = (graph: LaneGraph, e: Edge) => { const q = e.line.place(e.line.length / 2).p; return e.src.kind === 'path' && e.line.length < 25 && ![...graph.near(q[0], q[1], q[0], q[1])].some((o) => o.src.kind === 'street' && o.src.bridge && o.line.nearest(q).d < 16) }
  const road: Records['road'] = (graph) => {
    const long = (id: number) => graph.edges[id].src.bridge && !small(graph, graph.edges[id])
    const from = graph.at.map((ids) => (ids.some(long) && ids.some((id) => !graph.edges[id].src.bridge) ? 0 : Infinity)), NEAR = 45
    for (let round = 0; round < 8; round++) for (const e of graph.edges) if (!e.src.bridge) { from[e.b] = Math.min(from[e.b], from[e.a] + e.line.length); from[e.a] = Math.min(from[e.a], from[e.b] + e.line.length) }
    // The survey also keeps some bridges as ground, so a street below one climbs over it. There, no higher than a straight line from one side to the other.
    const under = new Map<number, [number, number][]>()
    for (const e of graph.edges) if (!e.src.bridge && e.src.kind !== 'freeway') {
      const spans: [number, number][] = [], L = e.line.length
      for (let s = 0; s <= L; s += 2) {
        const q = e.line.place(s)
        if (![...graph.near(q.p[0] - 8, q.p[1] - 8, q.p[0] + 8, q.p[1] + 8)].some((o) => { const h = o.src.bridge && ![o.a, o.b].some((n) => n === e.a || n === e.b) && o.line.nearest(q.p); return h && h.d < o.section.left + 8 && Math.abs(Math.sin(h.heading - q.heading)) > 0.4 })) continue
        const last = spans[spans.length - 1]
        if (last && s - last[1] < 14) last[1] = Math.min(L, s + 2); else spans.push([Math.max(0, s - 2), Math.min(L, s + 2)])
      }
      if (spans.length) under.set(e.id, spans)
    }
    return (e, s) => {
      const h = height(e, s), span = under.get(e.id)?.find(([a, b]) => s > a && s < b)
      if (!span) return h
      const [a, b] = span, za = height(e, a), zb = height(e, b)
      return Math.min(h, za + ((zb - za) * (s - a)) / (b - a))
    }
    /** The ground, or by a bridge over a trench the ground a little further on: the survey's edge of the trench is not as sharp as the real one. */
    function filled(e: Edge, s: number) {
      let z = surface(...e.line.place(s).p)
      if (reachAll < Infinity && Math.min(from[e.a] + s, from[e.b] + e.line.length - s) <= NEAR) for (let d = 5; d <= 30; d += 5) for (const at of [s - d, s + d]) if (at >= 0 && at <= e.line.length) z = Math.max(z, surface(...e.line.place(at).p) - d * 0.08)
      return z
    }
    function height(e: Edge, s: number) {
      const p = e.line.place(s).p, low = e.src.bridge ? surface(...p) : filled(e, s)
      if (e.src.bridge || Math.min(from[e.a] + s, from[e.b] + e.line.length - s) > NEAR) return low
      // Trees hang over the walkways, so beside a street they take the street's height.
      const street = e.src.kind === 'path' ? [...graph.near(p[0], p[1], p[0], p[1])].filter((o) => o.src.kind === 'street' && !o.src.bridge && o.line.nearest(p).d < 12)[0] : undefined
      if (street) return lift(street, street.line.nearest(p).s)
      return lift(e, s)
    }
    function lift(e: Edge, s: number) {
      const low = filled(e, s), reach = Math.min(1.8, e.section.left - 0.3), z = [-1, -0.5, 0, 0.5, 1].map((o) => roof(...e.line.place(s, o * reach).p)).filter(Number.isFinite), high = Math.min(...z)
      // On a street that comes down from a bridge the solid end is highest at the bridge. What stands higher than the street could have come down from by here is not the street but something over it, such as an elevated railway, and says nothing.
      if (reachAll < Infinity) return z.length && high > low && high - low < Math.max(0, NEAR - Math.min(from[e.a] + s, from[e.b] + e.line.length - s)) * STEEPEST + 0.3 ? high : low
      // Right at the end of a bridge the road can stand higher over the cut than that: 7.8 m on Vic Boulevard over the highway.
      return z.length && high > low && high - low < (Math.min(from[e.a] + s, from[e.b] + e.line.length - s) <= 20 ? 9.5 : 7) ? high : low
    }
  }

  // ---------- Bridge decks. The ground is what lies under a bridge, so the roadway comes from the survey's top surface.
  const decks: Records['decks'] = (graph, land) => {
    const over = graph.edges.filter((e) => e.src.bridge && e.line.length > 6), out: Record<number, number[]> = {}, made = new Map<Edge, number[]>()
    const stations = (e: Edge) => Math.max(2, Math.round(e.line.length / 4) + 1)
    const read = (e: Edge): number[] => {
      const n = stations(e)
      if (small(graph, e)) return Array.from({ length: n }, (_, i) => between([land(...graph.nodes[e.a]), land(...graph.nodes[e.b])], i / (n - 1)))
      const reach = Math.min(2.5, e.section.left - 0.4), seen = Array.from({ length: n }, (_, i) => {
        // The lowest reading across the roadway: a truss, a lamp or a lorry can only add to it. Readings of the ground beside a narrow deck do not count.
        const s = (e.line.length * i) / (n - 1), z: number[] = [], up: number[] = []
        for (let o = -reach; o <= reach + 1e-6; o += reach / 3) { const p = e.line.place(s, o).p, h = roof(...p); if (Number.isFinite(h)) { z.push(h); if (h > surface(...p) + 1.5) up.push(h) } }
        const read = (up.length ? up : z).sort((a, b) => a - b)
        return read[e.src.kind === 'freeway' ? Math.floor(read.length * 0.4) : 0] ?? NaN // ramps are drawn close to their edge, where a reading is half river
      })
      const got = seen.map((z, i) => ({ t: i / (n - 1), z }))
      if (e.line.length <= reachAll * 1.5) { const curve = settle(got); return got.map((q) => curve(q.t)) }
      const near = reachAll / e.line.length
      // Where the survey missed a stretch, look further along the bridge.
      return got.map(({ t }) => { for (let r = near; ; r *= 1.5) { const z = lowest(got.filter((q) => Math.abs(q.t - t) <= r))(t); if (Number.isFinite(z) || r > 1) return z } })
    }
    const under = (e: Edge, z: number[]) => {
      if (reachAll === Infinity) return z
      // A bridge begins at the height of the street that leads to it, whatever else the survey saw there: an elevated railway, a gantry.
      const end = (n: number) => (graph.at[n].some((id) => { const o = graph.edges[id].src; return !o.bridge && o.kind !== 'freeway' }) ? land(...graph.nodes[n]) : NaN), a = end(e.a), b = end(e.b)
      if (Number.isFinite(a)) z[0] = a
      if (Number.isFinite(b)) z[z.length - 1] = b
      const step = (e.line.length / (z.length - 1)) * STEEPEST, out = z.slice(); for (let i = 1; i < out.length; i++) out[i] = Math.min(out[i], out[i - 1] + step); for (let i = out.length - 2; i >= 0; i--) out[i] = Math.min(out[i], out[i + 1] + step)
      // Near its ends the ground survey keeps part of the bridge as ground. The deck never runs just under that, and comes down from it no steeper.
      for (let i = 1; i < out.length - 1; i++) { const g = Math.max(...[-e.section.right, 0, e.section.left].map((o) => land(...e.line.place((e.line.length * i) / (out.length - 1), o).p))); if (g > out[i] && g - out[i] < 3) out[i] = g + 0.05 }
      for (let i = 1; i < out.length - 1; i++) out[i] = Math.max(out[i], out[i - 1] - step)
      for (let i = out.length - 2; i > 0; i--) out[i] = Math.max(out[i], out[i + 1] - step)
      return out
    }
    const wide = (e: Edge) => (e.src.kind === 'path' ? 0 : 1)
    for (const e of over.filter(wide)) made.set(e, under(e, read(e)))
    // Narrow walkways are hard to read beside their railings: one that runs along a road bridge has its height. Not on a long bridge, where each level has its own and there is enough to read.
    for (const e of over.filter((x) => !wide(x))) {
      const n = stations(e), beside = Array.from({ length: n }, (_, i) => {
        const p = e.line.place((e.line.length * i) / (n - 1))
        let best = 18, z = NaN
        for (const [o, h] of made) { if (!wide(o)) continue; const q = o.line.nearest(p.p); if (q.d < best && Math.abs(Math.cos(q.heading - p.heading)) > 0.9 && q.s > 0 && q.s < o.line.length) { best = q.d; z = between(h, q.s / o.line.length) } }
        return z
      }), known = beside.filter(Number.isFinite).length
      made.set(e, reachAll === Infinity && known > n * 0.6 ? beside.map((z, i) => { if (Number.isFinite(z)) return z; for (let k = 1; k < n; k++) for (const o of [beside[i - k], beside[i + k]]) if (Number.isFinite(o)) return o; return z }) : under(e, read(e)))
    }
    // On a long bridge a path can run right above a roadway and hide it from the survey, which then has the path's height. There, the height of a roadway beside it that nothing hides.
    if (reachAll < Infinity) for (const [e, z] of [...made]) if (wide(e) && e.line.length > reachAll * 1.5) {
      const n = z.length, beside = z.map((h, i) => {
        const p = e.line.place((e.line.length * i) / (n - 1)).p, at = (o: Edge) => { const q = o.line.nearest(p); return q.s > 0 && q.s < o.line.length ? { d: q.d, z: between(made.get(o)!, q.s / o.line.length) } : null }
        const hidden = [...made.keys()].some((o) => { const q = !wide(o) && at(o); return q && q.d < Math.max(e.section.left, e.section.right) + 1 && Math.abs(q.z - h) < 2 })
        const open = hidden ? [...made.keys()].filter((o) => o !== e && wide(o) && o.src.name === e.src.name).map(at).filter((q) => q && q.d < 40 && q.z < h - 1.5 && q.z > h - 9) : []
        return open.length ? Math.min(...open.map((q) => q!.z)) : h
      })
      if (beside.some((h, i) => h !== z[i])) made.set(e, under(e, beside))
    }
    // Ends meet the street they lead to; bridges that meet share one height.
    const meet = new Map<number, number>()
    for (const e of over) for (const n of [e.a, e.b]) {
      const all = graph.at[n].map((id) => graph.edges[id]), lifted = all.filter((o) => made.has(o)).map((o) => made.get(o)![o.a === n ? 0 : made.get(o)!.length - 1]), ground = land(...graph.nodes[n]), mean = lifted.reduce((s, z) => s + z, 0) / lifted.length
      meet.set(n, all.some((o) => !made.has(o) && o.src.kind !== 'freeway') && Math.abs(mean - ground) < 4 ? ground : mean)
    }
    for (const [e, z] of made) {
      if (!z.every(Number.isFinite)) throw new Error(`no height for the bridge ${e.src.name} (way ${e.src.way})`)
      const L = e.line.length, n = z.length, da = meet.get(e.a)! - z[0], db = meet.get(e.b)! - z[n - 1], ease = Math.min(30, L / 2)
      out[e.id] = z.map((h, i) => { const s = (L * i) / (n - 1); return cm(h + da * Math.max(0, 1 - s / ease) + db * Math.max(0, 1 - (L - s) / ease)) })
    }
    return out
  }
  return { road, decks }
}
/** ASSUMED: no street climbs off a bridge steeper than this, so what the survey saw further above the readings beside it hangs over the street. Only where trusses are common: cities that give a reach. */
const STEEPEST = 0.065
const between = (z: number[], t: number) => { const u = clamp(t, 0, 1) * (z.length - 1), i = Math.min(z.length - 2, Math.floor(u)); return z[i] + (z[i + 1] - z[i]) * (u - i) }
/** A curve with one reading in five below it. Fitted by weighing each reading again and again by how far off it is and on which side. */
function lowest(read: { t: number; z: number }[]): (t: number) => number {
  const keep = read.filter((q) => Number.isFinite(q.z))
  if (keep.length < 6) return () => NaN
  let curve = parabola(keep)
  for (let round = 0; round < 40; round++) curve = parabola(keep.map((q) => { const off = q.z - curve(q.t); return { ...q, w: (off > 0 ? 0.2 : 0.8) / Math.max(0.15, Math.abs(off)) } }))
  return curve
}
/** Fits a smooth curve and drops what stands far from it, until nothing does. */
function settle(read: { t: number; z: number }[]): (t: number) => number {
  let keep = read.filter((q) => Number.isFinite(q.z)), curve = (_: number) => keep[0]?.z ?? NaN
  for (let round = 0; round < 12 && keep.length >= 4; round++) {
    const fit = parabola(keep), off = keep.map((q) => q.z - fit(q.t)), spread = off.map(Math.abs).sort((a, b) => a - b)[off.length >> 1]
    curve = fit
    const next = keep.filter((_, i) => Math.abs(off[i]) <= Math.max(0.25, spread * 2.5))
    if (next.length === keep.length || next.length < read.length * 0.3) break
    keep = next
  }
  return curve
}
/** Least squares: z = a + b t + c t². */
function parabola(pts: { t: number; z: number; w?: number }[]): (t: number) => number {
  const m = [0, 0, 0, 0, 0], r = [0, 0, 0]
  for (const { t, z, w = 1 } of pts) for (let k = 0, p = w; k < 5; k++, p *= t) { m[k] += p; if (k < 3) r[k] += p * z }
  const A = [[m[0], m[1], m[2], r[0]], [m[1], m[2], m[3], r[1]], [m[2], m[3], m[4], r[2]]]
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if (j !== i) { const f = A[j][i] / A[i][i]; for (let k = i; k < 4; k++) A[j][k] -= f * A[i][k] }
  const [a, b, c] = [0, 1, 2].map((i) => A[i][3] / A[i][i])
  return (t) => a + b * t + c * t * t
}
