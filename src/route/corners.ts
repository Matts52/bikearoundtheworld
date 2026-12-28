// On foot round a junction, corner to corner, where a rider coming by a bikeway would cross the cars of two phases with nowhere to stand between.
import type { Vec } from '../geo/coords.ts'
import { angleDiff, clamp, dist, Line } from '../geo/polyline.ts'
import type { Dir, Edge, Junction, LaneGraph } from '../world/graph.ts'

import { type Mouth, mouthsOf } from '../world/mouths.ts'
import { farSide } from './law.ts'

/** Metres from the edge of the road to where one waits, and from that of a short piece inside the junction, from the edge of a lane to the middle of it, how far the way back onto a street leans from it, radians, and how square a first crossing is, the sine of its angle. All choices, not measured. */
const KERB = 1.5, STEP = 0.8, LANE = 1.5, LEAN = 0.4, SQUARE = 0.9

/** Moved clear of the short pieces inside the junction too, which can be wider than the streets that meet there. */
function offRoad(g: LaneGraph, p: Vec): Vec {
  for (let i = 0; i < 12; i++) {
    let far: Vec | null = null, most = 0.05
    for (const e of g.around(p, 2)) if (e.src.kind === 'street') { const h = e.line.nearest(p), short = (h.side > 0 ? e.section.left : e.section.right) + STEP - h.d; if (short > most && h.d > 0.1) { most = short; far = [p[0] + ((p[0] - h.p[0]) / h.d) * short, p[1] + ((p[1] - h.p[1]) / h.d) * short] } }
    if (!far) break
    p = far
  }
  return p
}
/** The corners between the streets of a junction, going round it to the left: where the sides of two neighbours meet, a step off the road. No survey says where the kerbs really are. */
export function cornersOf(g: LaneGraph, j: Junction): Vec[] {
  const arms = j.approaches.filter((a) => g.edges[a.edge].src.kind === 'street').map((a) => {
    const e = g.edges[a.edge], n = g.end(e, a.dir), h = g.leaving(e, n), [left, right] = e.a === n ? [e.section.left, e.section.right] : [e.section.right, e.section.left]
    return { p: g.nodes[n], h, left: left + KERB, right: right + KERB }
  }).sort((a, b) => a.h - b.h)
  return arms.map((a, i) => {
    const b = arms[(i + 1) % arms.length], p: Vec = [a.p[0] - Math.sin(a.h) * a.left, a.p[1] + Math.cos(a.h) * a.left], q: Vec = [b.p[0] + Math.sin(b.h) * b.right, b.p[1] - Math.cos(b.h) * b.right]
    const cross = Math.sin(angleDiff(b.h, a.h)), t = ((q[0] - p[0]) * Math.sin(b.h) - (q[1] - p[1]) * Math.cos(b.h)) / cross
    return offRoad(g, Math.abs(cross) > 0.35 && Math.abs(t) < 30 ? [p[0] + Math.cos(a.h) * t, p[1] + Math.sin(a.h) * t] : [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2])
  })
}
/** `on`: metres along the next piece where one is back on it. `over`: what is crossed. */
export interface Round { pts: Vec[]; on: number; metres: number; over: Mouth[] }
/** The way with the fewest streets to cross, and the shortest of those, from the end of `before`, the line up to the junction, to a street or path that begins there, crossing the cars of one phase at a time. Null where there is none. */
export function roundCorners(g: LaneGraph, j: Junction, before: Vec[], to: Edge, dir: Dir, from: number): Round | null {
  const corners = cornersOf(g, j), n = corners.length, start = before[before.length - 1], side = g.rideSide(to, dir), L = to.line.length, at = (s: number): Vec => to.line.place(dir === 1 ? s : L - s, side).p
  const lead = new Line(before), into = lead.place(lead.length).heading, off = (p: Vec) => to.line.nearest(p).side - side, near = [...corners.keys()].sort((a, b) => dist(corners[a], start) - dist(corners[b], start) || a - b)
  // To the nearest corner, or to the next one if that is square to the bikeway.
  const first = near.slice(0, 2).filter((c, m) => !m || Math.abs(Math.sin(angleDiff(Math.atan2(corners[c][1] - start[1], corners[c][0] - start[0]), into))) > SQUARE)
  let best: Round | null = null
  for (const i of first) for (const way of [1, -1]) for (let k = 0; k < n; k++) {
    const round = Array.from({ length: k + 1 }, (_, m) => corners[(i + way * m + n) % n]), last = round[k]
    if (to.src.kind !== 'path' && off(last) * dir * (farSide(g, to, dir) ? 1 : -1) < 0) continue // from there one would cross the street once more to reach one's own side
    // Out to the edge of the lane before the first parked car, then along it a little, so that one joins the lane and does not cut across it.
    const h = to.line.nearest(last), out = Math.max(0, Math.abs(off(last)) - LANE), edge = (dir === 1 ? h.s : L - h.s) + out, on = to.src.kind === 'path' ? from : clamp(edge + LANE / Math.tan(LEAN), from, Math.max(from, L - 1)), pts = to.src.kind === 'path' || !out || edge >= on ? [...round, at(on)] : [...round, to.line.place(dir === 1 ? edge : L - edge, side + Math.sign(off(last)) * LANE).p, at(on)], metres = new Line([start, ...pts]).length
    const after = at(Math.min(L, on + 12)), line = new Line([...before, ...pts, ...(dist(after, at(on)) > 0.5 ? [after] : [])]), over = mouthsOf(g).cut(line, j, Math.max(0, lead.length - 8)), kerb = new Line([...before, ...round]).length
    if (best && (over.length > best.over.length || (over.length === best.over.length && metres >= best.metres))) continue
    if (over.every((m) => m.groups.length < 2 && m.to < kerb + KERB)) best = { pts, on: on - from, metres, over }
  }
  return best
}
