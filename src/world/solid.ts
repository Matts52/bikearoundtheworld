// Things a bike can hit that never move: walls, parked cars, trees and what stands on the sidewalk (furniture.ts). Parked cars are INFERRED from where parking is mapped or assumed.
import type { Vec } from '../geo/coords.ts'
import { Grid } from '../geo/polyline.ts'
import { hash, rng } from '../geo/random.ts'
import type { LaneGraph } from './graph.ts'
import { apart, type Ground, RIM } from './ground.ts'
import { type PackStreets, type PackTile, tileOf } from './pack.ts'
import type { City } from './city.ts'
import { type Body, mayReach, thingsIn } from './furniture.ts'
import type { Masonry, Piece } from './masonry.ts'

export type What = 'parked car' | 'wall' | 'tree' | 'street thing'
export interface Parked { p: Vec; heading: number; len: number; width: number; tint: number; shape: 0 | 1 | 2 }
/** Length and width of a parked car by shape, metres. */
export const PARKED_SIZE: [number, number][] = [[4.5, 1.78], [4.7, 1.85], [5.4, 1.95]]
/** z: a railing or a river bank, only for those at that height. rail: only for those within reach of its foot. top: a building's roof, no matter to someone on a bridge above it. Without either, a wall for everyone. */
interface Wall { a: Vec; b: Vec; nx: number; ny: number; z?: number; top?: number; rail?: true }

