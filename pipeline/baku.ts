// Baku: no city record can be used here, so nearly everything is OpenStreetMap's and says so (docs/adr/0004-cities-without-official-records.md).
// Streets, bikeways, limits, signals, signs, names, shore, buildings, trees, places: OpenStreetMap. Ground: heights measured from orbit, in baku-ground.ts.
// What the map does not say stays unknown. What is worked out from it is INFERRED or ASSUMED, and counted in the build report.
import type { Vec } from '../src/geo/coords.ts'
import { angleDiff, area, dist, Grid, inside, Line, simplify } from '../src/geo/polyline.ts'
import { type Dir, type Edge, LaneGraph } from '../src/world/graph.ts'
import { shoreOf } from '../src/world/ground.ts'
import { sectionOf } from '../src/world/section.ts'
import type { BesideRoad, Onto, HeightHow, Landmark, PackBike, PackEdge, PackTile, StreetName } from '../src/world/pack.ts'
import { fitGround, HEIGHTS, LOST, type Piece } from './baku-ground.ts'
import { isOneway, mapBikeways } from './bikeways.ts'
import { giveFromMap } from './facts.ts'
import { dayOf, lineStreets, openGreen, plantGreen } from './green.ts'
import { type Building, cm, count, type Frame, inTunnel, type Osm, type Records, type Report } from './frame.ts'

/** Days when streets are closed for the Grand Prix and may be mapped as closed, a week before it and a day after: a map taken then would be wrong for the rest of the year. Dates: docs/frq/frq-10-baku.md. Add each year's. */
const CLOSED = [{ from: '2027-09-17', to: '2027-09-27', why: 'The Grand Prix is on 24 to 26 September 2027, on streets in this area.' }]
/** Why the map should not be taken on this day, like 2027-09-20, or null. */
export const closedOn = (day: string) => { const c = CLOSED.find((x) => day >= x.from && day <= x.to); return c ? `${c.why} From ${c.from} to ${c.to} the map may show closed streets.` : null }

const KM_PER_MILE = 1.609344
type LonLat = { lat: number; lon: number }
type Box = [number, number, number, number]

/** Pieces of an outline, joined end to end into closed rings. What does not close is left out, and counted. */
export function closeRings(pieces: Vec[][]): { rings: Vec[][]; open: number } {
  const left = pieces.map((p) => p.slice()), rings: Vec[][] = [], same = (a: Vec, b: Vec) => dist(a, b) < 0.02
  let open = 0
  while (left.length) {
    const ring = left.shift()!
    for (let again = true; again && !same(ring[0], ring[ring.length - 1]);) {
      again = false
      for (let i = 0; i < left.length; i++) {
        const g = left[i], end = ring[ring.length - 1]
        if (same(g[0], end)) ring.push(...g.slice(1)); else if (same(g[g.length - 1], end)) ring.push(...g.slice().reverse().slice(1)); else continue
        left.splice(i, 1); again = true; break
      }
    }
    if (ring.length > 3 && same(ring[0], ring[ring.length - 1])) rings.push(ring.slice(0, -1)); else open++
  }
  return { rings, open }
}

/** The sea inside a box, from the map's coastline, which always has land on its left and water on its right. Rings inside a ring are islands. */
export function seaRings(coast: { nodes: number[]; pts: Vec[] }[], [w, s, e, n]: Box): Vec[][] {
  // Pieces share the point where one ends and the next begins.
  const left = coast.map((c) => ({ first: c.nodes[0], last: c.nodes[c.nodes.length - 1], pts: c.pts.slice() })), chains: typeof left = []
  while (left.length) {
    const c = left.shift()!
    for (let again = true; again && c.first !== c.last;) {
      again = false
      for (let i = 0; i < left.length; i++) {
        const o = left[i]
        if (o.first === o.last) continue
        if (o.first === c.last) { c.pts.push(...o.pts.slice(1)); c.last = o.last } else if (o.last === c.first) { c.pts.unshift(...o.pts.slice(0, -1)); c.first = o.first } else continue
        left.splice(i, 1); again = true; break
      }
    }
    chains.push(c)
  }
  const isIn = (p: Vec) => p[0] >= w && p[0] <= e && p[1] >= s && p[1] <= n
  /** Where a step crosses the edge of the box, from its start on. */
  const cuts = (a: Vec, b: Vec) => {
    const t: number[] = []
    for (const [k, at] of [[0, w], [0, e], [1, s], [1, n]] as const) if ((a[k] < at) !== (b[k] < at)) { const u = (at - a[k]) / (b[k] - a[k]), o = 1 - k, q = a[o] + (b[o] - a[o]) * u; if (q >= (o ? s : w) && q <= (o ? n : e)) t.push(u) }
    return t.sort((x, y) => x - y).map((u): Vec => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u])
  }
  const rings: Vec[][] = [], runs: Vec[][] = []
  for (const { first, last, pts } of chains) {
    const closed = first === last
    if (closed && pts.every(isIn)) { rings.push(pts.slice(0, -1)); continue }
    // A closed line that leaves the box is walked from a point outside, so that no run is cut in two.
    const from = closed ? pts.findIndex((p) => !isIn(p)) : 0, line = closed ? [...pts.slice(from, -1), ...pts.slice(0, from + 1)] : pts
    let run: Vec[] | null = isIn(line[0]) ? [line[0]] : null
    if (run) throw new Error('the coastline starts inside the box: ask for a wider piece of it')
    for (let i = 1; i < line.length; i++) {
      for (const c of cuts(line[i - 1], line[i])) if (run) { run.push(c); runs.push(run); run = null } else run = [c]
      if (run) run.push(line[i])
    }
    if (run) throw new Error('the coastline ends inside the box: ask for a wider piece of it')
  }
  // Leaving the box, the shore goes on along its edge with the water still on the right, which is clockwise, to where a shore comes in again.
  const W = e - w, H = n - s, along = ([x, y]: Vec) => { const d = [x - w, n - y, e - x, y - s], k = d.indexOf(Math.min(...d)); return [y - s, H + x - w, H + W + n - y, 2 * H + W + e - x][k] }
  const corners: [number, Vec][] = [[0, [w, s]], [H, [w, n]], [H + W, [e, n]], [2 * H + W, [e, s]]], round = 2 * (H + W), ahead = (from: number, to: number) => (((to - from) % round) + round) % round
  while (runs.length) {
    const ring = runs.shift()!, start = along(ring[0])
    for (;;) {
      const at = along(ring[ring.length - 1])
      let next = -1, best = ahead(at, start)
      runs.forEach((r, i) => { const d = ahead(at, along(r[0])); if (d < best) { best = d; next = i } })
      ring.push(...corners.map(([t, p]) => ({ d: ahead(at, t), p })).filter(({ d }) => d > 0 && d < best).sort((a, b) => a.d - b.d).map(({ p }) => p))
      if (next < 0) break
      ring.push(...runs.splice(next, 1)[0])
    }
    rings.push(ring)
  }
  return rings.map((r) => simplify(r, 0.5).map(([x, y]): Vec => [cm(x), cm(y)])).filter((r) => r.length > 2).sort((a, b) => Math.abs(area(b)) - Math.abs(area(a)))
}

/** Where a line crosses an outline, metres along the outline. */
export function crossings(ring: Vec[], pts: Vec[]): number[] {
  const out: number[] = []
  let s = 0
  for (let k = 1; k < ring.length; k++) {
    const [c, d] = [ring[k - 1], ring[k]], v = [d[0] - c[0], d[1] - c[1]]
    for (let i = 1; i < pts.length; i++) {
      const [a, b] = [pts[i - 1], pts[i]], r = [b[0] - a[0], b[1] - a[1]], x = r[0] * v[1] - r[1] * v[0], t = ((c[0] - a[0]) * v[1] - (c[1] - a[1]) * v[0]) / x, u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / x
      if (x && t >= 0 && t < 1 && u >= 0 && u < 1) out.push(s + u * Math.hypot(v[0], v[1]))
    }
    s += Math.hypot(v[0], v[1])
  }
  return out
}

/** Rings with a piece taken out of them, such as a pier out of the sea or a passage out of a building. Rings inside rings are holes, before and after. */
export function cutOut(rings: Vec[][], piece: Vec[]): Vec[][] {
  const within = (p: Vec) => rings.filter((r) => inside(p, r)).length % 2 === 1, close = (r: Vec[]) => [...r, r[0]], edge = close(piece)
  /** A ring in stretches from one crossing to the next, only those that `keep` wants. Whole, where nothing crosses it. */
  const stretches = (ring: Vec[], others: Vec[][], keep: (p: Vec) => boolean) => {
    const line = new Line(ring), marks = [...new Set(others.flatMap((o) => crossings(ring, o)))].sort((a, b) => a - b)
    if (!marks.length) return keep(ring[0]) ? [ring] : []
    return marks.flatMap((from, i) => {
      const to = i + 1 < marks.length ? marks[i + 1] : marks[0] + line.length, at = (s: number) => line.place(s % line.length).p
      if (to - from < 0.001 || !keep(at((from + to) / 2))) return []
      return [[at(from), ...[0, line.length].flatMap((turn) => line.pts.slice(0, -1).flatMap((p, k) => (line.at[k] + turn > from + 1e-6 && line.at[k] + turn < to - 1e-6 ? [p] : []))), at(to)]]
    })
  }
  return closeRings([...rings.flatMap((r) => stretches(close(r), [edge], (p) => !inside(p, piece))), ...stretches(edge, rings.map(close), within)]).rings
}
/** An outline moved outwards, metres. */
export const wider = (ring: Vec[], by: number) => { const turn = Math.sign(area(ring)); return ring.map((p, i): Vec => { const a = ring[(i + ring.length - 1) % ring.length], b = ring[(i + 1) % ring.length], u = dist(a, p) || 1, v = dist(p, b) || 1, n = [(p[1] - a[1]) / u + (b[1] - p[1]) / v, -((p[0] - a[0]) / u + (b[0] - p[0]) / v)], L = Math.hypot(n[0], n[1]) || 1; return [p[0] + (turn * by * n[0]) / L, p[1] + (turn * by * n[1]) / L] }) }

