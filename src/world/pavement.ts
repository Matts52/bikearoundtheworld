// The shape of the sidewalks: where they are, how high they stand, and where kerb ramps cut them. Worked out from the lane graph and building outlines.
// Widths, corner curves and ramps are INFERRED, drawn by rule and not surveyed. The slab, the painted ground, feet, wheels and poles all read this one shape.
import type { Vec } from '../geo/coords.ts'
import { clamp, dist, Grid, within } from '../geo/polyline.ts'
import type { City } from './city.ts'
import type { Edge } from './graph.ts'
import type { Deck } from './ground.ts'
import type { PackTile } from './pack.ts'
import { BESIDE, stripAt } from './strips.ts'
import { walksOf } from './walks.ts'

/** Metres. Heights, joints and ramps are guesses at common San Francisco practice. */
export const SLAB = { high: 0.15, kerb: 0.15, curve: 3, reach: 3.5, widest: 8, ramp: 0.6, flare: 0.9, run: 1.8, lip: 0.01 }
/** A street seen from a point: metres along it and out from its kerb, and which way it runs there. */
export interface Seen { edge?: number; s: number; out: number; side: 1 | -1; ux: number; uy: number }
export interface Spot {
  /** Metres to the nearest road, path or track: negative on it. Corners are rounded. */
  road: number
  /** Metres past the back of the sidewalk: negative on it. */
  walk: number
  /** Is this ground that a rounded corner gives to the road? */
  cut: boolean
  /** Is this ground in the middle of a junction, between the short links that cross it? It counts as road. */
  open: boolean
  median: boolean
  /** Metres to a wall that the sidewalk runs up to, or Infinity. */
  wall: number
  /** The street this belongs to, and the one it meets at a corner. */
  a: Seen | null; b: Seen | null
}
/** One end of a crosswalk: where it meets the kerb, the way out of the road, and how far the ramp runs. */
export interface Ramp { p: Vec; n: Vec; run: number }
/** A street or path as the search for the nearest place on it reads it: numbers in a row and answers that never change, worked out once. */
interface Kerb { e: Edge; /** For each piece: where it starts, which way it runs, its length and the metres before it. */ line: Float64Array; box: Box; left: number; pad: number; path: boolean; street: boolean; main: boolean; /** No sidewalk and no strip beside a bikeway (strips.ts) reaches further from this kerb, metres. */ most: number; deck: Deck | undefined }
interface Near { kerbs: Kerb[]; /** How many of them are streets. */ streets: number; tracks: [Vec, Vec][]; ramps: Ramp[] | null }
interface Side { out: number; gx: number; gy: number; curve: number }

const CELL = 8
/** A bridge lower than this over the ground leaves no room for a sidewalk under it, metres. */
const LOW = 2.2
/** Metres. */
const THIN = 1
/** Kept clear each side of the middle of a streetcar track, metres. */
export const TRACK = 2

type Box = [number, number, number, number]
const boxOf = (a: Vec, b: Vec, pad = 0): Box => [Math.min(a[0], b[0]) - pad, Math.min(a[1], b[1]) - pad, Math.max(a[0], b[0]) + pad, Math.max(a[1], b[1]) + pad]

