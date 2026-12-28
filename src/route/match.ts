// Follows a recorded track over the streets, point by point: which street the rider was on, which way they went, and where they turned round.
// Each point can lie on several lines. Of all ways through them, the one is kept that lies closest and is as long as the track between two points.
import type { Vec } from '../geo/coords.ts'
import { angleDiff, dist, type Line } from '../geo/polyline.ts'
import type { Dir, Edge, LaneGraph } from '../world/graph.ts'

export interface Stretch { edge: number; dir: Dir; s0: number; s1: number }
export interface Spot { edge: Edge; s: number; p: Vec; dir: Dir }
/** A part of the track that was followed without a gap, between two distances along it. `legs` are cut every 200 m or so and wherever the rider turned round, `stops` lie between them. */
export interface Piece { from: number; to: number; start: Spot; end: Spot; legs: Stretch[][]; stops: Vec[] }
interface Node { i: number; k: number; s: number; score: number; from: Node | null; how: 'on' | 'round' | 'break' }

/** Metres between two points looked at. How far off a line a point may lie, and how far off is common. */
export const STEP = 8
const FAR = 14, COMMON = 5
/** Points one may leave out in one go, such as those in a corner, and the metres of short streets that may lie between two points. */
const SKIP = 6, BETWEEN = 80
/** What a point on the way is worth, what a gap costs, how many metres too long or too short cost one, how many are too many, and the cosine of a sharp turn. All ASSUMED, and tested with rides sent out and in again. */
const WORTH = 4.5, GAP = 35, SLACK = 4, MOST = 60, SHARP = -0.5
/** What a point left out before the first or after the last one costs. ASSUMED. */
const LEFT = 6
/** Metres between two stops: a saved ride is planned again through them. */
const APART = 200

/** A rider who waits is still recorded, and the points wander: metres they stay within, metres they wander at least, and the most from one to the next, on average, before it is a wait and not somebody who turns round there. ASSUMED. */
const STAY = 10, WANDER = 40, CLOSE = 2.5
/** A track with every wait made one point, in the middle of where its points lie. Riding on through the same place, or turning round in it, is no wait. */
export function settled(track: Vec[]): Vec[] {
  const out: Vec[] = [], n = track.length
  for (let i = 0; i < n;) {
    let j = i, metres = 0
    while (j + 1 < n && dist(track[i], track[j + 1]) <= STAY) metres += dist(track[j], track[++j])
    if (metres < WANDER || metres > CLOSE * (j - i)) { out.push(track[i++]); continue }
    // The first point found lies at the edge. From the middle, the rest of the wait is within reach.
    let x = 0, y = 0, k = i
    for (; k <= j; k++) { x += track[k][0]; y += track[k][1] }
    for (; k < n && dist([x / (k - i), y / (k - i)], track[k]) <= STAY; k++) { x += track[k][0]; y += track[k][1] }
    out.push([x / (k - i), y / (k - i)]); i = k
  }
  return out
}