/** ASSUMED, metres: one storey. The map has both a height and floors for about 16 buildings here, most of them towers with tall floors (4.2 m, the middle one), so it cannot settle this. */
export const STOREY = 3.3
/** Neighbours to ask for a building nobody wrote anything about: how many, how far, metres, and how unlike in size. */
const ASK = 7, LEAST = 3, ALIKE = 4
export const REACH = 120
const metres = (v?: string) => { const x = parseFloat(v ?? ''); return Number.isFinite(x) && x > 0 ? x : null }
const middle = (l: number[]) => l.slice().sort((a, b) => a - b)[l.length >> 1]
export interface Known extends Building { how: HeightHow; id: string; p: Vec; size: number }
/** Heights where nobody measured: the map's, or its floors, or what the known neighbours of a like size have. Where there are too few of those, the middle of all known buildings of a like size, marked as unknown. */
export function giveHeights(list: Known[]) {
  const known = list.filter((b) => b.how !== 'unknown'), near = new Grid<Known>(60)
  for (const b of known) near.add(b, b.p[0], b.p[1])
  const alike = (a: Known, b: Known) => a.size / b.size < ALIKE && b.size / a.size < ALIKE
  const guess = (b: Known) => { const all = [...near.near(b.p[0] - REACH, b.p[1] - REACH, b.p[0] + REACH, b.p[1] + REACH)].filter((o) => o !== b && alike(b, o) && dist(o.p, b.p) < REACH).sort((x, y) => dist(x.p, b.p) - dist(y.p, b.p) || (x.id < y.id ? -1 : 1)).slice(0, ASK); return all.length >= LEAST ? middle(all.map((o) => o.h)) : null }
  // The rule tried on buildings whose height is known, each left out in turn.
  const off = known.flatMap((b) => { const g = guess(b); return g === null ? [] : [Math.abs(g - b.h) / STOREY] })
  const made = list.filter((b) => b.how === 'unknown').map((b) => ({ b, g: guess(b) }))
  for (const { b, g } of made) if (g !== null) { b.h = cm(g); b.how = 'inferred' } else b.h = cm(middle(known.filter((o) => alike(b, o)).map((o) => o.h)) ?? middle(known.map((o) => o.h)))
  return { tried: off.length, 'within one floor': off.filter((d) => d <= 1.01).length, 'within two floors': off.filter((d) => d <= 2.01).length }
}

const MOTOR = /^((trunk|primary|secondary|tertiary)(_link)?|residential|unclassified|living_street)$/
/** Metres of uncounted street a count is carried over. Tried on the counted pieces of Baku's map of 2026-12-28, two at a time: the same count in 322 pairs of 348 that touch, 528 of 576 less than 200 m apart, 386 of 458 up to 400 m, and only 102 of 174 up to 600 m. The default of one lane was right in fewer than 40 of them all. */
const CARRY = 400
/** Lanes for streets nobody counted, INFERRED from what the map counts right beside them, in both directions together. Nothing here makes the count known.
 * A roundabout takes what flows through it: the most lanes that enter it or that leave it, whichever is fewer. Any other piece goes on as the nearest counted piece of the same name, class and kind, over uncounted ones in between and no farther than `CARRY`; between two as near, as the narrower. So does a piece without a name that is the only way from one counted street to the next. */
export function missingLanes(roads: Osm[], lanesOf: (t: Record<string, string>) => number | null, lengthOf: (o: Osm) => number) {
  const lanes = new Map<number, number>(), bare = (o: Osm) => count(o) === null, count = (o: Osm) => lanesOf(o.tags!), round = (o: Osm) => ['roundabout', 'circular'].includes(o.tags!.junction ?? ''), ends = (o: Osm) => [o.nodes![0], o.nodes![o.nodes!.length - 1]], metres = { ring: 0, along: 0, on: 0, link: 0 }
  const rings: Osm[][] = []
  for (const o of roads.filter((x) => round(x) && bare(x)).sort((a, b) => a.id - b.id)) { const touching = rings.filter((r) => r.some((x) => x.nodes!.some((k) => o.nodes!.includes(k)))), one = [o, ...touching.flat()]; for (const r of touching) rings.splice(rings.indexOf(r), 1); rings.push(one) }
  for (const ring of rings) {
    const on = new Set(ring.flatMap((o) => o.nodes!)), flow = { in: 0, out: 0 }
    for (const o of roads) if (!round(o)) { const [a, b] = ends(o), n = count(o) ?? 0, back = o.tags!.oneway === '-1', two = !isOneway(o.tags!); if (on.has(back ? a : b) || (two && on.has(a))) flow.in = Math.max(flow.in, n); if (on.has(back ? b : a) || (two && on.has(b))) flow.out = Math.max(flow.out, n) }
    const n = Math.min(flow.in, flow.out); if (n > 1) for (const o of ring) { lanes.set(o.id, n); metres.ring += lengthOf(o) }
  }
  const at = new Map<number, Osm[]>(); for (const o of roads) if (!round(o) && o.tags!.name) for (const k of new Set(ends(o))) at.set(k, [...(at.get(k) ?? []), o])
  const next = (o: Osm) => ends(o).flatMap((k) => at.get(k) ?? []).filter((x) => x !== o && x.tags!.name === o.tags!.name && x.tags!.highway === o.tags!.highway && isOneway(x.tags!) === isOneway(o.tags!))
  for (const o of roads) if (bare(o) && !round(o) && o.tags!.name) {
    // Outwards over pieces that nobody counted, the shortest way first, to the nearest one that somebody did.
    const far = new Map([[o, 0]]), done = new Set<Osm>(), found: { n: number; d: number }[] = []
    for (;;) {
      const [x, d] = [...far].filter(([y]) => !done.has(y)).reduce((a, b) => (b[1] < a[1] ? b : a), [o, Infinity] as [Osm, number]); if (d > (found[0]?.d ?? CARRY)) break
      done.add(x); if (!bare(x)) { found.push({ n: count(x)!, d }); continue }
      const to = x === o ? 0 : d + lengthOf(x); for (const y of next(x)) if (to < (far.get(y) ?? Infinity)) far.set(y, to)
    }
    if (!found.length) continue
    const n = Math.min(...found.map((x) => x.n)); if (n < 2) continue
    lanes.set(o.id, isOneway(o.tags!) ? n : 2 * n); metres[found[0].d ? 'on' : 'along'] += lengthOf(o)
  }
  const meet = new Map<number, Set<Osm>>(); for (const o of roads) for (const k of o.nodes!) meet.set(k, (meet.get(k) ?? new Set()).add(o))
  for (const o of roads) if (bare(o) && !round(o) && !o.tags!.name) {
    const next = ends(o).map((k) => [...meet.get(k)!].filter((x) => x !== o)); if (next.some((l) => l.length !== 1 || bare(l[0]) || l[0].tags!.highway !== o.tags!.highway || isOneway(l[0].tags!) !== isOneway(o.tags!)) || next[0][0] === next[1][0]) continue
    const n = Math.min(...next.map(([x]) => count(x)!)); if (n < 2) continue
    lanes.set(o.id, isOneway(o.tags!) ? n : 2 * n); metres.link += lengthOf(o)
  }
  return { lanes, more: { 'lanes nobody counted, inferred, metres': { 'in a roundabout, from the roads into and out of it': Math.round(metres.ring), 'from the next piece of the same street': Math.round(metres.along), 'from farther along the same street': Math.round(metres.on), 'no name, the only way from one counted street to the next': Math.round(metres.link) } } }
}

/** One-way on the map, and an open photo drive of 2019 went the other way: docs/chores/chore-10-errors-back-to-the-map.md. The map was edited later, so it may well be right. Its direction stands, and the rider is told to look at the signs. */
const TURNED: ReadonlyMap<number, number> = new Map([[439575238, 2019], [1574938348, 2019], [493137435, 2019], [399167862, 2019]])

/** What the build is asked to leave out or to mark, whatever the map holds. Kept apart so that a test on a few blocks asks for the same. */
export const RULES = { noTunnels: 'paths too', stone: true, slabs: true, shared: true, crosses: true, underpasses: true, quarters: true, strolls: true, parkBeside: true, halls: 'government building' } as const