/** Walls are known only on the tiles that are open. Without one a sidewalk has its own width. */
export class Pavement {
  private city: City
  private cells = new Map<number, Near>()
  private walls = new Grid<[Vec, Vec]>(12)
  private tracks = new Grid<[Vec, Vec]>(20)
  private ends = new Grid<{ end: Vec; n: Vec; width: number }>(20)
  private parks = new Grid<Vec[]>(40)
  private backs: (Float32Array | undefined)[] = []
  private medians: (boolean | undefined)[] = []
  private kerbs: (Kerb | undefined)[] = []
  constructor(city: City) {
    this.city = city
    const add = (grid: Grid<[Vec, Vec]>, a: Vec, b: Vec, pad = 0) => grid.add([a, b], ...boxOf(a, b, pad))
    for (const { ring } of city.streets.areas) { const xs = ring.map((p) => p[0]), ys = ring.map((p) => p[1]); this.parks.add(ring, Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)) }
    for (const t of city.streets.tracks) for (let i = 1; i < t.length; i++) add(this.tracks, t[i - 1], t[i], 6)
    for (const c of walksOf(city.graph).crossings.values()) {
      const [p, q] = c.line.pts, L = dist(p, q)
      if (L < 3) continue
      for (const [end, from] of [[p, q], [q, p]]) {
        const side = c.edge.line.nearest(end).side > 0 ? 1 : -1
        if (c.edge.src.cls === 'service' || city.ground.decks.has(c.edge.id) || this.isMedian(c.edge, side)) continue
        this.ends.add({ end, n: [(end[0] - from[0]) / L, (end[1] - from[1]) / L], width: side > 0 ? c.edge.section.sidewalkL : c.edge.section.sidewalkR }, end[0] - 8, end[1] - 8, end[0] + 8, end[1] + 8)
      }
    }
  }
  private tiles = new Map<string, { walls: [Vec, Vec][]; box: Box | null }>()
  /** Takes note of the walls on a tile. Returns the box in which the sidewalks may now differ, or null if there are no walls. */
  open(key: string, tile: Pick<PackTile, 'buildings'>): Box | null {
    this.close(key)
    const walls = tile.buildings.flatMap((b) => b.ring.map((p, i): [Vec, Vec] => [p, b.ring[(i + 1) % b.ring.length]])), box: Box = [Infinity, Infinity, -Infinity, -Infinity]
    for (const w of walls) { const b = boxOf(...w, SLAB.widest + 1); this.walls.add(w, ...boxOf(...w)); box[0] = Math.min(box[0], b[0]); box[1] = Math.min(box[1], b[1]); box[2] = Math.max(box[2], b[2]); box[3] = Math.max(box[3], b[3]) }
    this.tiles.set(key, { walls, box: walls.length ? box : null }); this.forget(walls.length ? box : null)
    return walls.length ? box : null
  }
  close(key: string) {
    const t = this.tiles.get(key)
    if (!t) return
    for (const w of t.walls) this.walls.remove(w, ...boxOf(...w))
    this.tiles.delete(key); this.forget(t.box)
  }
  /** What was worked out with other walls is worked out again when it is next asked for. */
  private forget(box: Box | null) { if (box) for (const e of this.city.graph.near(...box)) this.backs[e.id * 2] = this.backs[e.id * 2 + 1] = undefined }
  /** Is this side of a divided street its middle? */
  isMedian(e: Edge, side: 1 | -1) {
    const key = e.id * 2 + (side > 0 ? 1 : 0)
    return (this.medians[key] ??= walksOf(this.city.graph).median(e, side))
  }
  /** Metres from the kerb to the back of the sidewalk, `i` metres along a street: to the wall where one stands close behind it. */
  back(e: Edge, side: 1 | -1, i: number): number {
    const own = side > 0 ? e.section.sidewalkL : e.section.sidewalkR, last = Math.ceil(e.line.length)
    if (own <= 0 || (!e.inner && this.isMedian(e, side))) return own
    const key = e.id * 2 + (side > 0 ? 1 : 0)
    const hits = (this.backs[key] ??= new Float32Array(last + 1).fill(-1))
    // Between a near wall and a far one, take the far one: the rest is hidden inside the building.
    let near = 0
    for (let k = Math.max(0, i - 1); k <= Math.min(last, i + 1); k++) near = Math.max(near, hits[k] < 0 ? (hits[k] = Math.fround(this.wall(e, side, Math.min(k, e.line.length), own))) : hits[k])
    if (near || !e.inner) return near || own
    // A short link inside a junction has a sidewalk only where no other street lies behind it.
    const p = e.line.place(Math.min(i, e.line.length), side * (e.section.left + own + 1)).p
    return [...this.city.graph.around(p, 1)].some((o) => o !== e && o.src.kind === 'street' && o.line.nearest(p).d < o.section.left + 2) ? 0 : own
  }
  /** Metres from the kerb to just inside a wall, or 0 if there is none close enough. */
  private wall(e: Edge, side: 1 | -1, s: number, own: number): number {
    const far = Math.min(SLAB.widest, own + SLAB.reach), p = e.line.place(s, side * (e.section.left + 0.3)).p, q = e.line.place(s, side * (e.section.left + far)).p
    let t = 2
    for (const [a, b] of this.walls.near(Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[0], q[0]), Math.max(p[1], q[1]))) t = Math.min(t, meet(p, q, a, b))
    if (t > 1) return 0
    const back = 0.3 + t * (far - 0.3)
    // Paving is never carried into a mapped park.
    if (back > own + 0.3) { const m = e.line.place(s, side * (e.section.left + (own + back) / 2)).p; if ([...this.parks.around(m, 0)].some((ring) => within(m, ring))) return 0 }
    return Math.min(SLAB.widest, back + 0.15)
  }
  private kerb(e: Edge): Kerb {
    const had = this.kerbs[e.id]; if (had) return had
    const { pts, at } = e.line, line = new Float64Array((pts.length - 1) * 6), box: Box = [Infinity, Infinity, -Infinity, -Infinity], { left, sidewalkL, sidewalkR } = e.section, path = e.src.kind === 'path', street = e.src.kind === 'street'
    for (const [x, y] of pts) { box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y) }
    for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], L = at[i + 1] - at[i]; line.set([a[0], a[1], (pts[i + 1][0] - a[0]) / L, (pts[i + 1][1] - a[1]) / L, L, at[i]], i * 6) }
    return (this.kerbs[e.id] = { e, line, box, left, pad: path ? 0.25 : 0, path, street, main: street && e.src.cls !== 'service', most: Math.max(SLAB.widest, sidewalkL, sidewalkR, this.city.settings.flushStrips ? BESIDE : 0), deck: this.city.ground.decks.get(e.id) })
  }
  /** The square asked about last: most questions come from the same one. */
  private last: Near | null = null
  private lastKey = NaN
  private near(x: number, y: number): Near {
    const i = Math.floor(x / CELL), j = Math.floor(y / CELL), key = (i + 5000) * 10007 + j + 5000
    if (key === this.lastKey) return this.last!
    let c = this.cells.get(key)
    if (!c) {
      const x0 = i * CELL, y0 = j * CELL
      if (this.cells.size > 20000) this.cells.clear()
      const kerbs = [...this.city.graph.near(x0 - 10, y0 - 10, x0 + CELL + 10, y0 + CELL + 10)].filter((e) => e.src.kind !== 'freeway' || (this.city.ground.decks.size > 0 && !e.src.bridge)).sort((a, b) => a.id - b.id).map((e) => this.kerb(e))
      c = { kerbs, streets: kerbs.filter((k) => k.street).length, tracks: [...this.tracks.near(x0, y0, x0 + CELL, y0 + CELL)], ramps: null }
      this.cells.set(key, c)
    }
    this.last = c; this.lastKey = key
    return c
  }
  private known = new Map<object, Ramp | null>()
  /** Walks from the end of a crosswalk to the kerb. */
  private ramp(e: { end: Vec; n: Vec; width: number }): Ramp | null {
    let r = this.known.get(e)
    if (r !== undefined) return r
    const at = (d: number): Vec => [e.end[0] - e.n[0] * d, e.end[1] - e.n[1] * d]
    r = null
    for (let d = -1.5; d < 6; d += 0.1) if (this.look(...at(d), false).road <= 0) { if (d > -1.4) r = { p: at(d - 0.1), n: e.n, run: e.width < 2.4 ? 1.2 : SLAB.run }; break }
    this.known.set(e, r)
    return r
  }
  /** The ramps whose kerb lies in a box. */
  ramps(x0: number, y0: number, x1: number, y1: number) {
    const out = new Set<Ramp>()
    for (const e of this.ends.near(x0, y0, x1, y1)) { const r = this.ramp(e); if (r && r.p[0] >= x0 && r.p[0] < x1 && r.p[1] >= y0 && r.p[1] < y1) out.add(r) }
    return out
  }
  /** What is at a place. With `behind` off it leaves out the back of the sidewalk, which takes longer to find. */
  at(x: number, y: number, behind = true): Spot { const { a, b, ...s } = this.look(x, y, behind); return { ...s, a: a && { ...a }, b: b && { ...b } } }
  private spot: Spot = { road: 0, walk: 0, cut: false, open: false, median: false, wall: 0, a: null, b: null }
  private sides: Side[] = []
  private seen: Seen[] = []
  /** The same without making anything: the answer is one object that the next question writes over, so read it at once and keep nothing of it. A city is asked this some hundred thousand times at a start. */
  look(x: number, y: number, behind = true): Spot {
    const near = this.near(x, y), { sides, seen, spot } = this, { kerbs } = near
    let strip = -Infinity, road = Infinity, walk = Infinity, median = false, wall = Infinity, link = false, best = Infinity, toStreet = Infinity, toPath = Infinity, corners = 0, ways = 0
    for (let k = 0; k < kerbs.length; k++) {
      const { e, line, box, left, pad, path, street, main, most, deck } = kerbs[k], bx = Math.max(box[0] - x, 0, x - box[2]), by = Math.max(box[1] - y, 0, y - box[3]), off2 = bx * bx + by * by
      // Too far to change any answer. The hand's breadth covers rounding.
      if (deck ? off2 > 401 : off2 > 144) { if (deck) continue; const least = Math.sqrt(off2) - left - pad - 0.1; if (least > road && least > (path ? toPath : toStreet) && (!behind || !main || least - most > walk) && least > most + 1 && least > SLAB.curve) continue }
      // The nearest place on the line, without making objects for every piece.
      let d2 = Infinity, ux = 1, uy = 0, s = 0, off = 0, within = false
      for (let i = 0, end = line.length; i < end; i += 6) {
        const ax = x - line[i], ay = y - line[i + 1], vx = line[i + 2], vy = line[i + 3], L = line[i + 4], along = ax * vx + ay * vy, t = along < 0 ? 0 : along > L ? L : along, dx = ax - vx * t, dy = ay - vy * t, d = dx * dx + dy * dy
        if (d < d2) { d2 = d; ux = vx; uy = vy; s = line[i + 5] + along; off = vx * dy - vy * dx; within = !((i === 0 && along < 0) || (i === end - 6 && along > L)) }
      }
      if (deck) { // Where a bridge comes down to the ground it is road, so no kerb crosses its end. Where it is high, the ground below is not its concern.
        if (d2 < 400 && this.city.ground.on(e.id, [x, y]) - this.city.ground.height(x, y) < LOW) road = Math.min(road, Math.sqrt(d2) - (off >= 0 ? deck.left : deck.right))
        continue
      }
      const side = off >= 0 ? 1 : -1, out = Math.sqrt(d2) - left - pad
      road = Math.min(road, out)
      if (path) toPath = Math.min(toPath, out); else toStreet = Math.min(toStreet, out)
      if (!main || e.section.sidewalkL <= 0) { if (street && within && out < 1.5) corner(sides, corners++, out, -uy * side, ux * side, 1); continue }
      const own = side > 0 ? e.section.sidewalkL : e.section.sidewalkR
      if (within && out < SLAB.curve) corner(sides, corners++, out, -uy * side, ux * side, clamp(own, 1, SLAB.curve))
      if (!behind || (e.inner && !within)) continue
      if (e.inner && out < own) link = true
      const i = Math.round(clamp(s, 0, e.line.length)), w = out - (within ? this.back(e, side, i) : own)
      if (within && out > 0 && out < stripAt(this.city, e, side, i)) strip = out
      walk = Math.min(walk, w)
      if (within && w < 0 && (this.backs[e.id * 2 + (side > 0 ? 1 : 0)]?.[i] ?? 0) > 0) wall = Math.min(wall, Math.max(0, -w - 0.15))
      if (w < 0.8) {
        const o = (seen[ways] ??= { edge: 0, s: 0, out: 0, side: 1, ux: 0, uy: 0 }); ways++; o.edge = e.id; o.s = s; o.out = out; o.side = side; o.ux = ux; o.uy = uy
        if (out < best) { best = out; median = this.isMedian(e, side) }
      }
    }
    for (const [a, b] of near.tracks) road = Math.min(road, toSegment(x, y, a, b) - TRACK)
    const plain = road
    // Where two kerbs meet, a curve that touches both takes the point off the corner.
    for (let i = 0; i < corners; i++) for (let j = i + 1; j < corners; j++) {
      const p = sides[i], q = sides[j], c = p.gx * q.gx + p.gy * q.gy, r = Math.min(p.curve, q.curve), a = r - p.out, b = r - q.out
      if (p.out <= 0 || q.out <= 0 || c < -0.77 || c > 0.87 || a <= 0 || b <= 0 || a <= b * c || b <= a * c) continue
      road = Math.min(road, r - Math.sqrt((a * a + b * b - 2 * a * b * c) / (1 - c * c)))
    }
    // A strip between a street and a path beside it stays flat if it is too thin to be a sidewalk, and all along some streets (strips.ts).
    walk = Math.max(walk, THIN - toStreet - toPath, strip)
    // The nearest street, and the nearest that runs another way.
    let a: Seen | null = null, b: Seen | null = null
    for (let i = 0; i < ways; i++) if (!a || seen[i].out < a.out) a = seen[i]
    for (let i = 0; i < ways; i++) { const o = seen[i]; if (Math.abs(o.ux * a!.ux + o.uy * a!.uy) < 0.8 && (!b || o.out < b.out)) b = o }
    spot.road = road; spot.walk = walk; spot.cut = plain > 0 && road <= 0; spot.open = link && walk > 0; spot.median = median; spot.wall = wall; spot.a = a; spot.b = b
    return spot
  }
  /** How high the slab stands at a place that is on it, `road` metres from the kerb. */
  rise(x: number, y: number, road: number) {
    let h = SLAB.high
    const near = this.near(x, y)
    if (!near.ramps) { const i = Math.floor(x / CELL) * CELL, j = Math.floor(y / CELL) * CELL; near.ramps = [...this.ends.near(i, j, i + CELL, j + CELL)].map((e) => this.ramp(e)).filter((r) => r !== null) }
    for (const r of near.ramps) {
      const dx = x - r.p[0], dy = y - r.p[1], along = dx * r.n[0] + dy * r.n[1], off = Math.abs(dy * r.n[0] - dx * r.n[1]) - SLAB.ramp
      if (off > SLAB.flare || along < -1.5 || along > r.run + 2) continue
      const slope = SLAB.lip + (SLAB.high - SLAB.lip) * clamp(road / r.run, 0, 1)
      h = Math.min(h, slope + (SLAB.high - slope) * clamp(off / SLAB.flare, 0, 1))
    }
    return h
  }
  /** Is someone at height z on a bridge here, and not on the ground? */
  above(x: number, y: number, z?: number) { const g = this.city.ground; return z !== undefined && g.decks.size > 0 && g.height(x, y, z) > g.height(x, y) }
  /** How far whatever stands here is raised above the ground. A step up is spread over a hand's breadth. Nothing on a bridge, for someone at height z. */
  lift(x: number, y: number, z?: number) {
    if (this.above(x, y, z)) return 0
    const { road, walk } = this.look(x, y), on = Math.min(road, -walk)
    return on <= 0 ? 0 : this.rise(x, y, road) * Math.min(1, on / 0.2)
  }
  /** The place itself for a pole or trunk, or the nearest one on the sidewalk if a curve or an open junction left it in the road. Null if there is none within reach. */
  clear(p: Vec, room = 0.4, reach = 2.5): Vec | null {
    const here = this.look(...p)
    if (!here.cut && !here.open) return p
    for (let r = 0.25; r <= reach; r += 0.25) for (let k = 0; k < 24; k++) {
      const q: Vec = [p[0] + Math.cos((k * Math.PI) / 12) * r, p[1] + Math.sin((k * Math.PI) / 12) * r], s = this.look(...q)
      if (Math.min(s.road, -s.walk) >= room) return q
    }
    return null
  }
  private gaps = new Map<string, Vec[][]>()
  /** Pieces of ground that rounded corners give to the road: what the painter must fill with asphalt. `step` is how finely to look, metres. */
  cuts(x0: number, y0: number, x1: number, y1: number, step = 0.25): Vec[][] {
    const out: Vec[][] = []
    for (let i = Math.floor(x0 / CELL); i * CELL < x1; i++) for (let j = Math.floor(y0 / CELL); j * CELL < y1; j++) {
      const key = `${i},${j},${step}`
      let gap = this.gaps.get(key)
      if (!gap && this.gaps.size > 20000) this.gaps.clear()
      if (!gap) this.gaps.set(key, (gap = this.cutsIn(i * CELL, j * CELL, step)))
      out.push(...gap)
    }
    return out
  }
  /** Metres to the road at each corner of a small block, and whether a curve gave that corner to it. */
  private roads = new Float64Array(81)
  private given = new Uint8Array(81)
  private cutsIn(x0: number, y0: number, step: number): Vec[][] {
    const out: Vec[][] = [], block = 2, n = block / step, m = n + 1
    // A corner needs two streets.
    if (this.near(x0 + 1, y0 + 1).streets < 2) return out
    const mid = this.look(x0 + CELL / 2, y0 + CELL / 2, false)
    if (!mid.cut && Math.abs(mid.road) > 7) return out
    const { roads, given } = this
    for (let bx = x0; bx < x0 + CELL; bx += block) for (let by = y0; by < y0 + CELL; by += block) {
      const c = this.look(bx + 1, by + 1, false)
      if (!c.cut && Math.abs(c.road) > 1.5) continue
      let some = false
      for (let k = 0; k < m * m; k++) { const s = this.look(bx + (k % m) * step, by + Math.floor(k / m) * step, false); roads[k] = s.road; given[k] = +s.cut; some ||= s.cut }
      if (!some) continue
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const k = j * m + i
        if (!given[k] && !given[k + 1] && !given[k + m + 1] && !given[k + m]) continue
        const poly = clip([k, k + 1, k + m + 1, k + m].map((q) => ({ p: [bx + (q % m) * step, by + Math.floor(q / m) * step] as Vec, f: 0.02 - roads[q] }))).ring
        if (poly.length > 2) out.push(poly)
      }
    }
    return out
  }
}
const corner = (sides: Side[], i: number, out: number, gx: number, gy: number, curve: number) => { const s = (sides[i] ??= { out: 0, gx: 0, gy: 0, curve: 0 }); s.out = out; s.gx = gx; s.gy = gy; s.curve = curve }
/** The part of a small ring where f is positive, and the piece of the boundary that crosses it. */
export function clip(ring: { p: Vec; f: number }[]): { ring: Vec[]; edge: [Vec, Vec] | null } {
  const out: Vec[] = []
  let first: Vec | null = null, last: Vec | null = null
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]
    if (a.f > 0) out.push(a.p)
    if (a.f > 0 !== b.f > 0) { const t = a.f / (a.f - b.f), p: Vec = [a.p[0] + (b.p[0] - a.p[0]) * t, a.p[1] + (b.p[1] - a.p[1]) * t]; out.push(p); if (a.f > 0) first = p; else last = p }
  })
  return { ring: out, edge: first && last ? [first, last] : null }
}
/** How far along p to q it meets the wall a to b, or 2 if it does not. */
function meet(p: Vec, q: Vec, a: Vec, b: Vec) {
  const ux = q[0] - p[0], uy = q[1] - p[1], ex = b[0] - a[0], ey = b[1] - a[1], turn = ux * ey - uy * ex
  if (Math.abs(turn) < 1e-9) return 2
  const t = ((a[0] - p[0]) * ey - (a[1] - p[1]) * ex) / turn, k = ((a[0] - p[0]) * uy - (a[1] - p[1]) * ux) / turn
  return t >= 0 && t <= 1 && k >= 0 && k <= 1 ? t : 2
}
function toSegment(x: number, y: number, a: Vec, b: Vec) {
  const ex = b[0] - a[0], ey = b[1] - a[1], t = clamp(((x - a[0]) * ex + (y - a[1]) * ey) / (ex * ex + ey * ey || 1), 0, 1)
  return Math.hypot(x - a[0] - ex * t, y - a[1] - ey * t)
}
const made = new WeakMap<City, Pavement>()
/** The sidewalks of a city, set up once and worked out piece by piece as they are asked for. */
export const pavementOf = (city: City) => { let p = made.get(city); if (!p) made.set(city, (p = new Pavement(city))); return p }