/** `links`: where one may go from the end of a street, by street and direction as `key` numbers them. */
export function follow(g: LaneGraph, track: Line, key: (edge: number, dir: Dir) => number, links: (k: number) => { key: number; hop?: number }[]): Piece[] {
  const dirOf = (k: number): Dir => (k & 1 ? -1 : 1), edgeOf = (k: number) => g.edges[k >> 1], L = track.length, n = Math.ceil(L / STEP) + 1, along = (i: number) => Math.min(i * STEP, L)
  // The streets that begin soon after the end of a street, with the metres and the short pieces between.
  const reached = new Map<number, Map<number, { metres: number; by: number[] }>>()
  const near = (k: number) => {
    let out = reached.get(k)
    if (out) return out
    reached.set(k, (out = new Map()))
    const open: { k: number; metres: number; by: number[] }[] = links(k).map((l) => ({ k: l.key, metres: l.hop ?? 0, by: [] }))
    while (open.length) {
      let at = 0
      for (let i = 1; i < open.length; i++) if (open[i].metres < open[at].metres) at = i
      const [next] = open.splice(at, 1), end = next.metres + edgeOf(next.k).line.length
      if (out.has(next.k)) continue
      out.set(next.k, next)
      if (end < BETWEEN) for (const l of links(next.k)) if (!out.has(l.key)) open.push({ k: l.key, metres: end + (l.hop ?? 0), by: [...next.by, next.k] })
    }
    return out
  }
  // How far along its street a rider going that way has come.
  const gone = (a: { k: number; s: number }) => (a.k & 1 ? edgeOf(a.k).line.length - a.s : a.s)
  /** Metres on past `a` where a rider turned round who is at `b` on the same street `metres` later. */
  const beyond = (a: Node, b: { k: number; s: number }, metres: number) => { const e = edgeOf(a.k), on = (b.s - a.s) * dirOf(a.k), over = Math.abs(g.rideSide(e, 1) - g.rideSide(e, -1)); return Math.min(Math.max((metres + on - over) / 2, on, 0), e.line.length - gone(a)) }
  /** Does one turn almost right round between the two? */
  const sharp = (a: Node, b: Node) => Math.cos(headed(b) - headed(a)) < SHARP
  const headed = (x: Node) => edgeOf(x.k).line.place(x.s).heading + (x.k & 1 ? Math.PI : 0)
  const all: Node[][] = []
  let ended: Node | null = null, last: Node | null = null // the best way so far that may be broken off, and the best of all
  for (let i = 0; i < n; i++) {
    const at = along(i), a = track.place(Math.max(0, at - STEP / 2)).p, b = track.place(Math.min(L, at + STEP / 2)).p, p = track.place(at).p, heading = Math.atan2(b[1] - a[1], b[0] - a[0]), here: Node[] = []
    for (const e of g.around(p, 20)) {
      // How far the point lies from where a rider on this street, going that way, would be.
      const h = e.line.nearest(p), cos = Math.cos(angleDiff(h.heading, heading)), dir: Dir = cos > 0 ? 1 : -1
      if (Math.abs(cos) < 0.8 || h.d > Math.abs(h.side) + 3 || !g.bikeMay(e, dir)) continue
      const d = Math.abs(h.side - g.rideSide(e, dir))
      if (d > FAR) continue
      const node: Node = { i, k: key(e.id, dir), s: h.s, score: -LEFT * i, from: null, how: 'break' }, come = gone(node), worth = WORTH - (d / COMMON) ** 2 / 2
      if (ended && ended.score > GAP) { node.score = ended.score - GAP; node.from = ended }
      for (let j = i - 1; j >= Math.max(0, i - SKIP); j--) for (const w of all[j]) {
        if (w.score <= node.score) continue
        const metres = at - along(j)
        let way: number, how: Node['how'] = 'on', junction = false
        if (w.k === node.k) way = come - gone(w)
        else if (w.k >> 1 === node.k >> 1) { if (Math.abs(node.s - w.s) > metres + 6) continue; way = metres; how = 'round' }
        else { const t = near(w.k).get(node.k); if (!t) continue; way = edgeOf(w.k).line.length - gone(w) + t.metres + come; junction = true }
        let wrong = Math.abs(way - metres)
        // A line cuts a sharp corner short, by much where the streets are close together all the way to it, and with it a short street that ends there. As good as the worst that is allowed, and no better: or a way with many corners would seem as good as the right one.
        if (junction && way > metres && wrong > MOST && wrong < 2 * BETWEEN && sharp(w, node)) wrong = MOST
        const score = w.score - wrong / SLACK
        if (wrong <= MOST && score > node.score) { node.score = score; node.from = w; node.how = how }
      }
      node.score += worth; here.push(node)
    }
    all.push(here)
    for (const x of here) if (!last || x.score > last.score) last = x
    ended = last
  }
  const chain: Node[] = []
  // The last metres after a sharp corner are few points, and still the ride's.
  for (const here of all) for (const x of here) if (x.score - LEFT * (n - 1 - x.i) > last!.score - LEFT * (n - 1 - last!.i)) last = x
  for (let x = last; x; x = x.from) chain.unshift(x)
  const spot = (k: number, s: number): Spot => ({ edge: edgeOf(k), s, p: edgeOf(k).line.place(s).p, dir: dirOf(k) }), pieces: Piece[] = []
  let run: Stretch, since = 0
  chain.forEach((x, c) => {
    const dir = dirOf(x.k), e = edgeOf(x.k), w = chain[c - 1], at = along(x.i), whole = (k: number): Stretch => { const o = edgeOf(k), L = o.line.length; return dirOf(k) === 1 ? { edge: o.id, dir: 1, s0: 0, s1: L } : { edge: o.id, dir: -1, s0: L, s1: 0 } }
    if (!w || x.how === 'break') { run = { edge: e.id, dir, s0: x.s, s1: x.s }; pieces.push({ from: at, to: at, start: spot(x.k, x.s), end: spot(x.k, x.s), legs: [[run]], stops: [] }); since = at; return }
    const piece = pieces[pieces.length - 1], cut = (s: number, way: Dir) => { run.s1 = s; run = { edge: run.edge, dir: way, s0: s, s1: s }; piece.legs.push([run]); piece.stops.push(edgeOf(x.k).line.place(s).p); since = at }
    if (x.how === 'round') cut(w.s + dirOf(w.k) * beyond(w, x, at - along(w.i)), dir)
    else if (x.k !== w.k) { const whole0 = whole(w.k); run.s1 = whole0.s1; const leg = piece.legs[piece.legs.length - 1]; for (const k of near(w.k).get(x.k)!.by) leg.push(whole(k)); run = { ...whole(x.k) }; leg.push(run) }
    if ((x.s - run.s0) * dir > 0) run.s1 = x.s; else run.s1 = run.s0
    if (at - since > APART && !e.inner && x.s > e.trimA + 1 && x.s < e.line.length - e.trimB - 1 && c < chain.length - 1 && chain[c + 1].how !== 'break') cut(run.s1, dir)
    piece.to = at; piece.end = spot(x.k, run.s1)
  })
  return pieces
}