/** ASSUMED, metres. The map gives a bridge no height: enough above a street for lorries, and above a path for people; and how far the way up to it is drawn out. */
const CLEAR = { street: 4.5, path: 3 }, RAMP = 60
/** How far the ways up to bridges must rise for the decks, each a straight line from end to end, to clear what the map draws under them. The nearer end rises, by no more than that needs. `ground`: heights without any bridge. */
export function ramps(graph: LaneGraph, ground: (e: Edge, s: number) => number): (e: Edge, s: number) => number {
  const lift = new Map<number, number>()
  for (const e of graph.edges) if (e.src.bridge && e.src.kind !== 'freeway') {
    const L = e.line.length, z = [ground(e, 0), ground(e, L)], up = [0, 0], under: { t: number; need: number }[] = []
    for (let s = 0; s <= L; s += 2) for (const o of graph.around(e.line.place(s).p, e.section.left + 1)) {
      const h = o.line.nearest(e.line.place(s).p), joined = [o.src.a, o.src.b]
      // Where a way joins the bridge at its end, it leads onto it and is not under it yet.
      if (o.id === e.id || o.src.bridge || h.d > o.section.left + e.section.left || (joined.includes(e.src.a) && s < RAMP / 2) || (joined.includes(e.src.b) && L - s < RAMP / 2)) continue
      under.push({ t: s / L, need: ground(o, h.s) + (o.src.kind === 'path' ? CLEAR.path : CLEAR.street) })
    }
    for (let round = 0; round < 4; round++) for (const { t, need } of under) { const low = need - ((z[0] + up[0]) * (1 - t) + (z[1] + up[1]) * t); if (low > 0.001) { if (t < 0.5) up[0] += low / (1 - t); else up[1] += low / t } }
    for (const [n, v] of [[e.src.a, up[0]], [e.src.b, up[1]]]) if (v) lift.set(n, Math.max(lift.get(n) ?? 0, v))
  }
  // Along paths only: a street keeps its height, and so must the end of a path that meets one.
  const near = [...lift].map(([from, v]) => {
    const at = new Map([[from, 0]]); let reach = RAMP
    for (let again = true; again;) { again = false; for (const [n, d] of [...at]) for (const id of graph.at[n]) { const o = graph.edges[id]; if (o.src.bridge) continue; if (o.src.kind !== 'path') { reach = Math.min(reach, d); continue } const m = o.src.a === n ? o.src.b : o.src.a, to = d + o.line.length; if (to < RAMP && to < (at.get(m) ?? Infinity)) { at.set(m, to); again = true } } }
    return { v, at, reach }
  })
  return (e, s) => (e.src.bridge || e.src.kind !== 'path' ? 0 : near.reduce((most, { v, at, reach }) => { const t = Math.min(1, Math.min((at.get(e.src.a) ?? Infinity) + s, (at.get(e.src.b) ?? Infinity) + e.line.length - s) / (reach || 1)); return Math.max(most, v * (1 - t * t * (3 - 2 * t))) }, 0))
}

/** Metres: on foot from a crossing to a bikeway, which is also how far the router looks for a place to push to; and how near a way on foot must come to a bikeway to have reached it. */
const ONTO = 25, TOUCH = 3
export interface Opening extends Pick<Onto, 'by' | 'reaches' | 'crossing' | 'kerb'> { /** The street's point, and where it is. */ from: number; leaves: Vec; street: number; cycleway: number; metres: number; /** The place on the bikeway. */ p: Vec }
/** Where can one get from a street onto the bikeway beside it? Only where the map shows it: a way on foot or a driveway that leads from the street to the bikeway, with a crossing or a lowered kerb on it. Both get a point the graph can stop at; the bikeway gets a new one where the map drew none. A crossing with a bikeway at each end gives two. Nothing is opened within reach of a way from that street onto that bikeway that exists already: a point they share, or one opened before. */
export function openings(osm: Osm[], line: (g?: (LonLat | null)[]) => Vec[], here: (p: Vec) => boolean): { cuts: Set<number>; list: Opening[] } {
  const ways = osm.filter((o) => o.type === 'way' && o.tags?.highway && o.geometry && !inTunnel(o.tags) && !(Number(o.tags.layer) < 0)).sort((a, b) => a.id - b.id), flat = (o: Osm) => (o.tags!.bridge ?? 'no') === 'no'
  const feet = ways.filter((o) => ['footway', 'path', 'pedestrian', 'service'].includes(o.tags!.highway) && !['private', 'no'].includes(o.tags!.access) && o.tags!.area !== 'yes' && flat(o)), bikes = ways.filter((o) => o.tags!.highway === 'cycleway' && flat(o)), streets = ways.filter((o) => MOTOR.test(o.tags!.highway) && o.tags!.bicycle !== 'no')
  const at = new Map<number, Vec>(), next = new Map<number, Map<number, boolean>>(), rides = new Set<number>(), drives = new Map<number, Osm[]>()
  for (const o of [...feet, ...bikes, ...streets]) line(o.geometry).forEach((p, i) => at.set(o.nodes![i], p))
  for (const o of feet) o.nodes!.forEach((k, i) => { if (i) for (const [a, b] of [[k, o.nodes![i - 1]], [o.nodes![i - 1], k]]) next.set(a, (next.get(a) ?? new Map()).set(b, o.tags!.highway === 'service')) })
  for (const o of bikes) for (const k of o.nodes!) rides.add(k)
  for (const o of streets) for (const k of o.nodes!) drives.set(k, [...(drives.get(k) ?? []), o])
  interface Found extends Pick<Opening, 'from' | 'metres' | 'by' | 'reaches' | 'crossing' | 'kerb'> { way: Osm; /** The bikeway's own point, or 0 where the map has none there. */ k: number; p: Vec }
  const found: Found[] = [], own = bikes.map((way) => ({ way, pts: line(way.geometry) })), said = new Map(osm.filter((x) => x.type === 'node' && x.tags).map((x) => [x.id, x.tags!]))
  const vertex = (way: Osm, pts: Vec[], p: Vec) => { const i = pts.findIndex((q) => dist(q, p) < 1); return { way, k: i < 0 ? 0 : way.nodes![i], p: i < 0 ? p : pts[i] } }
  const same = (a: number, b: number) => drives.get(a)!.some((o) => drives.get(b)!.some((x) => x.id === o.id || (!!o.tags!.name && x.tags!.name === o.tags!.name)))
  for (const start of [...drives.keys()].filter((k) => next.has(k) && !rides.has(k)).sort((a, b) => a - b)) {
    const from = at.get(start)!, seen = new Map([[start, { d: 0, path: [start], car: true }]]), queue = [start]
    if (!here(from)) continue
    const best = new Map<number, Found>() // by bikeway
    // What the map holds between the street and the bikeway, both ends included, and nothing that lies beyond.
    const offer = (hit: { way: Osm; k: number; p: Vec }, metres: number, path: number[], car: boolean, reaches: boolean) => {
      const had = best.get(hit.way.id)
      if (metres > ONTO || dist(hit.p, from) > ONTO || (had && (had.reaches === reaches ? metres >= had.metres : had.reaches))) return
      const points = [...new Set([...path, hit.k])], kerbs = points.map((k) => said.get(k)?.kerb), kerb = (['raised', 'lowered', 'flush'] as const).find((v) => kerbs.includes(v)), marked = points.filter((k) => said.get(k)?.highway === 'crossing'), crossing = marked.some((k) => drives.has(k)) ? 'street' as const : marked.length ? car ? 'driveway' as const : 'path' as const : undefined
      if (crossing || kerb === 'lowered' || kerb === 'flush') best.set(hit.way.id, { from: start, metres, by: car ? 'driveway' : 'foot', reaches, ...hit, ...(crossing ? { crossing } : {}), ...(kerb ? { kerb } : {}) })
    }
    while (queue.length) {
      const k = queue.sort((a, b) => seen.get(a)!.d - seen.get(b)!.d).shift()!, { d, path, car } = seen.get(k)!
      for (const [m, drive] of next.get(k) ?? []) {
        const a = at.get(k)!, b = at.get(m)!, L = dist(a, b), on = [...path, m], cars = car && drive
        if (rides.has(m)) { const o = own.find(({ way }) => way.nodes!.includes(m))!; offer({ way: o.way, k: m, p: b }, d + L, on, cars, true); continue } // nobody walks on past it
        const over = own.flatMap(({ way, pts }) => crossings([a, b], pts).map((s) => ({ way, pts, s }))).sort((x, y) => x.s - y.s)[0]
        if (over) { offer(vertex(over.way, over.pts, [a[0] + ((b[0] - a[0]) * over.s) / L, a[1] + ((b[1] - a[1]) * over.s) / L]), d + over.s, path, cars, true); continue }
        const near = own.map((o) => ({ ...o, h: new Line(o.pts).nearest(b) })).sort((x, y) => x.h.d - y.h.d)[0]
        if (near && near.h.d < TOUCH) offer(vertex(near.way, near.pts, near.h.p), d + L, on, cars, false)
        if (drives.has(m) && !same(m, start)) continue // another street: what lies beyond it is shown from there
        if (d + L <= ONTO && d + L < (seen.get(m)?.d ?? Infinity)) { seen.set(m, { d: d + L, path: on, car: cars }); if (!queue.includes(m)) queue.push(m) }
      }
    }
    found.push(...best.values())
  }
  const cuts = new Set<number>(), list: Opening[] = []
  const shared = bikes.flatMap((o) => o.nodes!.filter((k) => drives.has(k)).map((k) => ({ from: k, cycleway: o.id, p: at.get(k)! })))
  let made = 0
  for (const { from: c, metres, way, k: point, p, ...shows } of found.sort((a, b) => a.metres - b.metres || a.from - b.from || a.way.id - b.way.id)) {
    const m = { way, k: point, p }
    if ([...shared, ...list.map((o) => ({ from: o.from, cycleway: o.cycleway, p: o.p }))].some((o) => o.cycleway === way.id && dist(o.p, p) <= ONTO && same(o.from, c))) continue
    let k = m.k
    if (!k) {
      const l = new Line(line(m.way.geometry)), s = l.nearest(m.p).s, i = l.at.findIndex((v) => v > s), [a, b] = [m.way.geometry![i - 1], m.way.geometry![i]], t = (s - l.at[i - 1]) / (l.at[i] - l.at[i - 1])
      k = --made; m.way.nodes!.splice(i, 0, k); m.way.geometry!.splice(i, 0, { lat: a.lat + (b.lat - a.lat) * t, lon: a.lon + (b.lon - a.lon) * t }); at.set(k, m.p)
    }
    // Both stay points of the graph, however short the piece, so that the rider pushes where the map shows it and not from a corner nearby.
    cuts.add(k).add(c)
    list.push({ from: c, leaves: at.get(c)!, street: drives.get(c)![0].id, cycleway: m.way.id, metres: Math.round(metres), p: m.p, ...shows })
  }
  return { cuts, list }
}