/** Where a tree stands, and half its thickness, metres. */
type Trunk = [x: number, y: number, r: number]
/** How deep in a thing a rider can get in one step, metres: whoever is deeper was there before it, and may ride out. */
const DEEP = 0.75
/** Holds what stands in the tiles that are open. What a tile holds never depends on which others are open. */
export class Solid {
  private graph: LaneGraph
  private ground?: Ground
  private size: number
  private share: number
  private tiles = new Map<string, { parked: Parked[]; walls: Wall[]; trunks: Trunk[]; bodies: Body[] }>()
  private trunks = new Grid<Trunk>(12)
  private cars = new Grid<Parked>(12)
  private walls = new Grid<Wall>(12)
  private bodies = new Grid<Body>(6)
  /** Tiles whose street things are not looked up yet: it is done when a rider comes near, and by then the drawing has worked them out. */
  private bare: { key: string; tile: PackTile }[] = []
  /** Where they were last looked for. */
  private last: Vec = [Infinity, Infinity]
  private city: City | null
  private stone: Masonry | null
  private stood = new Set<Piece>()
  /** Railings along the bridges, for drawing: pieces a few metres long, with the height of each end. They and the river banks stand whatever tiles are open. */
  readonly rails: { a: Vec; b: Vec; za: number; zb: number }[] = []
  constructor(graph: LaneGraph, size: number, share = 0.82, ground?: Ground, areas: PackStreets['areas'] = [], stone: Masonry | null = null, /** With it, things on the sidewalk stop a bike too. */ city: City | null = null) {
    this.city = city
    this.stone = stone
    this.graph = graph; this.size = size; this.share = share
    this.ground = ground
    if (ground) this.edges(graph, ground, areas)
  }
  /** Every parked car in the open tiles. */
  get parked(): Parked[] { return [...this.tiles.values()].flatMap((t) => t.parked) }
  /** Puts up the walls of a tile and parks its cars. Returns the cars. */
  open(key: string, tile: PackTile): Parked[] {
    this.close(key)
    const parked = this.park(key), walls: Wall[] = []
    if (this.city) { this.bare.push({ key, tile }); this.last = [Infinity, Infinity] }
    if (this.stone) tile = this.masonry(this.stone, key, tile)
    for (const c of parked) this.cars.add(c, ...carBox(c))
    for (const b of tile.buildings) { const top = this.ground?.decks.size ? Math.max(...b.ring.map((p) => this.ground!.height(...p))) + b.h : undefined; for (const [a, c] of b.lift ? b.legs ?? [] : b.ring.map((p, i): [Vec, Vec] => [p, b.ring[(i + 1) % b.ring.length]])) {
      const L = Math.hypot(c[0] - a[0], c[1] - a[1])
      if (L > 0.1) { const w = { a, b: c, nx: -(c[1] - a[1]) / L, ny: (c[0] - a[0]) / L, top }; walls.push(w); this.walls.add(w, ...wallBox(w)) }
    } }
    // Thickness is ASSUMED: thin enough that nobody hits a tree they seem to pass. A bush or a boulder in a park stops nobody.
    const trunks: Trunk[] = [...tile.trees.map((t): Trunk => [t[0], t[1], 0.14]), ...(tile.parkTrees ?? []).filter((t) => t[4] !== 'bush').map((t): Trunk => [t[0], t[1], 0.2])]
    for (const t of trunks) this.trunks.add(t, t[0], t[1])
    this.tiles.set(key, { parked, walls, trunks, bodies: [] })
    return parked
  }
  /** Walls, gates and railings that stand for good, put up when a tile by them first opens. The tile without the buildings they replace. */
  private masonry(stone: Masonry, key: string, tile: PackTile): PackTile {
    for (const p of stone.round(key, this.size)) if (!this.stood.has(p)) { this.stood.add(p); for (const [a, b] of p.sides()) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), w = { a, b, nx: -(b[1] - a[1]) / L, ny: (b[0] - a[0]) / L }; if (L > 1e-3) this.walls.add(w, ...wallBox(w)) } }
    return { ...tile, buildings: tile.buildings.filter((b) => !stone.replaces(b.ring)) }
  }
  close(key: string) {
    const t = this.tiles.get(key)
    if (!t) return
    for (const c of t.parked) this.cars.remove(c, ...carBox(c))
    for (const w of t.walls) this.walls.remove(w, ...wallBox(w))
    for (const k of t.trunks) this.trunks.remove(k, k[0], k[1])
    for (const b of t.bodies) this.bodies.remove(b, ...bodyBox(b))
    this.bare = this.bare.filter((b) => b.key !== key)
    this.tiles.delete(key)
  }
  private park(key: string): Parked[] {
    const graph = this.graph, out: Parked[] = [], [i, j] = key.split(',').map(Number), x0 = i * this.size, y0 = j * this.size
    for (const e of [...graph.near(x0, y0, x0 + this.size, y0 + this.size)].sort((a, b) => a.id - b.id)) for (const strip of e.section.strips) {
      if (strip.kind !== 'park' || e.src.kind !== 'street') continue
      const chance = rng(hash(`park${e.src.way}:${e.id}:${strip.from.toFixed(1)}`)), dir = strip.dir || 1
      for (let s = e.trimA + 7; s < e.line.length - e.trimB - 7;) {
        const roll = chance(), shape = roll < 0.55 ? 0 : roll < 0.92 ? 1 : 2, [len, width] = PARKED_SIZE[shape]
        if (chance() < this.share && s + len < e.line.length - e.trimB - 6) {
          const kerb = Math.abs(strip.from) > Math.abs(strip.to) ? strip.from : strip.to
          const q = e.line.place(s + len / 2, kerb - Math.sign(kerb) * (width / 2 + 0.2 + chance() * 0.12))
          const car: Parked = { p: q.p, heading: q.heading + (dir === 1 ? 0 : Math.PI) + (chance() - 0.5) * 0.03, len, width, tint: chance(), shape }
          // Streets that run close together can overlap: never park in another street's lanes or bikeway.
          const clash = () => [car.len / 2 - 0.3, 0, 0.3 - car.len / 2].some((d) => { const c: Vec = [q.p[0] + Math.cos(q.heading) * d, q.p[1] + Math.sin(q.heading) * d]; return [...graph.around(c, 2)].some((o) => { if (o === e || o.src.kind === 'freeway') return false; const h = o.line.nearest(c); return h.d < o.section.left + 1.2 && o.section.strips.some((x) => x.kind !== 'park' && h.side > x.from - 1 && h.side < x.to + 1) }) })
          if (tileOf(q.p, this.size) === key && !clash()) out.push(car)
        }
        s += len + 0.8 + chance() * 0.9
        if (chance() < 0.16) s += 3.6 // a driveway
      }
    }
    return out
  }
  private wall(a: Vec, c: Vec, z: number, rail?: true) { const L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L > 0.1) this.walls.add({ a, b: c, nx: -(c[1] - a[1]) / L, ny: (c[0] - a[0]) / L, z, rail }, Math.min(a[0], c[0]), Math.min(a[1], c[1]), Math.max(a[0], c[0]), Math.max(a[1], c[1])) }
  /** What keeps a rider on a bridge and out of the river. */
  private edges(graph: LaneGraph, ground: Ground, areas: PackStreets['areas']) {
    for (const d of ground.decks.values()) {
      if (graph.edges[d.edge].src.kind === 'freeway') continue
      const n = Math.max(1, Math.round(d.line.length / 4)), step = d.line.length / n
      for (const side of [1, -1]) for (let i = 0; i < n; i++) {
        const at = (s: number, out = 0) => d.line.place(s, side * ((side > 0 ? d.left : d.right) + out)).p, a = at(i * step), b = at((i + 1) * step), za = ground.on(d.edge, a), zb = ground.on(d.edge, b), z = (za + zb) / 2
        // Open only where a rider can roll off onto something all along the piece: the ground, or another bridge with no gap before it. One that is higher or lower has a railing, or they would fall between the two; it stops nobody on the other.
        if ([0, 0.25, 0.5, 0.75, 1].every((k) => { const from = za + (zb - za) * k; return [RIM + 0.02, RIM + 0.15, 0.65, 0.8].every((out) => { const p = at((i + k) * step, out); return Math.abs(ground.height(p[0], p[1], from) - from) < 0.7 }) })) continue
        this.wall(a, b, z, true); this.rails.push({ a, b, za, zb })
      }
      // And across an end that leads nowhere.
      const src = graph.edges[d.edge]
      for (const [node, s] of [[src.a, 0], [src.b, d.line.length]] as const) if (graph.at[node].length === 1) {
        const a = d.line.place(s, d.left).p, b = d.line.place(s, -d.right).p, z = ground.on(d.edge, graph.nodes[node])
        if (z - ground.height(...graph.nodes[node]) > 1) { this.wall(a, b, z, true); this.rails.push({ a, b, za: z, zb: z }) }
      }
    }
    for (const w of areas) if (w.kind === 'water') w.ring.forEach((a, i) => { const b = w.ring[(i + 1) % w.ring.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 20)), at = (k: number): Vec => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]; for (let k = 0; k < n; k++) {
      // The map's water line is rough: a path that crosses it stays open.
      const p = at(k + 0.5)
      if (![...graph.around(p, 14)].some((e) => e.src.bikeOk && !ground.decks.has(e.id) && e.line.nearest(p).d < 13)) this.wall(at(k), at(k + 1), ground.height(...p))
    } })
  }
  /** Puts up the street things of the tiles round a place. */
  private furnish(p: Vec) {
    if (Math.abs(p[0] - this.last[0]) + Math.abs(p[1] - this.last[1]) < 5) return
    this.last[0] = p[0]; this.last[1] = p[1]
    for (let i = this.bare.length - 1; i >= 0; i--) {
      const { key, tile } = this.bare[i]; if (!mayReach(this.city!, key, p)) continue
      this.bare.splice(i, 1); const work = thingsIn(this.city!, key, tile), list = this.tiles.get(key)!.bodies
      for (;;) { const step = work.next(); if (!step.done) continue; for (const b of step.value.bodies) { list.push(b); this.bodies.add(b, ...bodyBox(b)) } break }
    }
  }
  parkedNear(p: Vec, r: number) { return this.cars.around(p, r) }
  /** Pushes a circle out of anything solid on its level. Returns what was hit and the way out, or null. Of several things it is the deepest, so the order in which tiles came does not matter. */
  push(p: Vec, r: number, z?: number): { what: What; p: Vec; nx: number; ny: number } | null {
    let best: { what: What; p: Vec; nx: number; ny: number } | null = null, deep = 0
    const take = (what: What, out: { p: Vec; nx: number; ny: number }) => { const d = Math.hypot(out.p[0] - p[0], out.p[1] - p[1]); if (d > deep + 1e-9 || (best && Math.abs(d - deep) <= 1e-9 && (out.p[0] - best.p[0] || out.p[1] - best.p[1]) < 0)) { deep = Math.max(d, deep); best = { what, ...out } } }
    for (const c of this.cars.around(p, r)) {
      const out = outOfBox(p, r, c.p, c.heading, c.len, c.width)
      if (out) take('parked car', out)
    }
    if (best) return best
    for (const [x, y, thick] of this.trunks.around(p, r + 0.3)) {
      const dx = p[0] - x, dy = p[1] - y, d = Math.hypot(dx, dy), out = r + thick
      if (d < out && d > 1e-6 && !(z !== undefined && this.ground?.decks.size && z - this.ground.height(x, y) > RIM * 4)) take('tree', { p: [x + (dx / d) * out, y + (dy / d) * out], nx: dx / d, ny: dy / d })
    }
    if (this.bare.length) this.furnish(p)
    for (const b of this.bodies.here(p[0], p[1])) {
      const dx = p[0] - b.x, dy = p[1] - b.y, d = Math.hypot(dx, dy), out = b.u + r
      if (d >= out + b.v || d < 1e-6 || (z !== undefined && Math.abs(z - b.z) > 1.5)) continue
      if (b.v) { const o = outOfBox(p, r, [b.x, b.y], b.h, b.u * 2, b.v * 2); if (o && Math.hypot(o.p[0] - p[0], o.p[1] - p[1]) < DEEP) take('street thing', o) }
      else if (out - d < DEEP) take('street thing', { p: [b.x + (dx / d) * out, b.y + (dy / d) * out], nx: dx / d, ny: dy / d })
    }
    for (const w of this.walls.around(p, r)) {
      if (apart(w.z, z) || (w.rail && z !== undefined && Math.abs(z - w.z!) > 0.6) || (w.top !== undefined && z !== undefined && z > w.top)) continue
      const ex = w.b[0] - w.a[0], ey = w.b[1] - w.a[1], t = Math.max(0, Math.min(1, ((p[0] - w.a[0]) * ex + (p[1] - w.a[1]) * ey) / (ex * ex + ey * ey)))
      const dx = p[0] - w.a[0] - ex * t, dy = p[1] - w.a[1] - ey * t, d = Math.hypot(dx, dy)
      if (d < r && d > 1e-6) take('wall', { p: [p[0] + (dx / d) * (r - d), p[1] + (dy / d) * (r - d)], nx: dx / d, ny: dy / d })
    }
    return best
  }
  /** How much of the way from one place to another is free of walls, 0 to 1, for a camera at height z. */
  sight(a: Vec, b: Vec, z: number): number {
    const dx = b[0] - a[0], dy = b[1] - a[1]
    let free = 1
    for (const w of this.walls.near(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1]))) {
      if (w.z !== undefined || (w.top !== undefined && z > w.top)) continue
      const ex = w.b[0] - w.a[0], ey = w.b[1] - w.a[1], cross = dx * ey - dy * ex
      if (Math.abs(cross) < 1e-9) continue
      const qx = w.a[0] - a[0], qy = w.a[1] - a[1], t = (qx * ey - qy * ex) / cross, u = (qx * dy - qy * dx) / cross
      if (t > 0 && t < free && u >= 0 && u <= 1) free = t
    }
    return free
  }
}
type Box = [number, number, number, number]
const carBox = (c: Parked): Box => [c.p[0] - 3, c.p[1] - 3, c.p[0] + 3, c.p[1] + 3]
/** With room for a bike's reach round it, so that one square holds all that can touch a place. */
const bodyBox = (b: Body): Box => { const r = Math.hypot(b.u, b.v) + 0.5; return [b.x - r, b.y - r, b.x + r, b.y + r] }
const wallBox = (w: Wall): Box => [Math.min(w.a[0], w.b[0]), Math.min(w.a[1], w.b[1]), Math.max(w.a[0], w.b[0]), Math.max(w.a[1], w.b[1])]

/** If a circle touches a turned box, the nearest place outside it. */
export function outOfBox(p: Vec, r: number, c: Vec, heading: number, len: number, width: number): { p: Vec; nx: number; ny: number } | null {
  const cos = Math.cos(heading), sin = Math.sin(heading), dx = p[0] - c[0], dy = p[1] - c[1]
  const u = dx * cos + dy * sin, v = -dx * sin + dy * cos, outU = len / 2 + r - Math.abs(u), outV = width / 2 + r - Math.abs(v)
  if (outU <= 0 || outV <= 0) return null
  const [mu, mv] = outU < outV ? [Math.sign(u || 1) * outU, 0] : [0, Math.sign(v || 1) * outV], m = Math.hypot(mu, mv)
  return { p: [p[0] + mu * cos - mv * sin, p[1] + mu * sin + mv * cos], nx: (mu * cos - mv * sin) / m, ny: (mu * sin + mv * cos) / m }
}