export async function baku({ raw, taken, pt, toLonLat, inArea, osm }: Frame): Promise<Records> {
  const mapped = (JSON.parse(raw('osm.json').toString()).osm3s?.timestamp_osm_base ?? taken('osm.json')).slice(0, 10), more: Report = {}
  const line = (g: (LonLat | null)[] = []) => g.filter((q): q is LonLat => q !== null).map((q) => pt([q.lon, q.lat]))

  // ---------- The sea: the map's shore, closed beyond the far land. The islets in it are the map's too, a drowned castle among them.
  const coastal: Osm[] = JSON.parse(raw('coast.json').toString()).elements.filter((o: Osm) => o.type === 'way').sort((a: Osm, b: Osm) => a.id - b.id)
  const corners = osm.flatMap((o) => (o.type === 'way' && o.tags?.highway ? line(o.geometry) : [])).filter((p) => inArea(p, 0)), far = (k: 0 | 1, sign: 1 | -1) => sign * Math.max(...corners.map((p) => p[k] * sign)), OUT = 5200
  const bounds: Box = [far(0, -1), far(1, -1), far(0, 1), far(1, 1)], shores = seaRings(coastal.filter((o) => o.tags?.natural === 'coastline').map((o) => ({ nodes: o.nodes!, pts: line(o.geometry) })), [bounds[0] - OUT, bounds[1] - OUT, bounds[2] + OUT, bounds[3] + OUT])
  // A pier is land. A hair wider than drawn, because many share their first points with the shore.
  const piers = { 'taken out of the sea': 0, 'only a line, or past the edge': 0 }
  let rings = shores
  for (const o of coastal.filter((x) => x.tags?.man_made === 'pier')) {
    const ring = line(o.geometry), shut = ring.length > 3 && dist(ring[0], ring[ring.length - 1]) < 0.02
    if (!shut || ring.some((p) => p[0] < bounds[0] - OUT + 1 || p[1] < bounds[1] - OUT + 1 || p[0] > bounds[2] + OUT - 1 || p[1] > bounds[3] + OUT - 1)) { piers['only a line, or past the edge']++; continue }
    rings = cutOut(rings, wider(ring.slice(0, -1), 0.1)); piers['taken out of the sea']++
  }
  rings = rings.map((r) => r.map(([x, y]): Vec => [cm(x), cm(y)])).sort((a, b) => Math.abs(area(b)) - Math.abs(area(a)))
  const isSea = shoreOf(rings)
  more['piers'] = piers
  more['sea, points of its outline'] = rings.reduce((n, r) => n + r.length, 0)

  // ---------- Buildings: outlines from the map. Heights as FRQ-16 orders them
  const outlines = (o: Osm, role: string) => (o.type === 'way' ? (role === 'outer' ? [line(o.geometry)] : []) : (o.members ?? []).filter((m) => m.role === role && m.geometry).map((m) => line(m.geometry)))
  const parts = osm.filter((o) => o.type === 'way' && o.tags?.['building:part'] && metres(o.tags.height)).map((o) => ({ ring: line(o.geometry), h: metres(o.tags!.height)! })), left = { 'no closed outline': 0, 'only a roof': 0 }
  const list: Known[] = osm.filter((o) => o.tags?.building && o.tags.building !== 'no' && o.tags.location !== 'underground').sort((a, b) => a.id - b.id || (a.type < b.type ? -1 : 1)).flatMap((o): Known[] => {
    const t = o.tags!
    if (['roof', 'carport'].includes(t.building)) { left['only a roof']++; return [] }
    const { rings: outer, open } = closeRings(outlines(o, 'outer')), inner = closeRings(outlines(o, 'inner')).rings
    left['no closed outline'] += open
    return outer.map((r) => simplify(r, 0.2)).filter((r) => r.length >= 3 && Math.abs(area(r)) > 6 && inArea(r[0], 150)).map((ring, i) => {
      const size = Math.abs(area(ring)), p = ring.reduce((a, q): Vec => [a[0] + q[0] / ring.length, a[1] + q[1] / ring.length], [0, 0] as Vec), floors = metres(t['building:levels'])
      // A part of the building that is as large as the building, with a height of its own, gives the building's height.
      const h = metres(t.height) ?? parts.find((x) => Math.abs(area(x.ring)) > size * 0.8 && Math.abs(area(x.ring)) < size * 1.25 && inside(p, x.ring))?.h
      return { id: `${o.type[0]}${o.id}${i ? `.${i}` : ''}`, p, size, ring, holes: inner.map((q) => simplify(q, 0.2)).filter((q) => q.length >= 3 && Math.abs(area(q)) > 4 && inside(q[0], ring)), h: h ? cm(h) : floors ? cm(floors * STOREY) : 0, how: h ? 'mapped' : floors ? 'floors' : 'unknown' }
    })
  })
  more['building heights from neighbours, tried on known buildings'] = giveHeights(list)
  more['buildings left out'] = left
  const walls = new Grid<Known>(25)
  for (const b of list) { const xs = b.ring.map((p) => p[0]), ys = b.ring.map((p) => p[1]); walls.add(b, Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)) }

  // A street through a building: the building stays, with a way cut through it. The floors over the passage are lost, because a building here is one outline from the ground up.
  const PASSAGE = 6 /* ASSUMED, metres wide */, cut = { buildings: 0, passages: 0 }, stands = list.flatMap((b): Building[] => {
    let rings = [b.ring, ...b.holes]
    const before = cut.passages
    for (const o of osm) {
      // Only ways the game rides: a yard behind a gate or a way on foot leaves the wall as it is.
      if (o.type !== 'way' || o.tags?.tunnel !== 'building_passage' || !o.geometry || !['residential', 'living_street', 'unclassified', 'tertiary', 'secondary', 'primary', 'cycleway'].includes(o.tags.highway)) continue
      const way = line(o.geometry), l = new Line(way)
      if (!inside(l.place(l.length / 2).p, b.ring) || b.holes.some((h) => inside(l.place(l.length / 2).p, h))) continue
      cut.passages++
      for (let i = 1; i < way.length; i++) { const [p, q] = [way[i - 1], way[i]], L = dist(p, q), u = [(q[0] - p[0]) / L, (q[1] - p[1]) / L], at = (from: Vec, on: number, off: number): Vec => [from[0] + u[0] * on - u[1] * off, from[1] + u[1] * on + u[0] * off], half = PASSAGE / 2; rings = cutOut(rings, [at(p, -2, half), at(p, -2, -half), at(q, 2, -half), at(q, 2, half)]) }
    }
    if (cut.passages === before) return [b]
    cut.buildings++
    const outer = rings.filter((r) => !rings.some((o) => o !== r && inside(r[0], o)) && Math.abs(area(r)) > 6)
    return outer.map((ring) => ({ ring: ring.map(([x, y]): Vec => [cm(x), cm(y)]), holes: rings.filter((h) => h !== ring && inside(h[0], ring)), h: b.h, how: b.how }))
  })
  more['buildings cut open where a street goes through'] = cut
  const factsTally: Record<string, number> = {}
  giveFromMap(stands, osm, pt, factsTally)
  more['what the map says of buildings'] = factsTally

  const opened = openings(osm, line, (p) => inArea(p))
  more['ways onto a bikeway at a crossing or a lowered kerb, added'] = opened.list.length

  // The ground is fitted to every way the map lets one ride or walk along, between the points they share, and to everything with a roof.
  const roads = osm.filter((o) => { const t = o.tags; return o.type === 'way' && t?.highway && o.geometry && t.area !== 'yes' && !['private', 'no'].includes(t.access) && (/^((trunk|primary|secondary|tertiary)(_link)?|residential|unclassified|living_street|cycleway|pedestrian)$/.test(t.highway) || (t.highway === 'service' && t.name && !t.service) || (['path', 'footway'].includes(t.highway) && ['yes', 'designated'].includes(t.bicycle))) }).sort((a, b) => a.id - b.id)
  const uses = new Map<number, number>(), ids = new Map<number, number>(), pieces: Piece[] = [], number = (k: number) => { if (!ids.has(k)) ids.set(k, ids.size); return ids.get(k)! }
  for (const o of roads) o.nodes!.forEach((k, i) => uses.set(k, (uses.get(k) ?? 0) + (i === 0 || i === o.nodes!.length - 1 ? 2 : 1)))
  for (const o of roads) {
    const pts = line(o.geometry), off = inTunnel(o.tags!) || (o.tags!.bridge ?? 'no') !== 'no'
    let run: number[] = []
    const flush = () => { if (run.length > 1) { const l = new Line(run.map((i) => pts[i])); if (l.length > 0.5) pieces.push({ a: number(o.nodes![run[0]]), b: number(o.nodes![run[run.length - 1]]), line: l, off }) } run = [] }
    pts.forEach((p, i) => { if (!inArea(p, 100)) return flush(); run.push(i); if (run.length > 1 && uses.get(o.nodes![i])! > 1) { flush(); run = [i] } })
    flush()
  }
  const roofs = osm.filter((o) => o.tags?.building && o.tags.building !== 'no' && o.tags.location !== 'underground').map((o) => closeRings([...outlines(o, 'outer'), ...outlines(o, 'inner')]).rings).filter((r) => r.length)
  const ground = fitGround(raw(HEIGHTS.file), { toLocal: (lon, lat) => pt([lon, lat]), isSea, bounds, roofs, pieces, junctions: ids.size })
  Object.assign(more, ground.report)

  // ---------- Bridges. Nobody measured one, and the heights are of the ground beside it: a deck is a straight line between its ends, clear of what it crosses. Its grade is not known.
  const beds: Records['road'] = (graph) => { const h = ground.road(graph), up = ramps(graph, h); return (e, s) => h(e, s) + up(e, s) }
  const decks: Records['decks'] = (graph, land) => Object.fromEntries(graph.edges.filter((e) => e.src.bridge && e.src.kind !== 'freeway').map((e) => { const n = Math.max(2, Math.round(e.line.length / 4) + 1), [a, b] = [e.src.a, e.src.b].map((k) => land(...graph.nodes[k])); more['bridges, metres'] = Math.round(e.line.length + Number(more['bridges, metres'] ?? 0)); return [e.id, Array.from({ length: n }, (_, i) => cm(a + ((b - a) * i) / (n - 1)))] }))
  // The way up to a bridge is as steep as we drew it, so its band is wider by that much.
  const grades: Records['grades'] = (graph, land) => { const known = ground.grades!(graph, land)!, up = ramps(graph, ground.road(graph)); return Object.fromEntries(Object.entries(known).flatMap(([id, half]) => { const e = graph.edges[Number(id)], more = Math.abs(up(e, 0) - up(e, e.line.length)) / e.line.length, all = Math.round((half + more) * 1000) / 1000; return all * 100 > LOST ? [] : [[id, all]] })) }
  // A footbridge over a street would be painted across it. The game has no height for one, so it is left out.
  const above = new Set<number>(), rideable = pieces.filter((p) => !p.off)
  for (const o of osm) if (o.type === 'way' && o.geometry && ['footway', 'path', 'pedestrian', 'steps'].includes(o.tags?.highway ?? '') && !roads.includes(o) && ((o.tags!.bridge ?? 'no') !== 'no' || Number(o.tags!.layer) > 0)) { const pts = line(o.geometry); if (rideable.some((p) => crossings(p.line.pts, pts).length)) above.add(o.id) }
  more['footbridges over a street or cycleway, left out'] = above.size

  // ---------- Names, only as the map has them. Where two records differ, the one more records have goes first
  const said = new Map<string, { en: Map<string, number>; alt: Set<string> }>()
  for (const { tags: t } of [...osm, ...JSON.parse(raw('places.json').toString()).elements] as Osm[]) {
    if (!t?.name) continue
    let one = said.get(t.name)
    if (!one) said.set(t.name, (one = { en: new Map(), alt: new Set() }))
    if (t['name:en']) one.en.set(t['name:en'], (one.en.get(t['name:en']) ?? 0) + 1)
    for (const k of ['name:az', 'alt_name', 'old_name', 'old_name:az', 'old_name:en', 'old_name:ru', 'name:ru', 'short_name']) for (const v of (t[k] ?? '').split(';')) if (v.trim()) one.alt.add(v.trim())
  }
  const names: Record<string, StreetName> = {}
  for (const [name, { en, alt }] of said) {
    const ranked = [...en].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([v]) => v).filter((v) => v !== name), others = [...new Set([...ranked.slice(1), ...[...alt].sort()])].filter((v) => v !== name && v !== ranked[0])
    if (ranked.length || others.length) names[name] = { ...(ranked.length ? { en: ranked[0] } : {}), ...(others.length ? { alt: others.join(';') } : {}) }
  }

  // ---------- Bikeways the map has twice: as a tag on the street, and as a line of their own beside it
  // The line is kept. It has the place, the side and the joins to other paths that a tag cannot give, and where the tag says which way riders go, the line agrees. The tag comes off that side of the street, as if it said `separate`.
  const closed = (t: Record<string, string> = {}) => t.highway === 'pedestrian' || t.motor_vehicle === 'no'
  const whole = (v?: string) => (/^\d+$/.test(v ?? '') ? Number(v) : null)
  /** Lanes for cars one way, in the busier direction, as counted on the map. */
  const lanesOf = (t: Record<string, string>): number | null => {
    const each = [whole(t['lanes:forward']), whole(t['lanes:backward'])].filter((v) => v !== null), all = whole(t.lanes), bus = (d: string) => whole(t[`lanes:psv${d}`]) ?? whole(t[`lanes:bus${d}`]) ?? 0
    if (isOneway(t)) return all === null ? null : Math.max(1, all - bus('') - bus(':forward') - bus(':backward'))
    // `lanes=4` without markings on a small street counts the parked cars: see pipeline/build.ts.
    return each.length ? Math.max(1, ...each) : all === null || (t.lane_markings === 'no' && ['residential', 'unclassified', 'living_street'].includes(t.highway)) ? null : Math.max(1, Math.floor((all - bus('') - bus(':forward') - bus(':backward')) / 2))
  }
  const roadOf = (t: Record<string, string>): BesideRoad => { const kmh = whole(t.maxspeed); return { cls: t.highway, mph: kmh ? Math.round((kmh / KM_PER_MILE) * 1000) / 1000 : null, lanes: lanesOf(t) } }
  /** `runs`: which way the cars of a one-way street go along its points. */
  interface Road { l: Line; has: BesideRoad; runs?: 1 | -1 }
  const road = (l: Line, t: Record<string, string>): Road => ({ l, has: roadOf(t), ...(isOneway(t) ? { runs: t.oneway === '-1' ? -1 : 1 } : {}) })
  const { lanes, more: counted } = missingLanes(osm.filter((o) => o.type === 'way' && !!o.tags && !!o.geometry && MOTOR.test(o.tags.highway ?? '') && inArea(pt([o.geometry[0].lon, o.geometry[0].lat]), 300)), lanesOf, (o) => new Line(line(o.geometry)).length)
  Object.assign(more, counted)
  const BESIDE = 16, MOST = 0.7, cycleways = osm.filter((o) => o.type === 'way' && o.tags?.highway === 'cycleway' && !inTunnel(o.tags) && o.geometry).map((o) => new Line(line(o.geometry))), doubled = { track: {} as Record<string, number>, lane: {} as Record<string, number> }, painted: Road[] = [], quiet: Line[] = [], tracks: Line[] = [], across: Record<string, number> = {}
  for (const o of osm) {
    const t = o.tags
    if (o.type !== 'way' || !t?.highway || t.highway === 'cycleway' || !o.geometry || !Object.keys(t).some((k) => k.startsWith('cycleway'))) continue
    const l = new Line(line(o.geometry)), beside = { left: 0, right: 0 }
    let inside = 0
    for (let q = 1; q < l.length; q += 2) {
      const { p, heading } = l.place(q)
      if (!inArea(p)) continue
      inside++
      const h = cycleways.map((c) => c.nearest(p)).filter((x) => x.d < BESIDE && Math.abs(Math.cos(angleDiff(x.heading, heading))) > 0.9).sort((x, y) => x.d - y.d)[0]
      if (h) beside[l.nearest(h.p).side > 0 ? 'left' : 'right']++
    }
    if (!inside) continue
    for (const side of ['left', 'right'] as const) {
      const type = t[`cycleway:${side}`] ?? t['cycleway:both'] ?? t.cycleway, other = side === 'left' ? 'right' : 'left', name = t.name ?? 'no name', metres = Math.round(inside * 2)
      if (!['lane', 'track'].includes(type)) continue
      if (beside[side] / inside >= MOST) {
        // What `both` or a bare `cycleway` says of the other side stays said.
        const rest = t[`cycleway:${other}`] ?? t['cycleway:both'] ?? t.cycleway
        if (rest) t[`cycleway:${other}`] = rest
        for (const k of ['cycleway', 'cycleway:both', `cycleway:${side}:oneway`]) delete t[k]
        t[`cycleway:${side}`] = 'separate'
        const row = doubled[type as 'track' | 'lane']; row[name] = (row[name] ?? 0) + metres;
        // Paint beside a street closed to cars is paint beside nobody: docs/design/baku-safety-ruling.md, Amendment 3.
        if (type === 'lane' && !closed(t)) painted.push(road(l, t)); else (type === 'track' ? tracks : quiet).push(l)
      } else if (beside[other] / inside >= MOST) across[name] = (across[name] ?? 0) + metres
    }
  }
const all = (c: Record<string, number>) => Object.values(c).reduce((x, y) => x + y, 0)
  /** Does this street run along here, not just near its end? */
  const along = (q: { p: Vec; heading: number }, l: Line) => { const h = l.nearest(q.p); return h.d < BESIDE && h.s > 0 && h.s < l.length && Math.abs(Math.cos(angleDiff(h.heading, q.heading))) > 0.9 }
  // One cycleway can pass from beside cars to beside a street closed to them. It is cut there, so that neither part speaks for the other.
  const borders = new Map<number, Set<'cars' | 'none'>>()
  for (const o of osm) if (o.type === 'way' && o.tags?.highway === 'cycleway' && o.geometry && (quiet.length || painted.length)) line(o.geometry).forEach((p, i, all) => {
    if (!i || dist(p, all[i - 1]) < 0.01) return
    const l = new Line([all[i - 1], p]), q = l.place(l.length / 2), beside = painted.some((s) => along(q, s.l)) ? 'cars' : quiet.some((s) => along(q, s)) ? 'none' : null
    if (beside) for (const k of [o.nodes![i - 1], o.nodes![i]]) borders.set(k, (borders.get(k) ?? new Set()).add(beside))
  })
  const cuts = new Set([...opened.cuts, ...[...borders].filter(([, b]) => b.size > 1).map(([k]) => k)])
  more['bikeways drawn twice on the map'] = { 'tag dropped, the line beside the street kept, metres': all(doubled.track) + all(doubled.lane), 'line on the other side from the tag, both kept, metres': all(across) }
  more['drawn twice, the tag says a track, metres'] = doubled.track
  more['drawn twice, the tag says a painted lane, metres'] = doubled.lane
  more['line on the other side from the tag, metres'] = across

  // ---------- Streets: bikeways, limits, who must stop
  const bikeways = mapBikeways(osm, pt, mapped), ways = new Map(osm.filter((o) => o.type === 'way' && o.tags?.highway).map((o) => [o.id, o]))
  const limit = (e: PackEdge): number | null => { const v = ways.get(e.way)?.tags?.maxspeed ?? ''; return /^\d+$/.test(v) ? Number(v) : null }
  const inferred = (e: PackEdge) => { const t = ways.get(e.way)!.tags!, b = bikeways.read(t); return (b.along || b.against) && !b.said }
  const cycled = { away: 0, track: 0, quiet: 0, both: 0, unsaid: 0 }, runs = { said: 0, inferred: 0 }, signs = { stop: 0, 'give way': 0, 'two at one street end': 0, 'not at the end of a street': 0 }, ends = { signal: 0, stop: 0, 'give way': 0, 'not known': 0 }
  const tenth = (v: number) => Math.round(v * 10) / 10
  const fit: Records['fit'] = (streets, data) => {
    const { edges } = streets, guessed: number[] = []
    edges.forEach((edge, id) => {
      if (edge.kind !== 'street') return
      const bike = bikeways.of(edge), kmh = limit(edge)
      if (bike) { data.bike[id] = bike; const long = new Line(edge.pts).length / 1000; if (inferred(edge)) { guessed.push(id); runs.inferred += long } else runs.said += long }
      if (kmh) data.speed[id] = { mph: Math.round((kmh / KM_PER_MILE) * 1000) / 1000, assumedDefault: false, date: mapped }
    })
    data.bikeInferred = guessed
    const old = line(byId(QUARTER).geometry), within = { walled: 0, roundabout: 0 }
    for (const e of edges) {
      const l = new Line(e.pts), n = Math.max(2, Math.round(l.length / 4))
      if (Array.from({ length: n }, (_, i) => l.place(((i + 0.5) / n) * l.length).p).filter((p) => inside(p, old)).length >= n / 2) { e.walled = true; within.walled += l.length }
      if (['roundabout', 'circular'].includes(ways.get(e.way)?.tags?.junction ?? '')) { e.roundabout = true; within.roundabout += l.length }
    }
    // Which streets have a line of their own for bikes beside them? The nearest street to that line, not the one behind it.
    const hands = { left: 0, right: 0, both: 0 }, lines = edges.filter((e) => e.kind === 'street').map((e) => ({ e, l: new Line(e.pts) })), own = edges.filter((e) => e.cls === 'cycleway' && e.kind === 'path' && !e.bridge).map((e) => new Line(e.pts))
    for (const { e, l } of lines) {
      const n = Math.max(3, Math.round(l.length / 4)), on = { left: 0, right: 0 }
      for (let i = 0; i < n; i++) {
        const q = l.place(((i + 0.5) / n) * l.length), hand = { left: false, right: false }
        for (const c of own) if (along(q, c)) { const h = c.nearest(q.p), side = l.nearest(h.p).side > 0 ? 'left' : 'right'; if (!hand[side] && !lines.some((o) => o.e !== e && along({ p: h.p, heading: q.heading }, o.l) && o.l.nearest(h.p).d < h.d - 1)) hand[side] = true }
        if (hand.left) on.left++
        if (hand.right) on.right++
      }
      const left = on.left >= n / 2, right = on.right >= n / 2
      if (left || right) { e.bikewayOn = left && right ? 'both' : left ? 'left' : 'right'; hands[e.bikewayOn] += l.length }
    }
    more['streets with a bikeway of its own beside them, metres, by the hand of their points'] = { left: Math.round(hands.left), right: Math.round(hands.right), both: Math.round(hands.both) }
    // The two halves of a road, drawn as two one-way streets: where our widths would lay one over the other, each gets its share of what the map leaves between them, and what the other cannot do with less than is not there to share. Not where they run into one: the 15th percentile, as for the walls.
    const wide = lines.filter(({ e }) => e.oneway && !e.roundabout).map(({ e, l }) => { const b = data.bike[edges.indexOf(e)], wide = (x: PackEdge) => 2 * sectionOf(x, b?.f ?? null, b?.b ?? null).left; return { e, l, w: wide(e), least: wide({ ...e, fits: 0 }) } }), narrowed: [PackEdge, number][] = []
    let tight = 0
    for (const { e, l, w } of wide) {
      const n = Math.max(3, Math.round(l.length / 3)), room = Array.from({ length: n }, (_, i) => { const q = l.place(((i + 0.5) / n) * l.length); return Math.min(...wide.filter((o) => o.e !== e).map((o) => { const h = o.l.nearest(q.p); return h.s > 0 && h.s < o.l.length && Math.cos(angleDiff(h.heading, q.heading)) < -0.9 ? Math.min((2 * h.d * w) / (w + o.w), 2 * h.d - o.least) : Infinity })) }).sort((a, b) => a - b)[Math.floor(n * 0.15)]
      if (room < w) { narrowed.push([e, cm(room)]); tight += l.length }
    }
    for (const [e, room] of narrowed) e.fits = room
    more['one-way halves of a road with less room than our widths, metres'] = Math.round(tight)
    more['inside the old town, metres'] = Math.round(within.walled); more['in roundabouts, metres'] = Math.round(within.roundabout)
    // What parts a cycleway from the cars beside it? The map settles it where the street's own tag says a track. Where that tag says a painted lane, the map contradicts itself. Where nothing is said, nobody knows, unless people on foot are sent there too or it is paved unlike the street: then it is not a strip of the road.
    // Unsettled is never "away from traffic": `disputed`, and scored as a lane. `unsaid` tells the two reasons apart.
    const FEW = 1 / 3
    const streetsBy = new Grid<Road & { surface?: string; service?: true }>(50), put = (s: Road & { surface?: string; service?: true }) => { const xs = s.l.pts.map((p) => p[0]), ys = s.l.pts.map((p) => p[1]); streetsBy.add(s, Math.min(...xs) - BESIDE, Math.min(...ys) - BESIDE, Math.max(...xs) + BESIDE, Math.max(...ys) + BESIDE) }
    // Service ways are mostly not in the pack. They do not make a path doubtful by themselves, and where it is, they count among what runs beside it.
    for (const { tags: t, geometry } of ways.values()) if (t!.highway === 'service' && geometry && !closed(t) && !inTunnel(t!) && !['no', 'private'].includes(t!.access)) { const l = new Line(line(geometry)); if (l.length > 0.5) put({ ...road(l, t!), service: true }) }
    edges.forEach((e) => { if (e.kind !== 'street' || e.cls === 'service' || closed(ways.get(e.way)?.tags)) return; const t = ways.get(e.way)!.tags!; put({ ...road(new Line(e.pts), t), ...(isOneway(t) ? { runs: 1 as const } : {}), surface: t.surface }) })
    edges.forEach((edge, id) => {
      if (edge.cls !== 'cycleway') return
      const l = new Line(edge.pts), t = ways.get(edge.way)?.tags ?? {}, n = Math.max(3, Math.round(l.length / 4)), at = Array.from({ length: n }, (_, i) => l.place(((i + 0.5) / n) * l.length)), share = (f: (q: { p: Vec; heading: number }) => boolean) => at.filter(f).length / n
      const inPaint = share((q) => painted.some((s) => along(q, s.l))) >= FEW, inTrack = share((q) => tracks.some((s) => along(q, s))) >= FEW, inQuiet = share((q) => quiet.some((s) => along(q, s))) >= FEW
      const apart = t.foot === 'designated' || t.foot === 'yes' || inTunnel(t) || (t.bridge ?? 'no') !== 'no', next = !apart && share((q) => [...streetsBy.near(q.p[0], q.p[1], q.p[0], q.p[1])].some((s) => !s.service && !(t.surface && s.surface && t.surface !== s.surface) && along(q, s.l))) >= FEW
      const kind = inPaint ? 'both' : inTrack ? 'track' : inQuiet ? 'quiet' : next ? 'unsaid' : 'away', km = l.length / 1000
      cycled[kind] += km
      if (kind === 'away') return
      // What runs beside a doubtful one, for the score: whatever does so for a third of it, or all there is where nothing reaches a third.
      let beside: BesideRoad[] | undefined
      if (kind === 'both' || kind === 'unsaid') {
        const seen = new Map<string, number>()
        for (const q of at) for (const k of new Set((kind === 'both' ? painted : [...streetsBy.near(q.p[0], q.p[1], q.p[0], q.p[1])]).filter((s) => along(q, s.l)).map((s) => JSON.stringify(s.runs ? { ...s.has, along: Math.cos(angleDiff(s.l.nearest(q.p).heading, q.heading)) > 0 ? s.runs : -s.runs } : s.has)))) seen.set(k, (seen.get(k) ?? 0) + 1)
        const most = [...seen].filter(([, c]) => c / n >= FEW), list = most.length ? most : [...seen]
        beside = list.map(([k]) => k).sort().map((k) => JSON.parse(k) as BesideRoad)
      }
      const bike: PackBike = { type: kind === 'track' ? 'separated' : 'lane', parkingBarrier: false, barrier: '', year: 0, disputed: kind === 'both' || kind === 'unsaid', date: mapped, ...(kind === 'unsaid' ? { unsaid: true as const } : {}), ...(kind === 'quiet' ? { carfree: true as const } : {}), ...(beside ? { beside } : {}) }
      data.bike[id] = { f: bike, b: edge.oneway ? null : bike }
    })
    const nodes = osm.filter((o) => o.type === 'node' && o.tags?.highway).sort((a, b) => a.id - b.id), at = (o: Osm) => pt([o.lon!, o.lat!])
    data.signals = nodes.filter((o) => o.tags!.highway === 'traffic_signals').map(at).filter((p) => inArea(p)).sort((a, b) => a[0] - b[0] || a[1] - b[1])
    const g = new LaneGraph(streets, data), stops = new Set<string>(), yields = new Set<string>()
    for (const o of nodes) if (['stop', 'give_way'].includes(o.tags!.highway)) {
      const p = at(o), facing = o.tags!.direction
      if (!inArea(p)) continue
      let best = 40, key = ''
      for (const e of g.near(p[0], p[1], p[0], p[1])) {
        const h = e.line.nearest(p)
        if (e.src.kind !== 'street' || h.d > 3) continue
        for (const dir of [1, -1] as Dir[]) {
          const a = g.approachOf(e.id, dir), to = dir === 1 ? e.line.length - h.s : h.s
          if (!a || !g.carMay(e, dir) || to >= best || g.junctions[a.junction].approaches.length < 3) continue
          // "Forward" is the way the street is drawn on the map.
          if (facing) { const drawn = new Line(line(ways.get(e.src.way)!.geometry)).nearest(p).heading, along = Math.cos(angleDiff(h.heading + (dir === 1 ? 0 : Math.PI), drawn)) > 0; if (along !== (facing === 'forward')) continue }
          best = to; key = `${e.id}:${g.end(e, dir)}`
        }
      }
      if (!key) { signs['not at the end of a street']++; continue }
      const set = o.tags!.highway === 'stop' ? stops : yields
      if (stops.has(key) || yields.has(key)) signs['two at one street end']++
      if (set === yields && stops.has(key)) continue
      yields.delete(key); set.add(key); signs[set === stops ? 'stop' : 'give way']++
    }
    // Every other end of a street, or of a cycleway that meets one, has nothing on the map: nobody knows, and the pack says so.
    const unsure = new Set<string>()
    for (const j of g.junctions) if (j.approaches.length > 2 && j.approaches.some((a) => edges[a.edge].kind === 'street')) for (const a of j.approaches) {
      const key = `${a.edge}:${g.end(g.edges[a.edge], a.dir)}`
      if (stops.has(key)) ends.stop++; else if (yields.has(key)) ends['give way']++; else if (j.signal) ends.signal++; else { unsure.add(key); ends['not known']++ }
    }
    const pairs = (keys: Set<string>) => [...keys].map((k) => { const [edge, node] = k.split(':').map(Number); return { node, edge } }).sort((a, b) => a.edge - b.edge || a.node - b.node)
    data.stops = pairs(stops); data.yields = pairs(yields); data.unsure = pairs(unsure)
    data.onto = opened.list.map(({ p, leaves, by, reaches, crossing, kerb }): Onto => {
      const [bikeway, street] = ([[p, 'path'], [leaves, 'street']] as const).map(([at, kind]) => { const node = streets.nodes.findIndex((q, n) => dist(q, at) < 0.05 && edges.some((e) => e.kind === kind && (kind === 'street' || e.cls === 'cycleway') && (e.a === n || e.b === n))); if (node < 0) throw new Error(`the map leads from a street onto a bikeway at ${p}, and the pack has no point of the ${kind} there`); return node })
      return { street, bikeway, by, reaches, ...(crossing ? { crossing } : {}), ...(kerb ? { kerb } : {}) }
    }).sort((a, b) => a.bikeway - b.bikeway || a.street - b.street)
    data.crosswalks = nodes.filter((o) => o.tags!.highway === 'crossing' && (o.tags!['crossing:markings'] ? o.tags!['crossing:markings'] !== 'no' : ['marked', 'zebra', 'uncontrolled', 'traffic_signals'].includes(o.tags!.crossing))).map(at).filter((p) => inArea(p))
  }

  // ---------- Trees: only the map's own. No kinds, no sizes
  const SPACING = 8, planted = { 'mapped one by one': 0, 'along a mapped row, 8 m apart by assumption': 0, 'inside a building, left out': 0, 'in the sea, left out': 0, 'on a mapped tree already, left out': 0, 'at the kerb of a street that is green from orbit, places invented': 0 }
  const orbit = openGreen(raw('green.bin.gz')), green = (p: Vec) => orbit.at(...toLonLat(...p)), orbitBox = [...pt([orbit.west, orbit.south]), ...pt([orbit.east, orbit.north])] as [number, number, number, number]
  const trees: Records['trees'] = (graph, kept) => {
    const out: PackTile['trees'] = [], stand = new Grid<Vec>(10), blocks = new Grid<Vec[]>(25)
    for (const { ring } of kept) { const xs = ring.map((p) => p[0]), ys = ring.map((p) => p[1]); blocks.add(ring, Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)) }
    const put = (p: Vec, what: Exclude<keyof typeof planted, `${string}left out`>, apart: number) => {
      if (!inArea(p, 0)) return
      if (isSea(...p)) { planted['in the sea, left out']++; return }
      if ([...blocks.around(p, 0)].some((r) => inside(p, r))) { planted['inside a building, left out']++; return }
      if ([...stand.around(p, apart)].some((q) => dist(p, q) < apart)) { planted['on a mapped tree already, left out']++; return }
      stand.add(p, p[0], p[1]); planted[what]++; out.push([p[0], p[1], 0, 0])
    }
    const all: Osm[] = JSON.parse(raw('parks.json').toString()).elements
    for (const o of all.filter((x) => x.type === 'node' && x.tags?.natural === 'tree').sort((a, b) => a.id - b.id)) put(pt([o.lon!, o.lat!]), 'mapped one by one', 0.5)
    for (const o of osm.filter((x) => x.type === 'way' && x.tags?.natural === 'tree_row' && x.geometry).sort((a, b) => a.id - b.id)) {
      const row = new Line(line(o.geometry)), n = Math.max(1, Math.round(row.length / SPACING))
      for (let i = 0; i <= n; i++) { const { p } = row.place((row.length * i) / n); put([cm(p[0]), cm(p[1])], 'along a mapped row, 8 m apart by assumption', SPACING / 2) }
    }
    for (const p of lineStreets(green, graph)) put(p, 'at the kerb of a street that is green from orbit, places invented', 6)
    return { trees: out, species: ['(none)'] }
  }

  /** Palms are planted by the water only: so many metres from the sea. */
  const BY_SEA = 260
  const parkTrees: Records['parkTrees'] = (_, { trees: street }, stand) => {
    const near = (p: Vec) => Array.from({ length: 8 }, (_, k) => [p[0] + BY_SEA * Math.cos((k * Math.PI) / 4), p[1] + BY_SEA * Math.sin((k * Math.PI) / 4)] as Vec).some((q) => isSea(...q))
    const { trees, left } = plantGreen((p) => (inArea(p, 0) ? green(p) : -1), orbitBox, stand, street.map((t) => [t[0], t[1]]), near)
    return { trees, left, observed: dayOf(orbit.item), unread: trees.length, kinds: 'invented: the picture from orbit shows that something green grows there, not what' }
  }

  // ---------- Sights that can be seen from far away
  const byId = (id: string) => { const o = osm.find((x) => x.type[0] === id[0] && x.id === Number(id.slice(1))); if (!o) throw new Error(`the map no longer has the sight ${id}`); return o }
  const TOWERS = ['w253081850', 'w253082095', 'w253081914', 'w299418016'], QUARTER = 'w152190481', GATE = 'n4827120023'
  /** ASSUMED, metres along the wall that stay open: at the gate, at a street, at a path. */
  const OPEN = { gate: 12, street: 9, path: 5 }
  const landmarks: Records['landmarks'] = (kept, streets) => {
    const out = TOWERS.map((id): Landmark => { const b = list.find((k) => k.id === id), building = b ? kept.findIndex((k) => k.ring === b.ring) : -1; if (!b || building < 0) throw new Error(`the map no longer has the sight ${id}`); return { id, name: byId(id).tags!.name, kind: 'tower', pts: b.ring, h: b.h, how: b.how, building } })
    // The map has no walls round the Old City, only the outline of the quarter. INFERRED: they follow it, as its one mapped gate stands 1 m from it. Which parts still stand, and how high, the map does not say: height 0, unknown.
    const quarter = byId(QUARTER), gate = byId(GATE), ring = line(quarter.geometry), wall = new Line(ring), at = wall.nearest(pt([gate.lon!, gate.lat!]))
    if (at.d > 5) throw new Error('the gate of the Old City is no longer on its outline')
    const gaps: [number, number][] = [[at.s - OPEN.gate / 2, at.s + OPEN.gate / 2]]
    for (const { pts, wide } of [...streets.edges.map((e) => ({ pts: e.pts, wide: e.kind === 'street' ? OPEN.street : OPEN.path })), ...streets.walks.map((w) => ({ pts: w.pts, wide: OPEN.path }))]) for (const s of crossings(ring, pts)) gaps.push([s - wide / 2, s + wide / 2])
    const piece = (from: number, to: number): Vec[] => [wall.place(from).p, ...wall.pts.filter((_, i) => wall.at[i] > from + 0.1 && wall.at[i] < to - 0.1), wall.place(to).p].map(([x, y]) => [cm(x), cm(y)])
    let from = 0, n = 0
    for (const [a, b] of [...gaps.sort((p, q) => p[0] - q[0]), [wall.length, wall.length]]) { if (a - from > 3) out.push({ id: `${QUARTER}.${n++}`, name: quarter.tags!.name, kind: 'wall', pts: piece(from, a), h: 0, how: 'unknown' }); from = Math.max(from, b) }
    out.push({ id: GATE, name: gate.tags!.name, kind: 'gate', pts: [wall.place(gaps.find(([a, b]) => a < at.s && b > at.s)![0]).p, wall.place(at.s + OPEN.gate / 2).p].map(([x, y]): Vec => [cm(x), cm(y)]), h: 0, how: 'unknown' })
    return out
  }

  const sources = {
    streets: { name: '© OpenStreetMap contributors', licence: 'ODbL 1.0', taken: taken('osm.json'), url: 'https://www.openstreetmap.org/copyright' },
    ground: { name: HEIGHTS.name, licence: HEIGHTS.licence, taken: taken(HEIGHTS.file), url: HEIGHTS.page, notice: HEIGHTS.notice },
    parkTrees: { name: `Copernicus Sentinel-2, picture of ${dayOf(orbit.item)}`, licence: 'Copernicus Sentinel data, free, full and open', taken: taken('green.bin.gz'), url: `https://planetarycomputer.microsoft.com/api/stac/v1/collections/sentinel-2-l2a/items/${orbit.item}`, notice: `Contains modified Copernicus Sentinel data ${dayOf(orbit.item).slice(0, 4)}` },
  }
  return {
    surface: ground.surface, far: ground.far, road: beds, decks, grades, sea: { rings, level: ground.sea }, buildings: stands.map(({ ring, holes, h, how, facts }) => ({ ring, holes, h, how, ...(facts ? { facts } : {}) })), kerbside: [], plain: (name) => name.toLowerCase(),
    ...RULES, above, turned: TURNED, cuts, lanes, names, searched: ['name:az', 'name:ru', 'old_name:en', 'old_name:ru'], landmarks, fit, trees, parkTrees,
    walk: (t) => {
      const shut = ['no', 'dismount'].includes(t.bicycle) || (t.highway !== 'service' && ['no', 'private'].includes(t.access) && !t.bicycle), may = ['yes', 'designated', 'permissive'].includes(t.bicycle)
      const shape = t.highway !== 'pedestrian' ? undefined : t.area === 'yes' ? 'square' : 'street'
      return { ...(t.name ? { name: t.name } : {}), ...(shut ? { bikes: 'no' as const } : may || t.highway === 'service' ? {} : { bikes: 'unsaid' as const }), ...(shape ? { shape } : {}) }
    },
    // Pieces with another limit, or where the map is surer which way a bikeway runs, are not one street.
    bikeways: bikeways.read, tell: (e) => `${bikeways.tell(e)}|${limit(e)}|${inferred(e) ? '?' : ''}`,
    dates: { parkTrees: dayOf(orbit.item), bikeways: mapped, speeds: mapped, stops: mapped, signals: mapped, buildings: mapped },
    tally: {
      get bikeways() { return { 'which way bikeways on streets run, km': { 'the map says': Math.round(runs.said * 10) / 10, 'inferred, the map does not say': Math.round(runs.inferred * 10) / 10 }, 'cycleways, km': { 'apart from any street': tenth(cycled.away), 'beside a street, a track by its tag': tenth(cycled.track), 'beside a street, a painted lane by its tag': tenth(cycled.both), 'beside a street closed to cars, a painted lane by its tag': tenth(cycled.quiet), 'beside a street, the map does not say what parts them': tenth(cycled.unsaid) } } },
      get joins() { return { 'signs on the map': signs, 'street ends by who must stop': ends } }, get trees() { return planted }, more,
    },
    sources,
    around: JSON.parse(raw('around.json').toString()).elements, skyline: 45,
    licence: `streets.json, city.json, ground.bin, far.bin, skyline.json, outskirts.json, overview.bin and tiles contain information from OpenStreetMap, © OpenStreetMap contributors, and are available under the Open Database License 1.0 (https://opendatacommons.org/licenses/odbl/1-0/).\n\nground.bin and far.bin hold ground heights, city.json holds how sure the grades worked out from them are and how high bridges stand, the files in tiles hold how high each shop sign hangs above zero, and pack.json holds the height of the sea. The heights are estimates: we fitted them to the streets. They stay under the terms of their source (${HEIGHTS.licence}). Whoever passes any of these five on, changed or not, must keep the words below and ask the same of the next.\n${HEIGHTS.notice}\n\nWhere trees stand that the map does not have, in tiles, follows how green the ground is in a picture of ${dayOf(orbit.item)}. Contains modified Copernicus Sentinel data ${dayOf(orbit.item).slice(0, 4)}.\n\nMade by pipeline/build.ts in the project this pack comes with.\n`,
    joins: () => { for (const o of opened.list) console.log('onto a bikeway', o.cycleway, 'from the point', o.from, 'on', ways.get(o.street)?.tags?.name ?? '', o.street, toLonLat(...o.p).map((v) => v.toFixed(5)).join(', '), o.metres, 'm', o.by, o.reaches ? 'reaches it' : 'comes near', 'crossing:', o.crossing ?? '-', 'kerb:', o.kerb ?? '-'); console.log(count(list, (b) => b.how)) },
  }
}
