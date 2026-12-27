// Things a bike can hit that never move: walls and parked cars. Parked cars are INFERRED from where parking is mapped or assumed.
import type { Vec } from '../geo/coords.ts'
import { Grid } from '../geo/polyline.ts'
import { hash, rng } from '../geo/random.ts'
import type { LaneGraph } from './graph.ts'
import { type PackTile, tileOf } from './pack.ts'

export interface Parked { p: Vec; heading: number; len: number; width: number; tint: number; shape: 0 | 1 | 2 }
/** Length and width of a parked car by shape, metres. */
export const PARKED_SIZE: [number, number][] = [[4.5, 1.78], [4.7, 1.85], [5.4, 1.95]]
interface Wall { a: Vec; b: Vec; nx: number; ny: number }

/** Holds what stands in the tiles that are open. What a tile holds never depends on which others are open. */
export class Solid {
  private graph: LaneGraph
  private size: number
  private share: number
  private tiles = new Map<string, { parked: Parked[]; walls: Wall[] }>()
  private cars = new Grid<Parked>(12)
  private walls = new Grid<Wall>(12)
  constructor(graph: LaneGraph, size: number, share = 0.82) { this.graph = graph; this.size = size; this.share = share }
  /** Every parked car in the open tiles. */
  get parked(): Parked[] { return [...this.tiles.values()].flatMap((t) => t.parked) }
  /** Puts up the walls of a tile and parks its cars. Returns the cars. */
  open(key: string, tile: PackTile): Parked[] {
    this.close(key)
    const parked = this.park(key), walls: Wall[] = []
    for (const c of parked) this.cars.add(c, ...carBox(c))
    for (const b of tile.buildings) for (let i = 0; i < b.ring.length; i++) {
      const a = b.ring[i], c = b.ring[(i + 1) % b.ring.length], L = Math.hypot(c[0] - a[0], c[1] - a[1])
      if (L > 0.1) { const w = { a, b: c, nx: -(c[1] - a[1]) / L, ny: (c[0] - a[0]) / L }; walls.push(w); this.walls.add(w, ...wallBox(w)) }
    }
    this.tiles.set(key, { parked, walls })
    return parked
  }
  close(key: string) {
    const t = this.tiles.get(key)
    if (!t) return
    for (const c of t.parked) this.cars.remove(c, ...carBox(c))
    for (const w of t.walls) this.walls.remove(w, ...wallBox(w))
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
  parkedNear(p: Vec, r: number) { return this.cars.around(p, r) }
  /** Pushes a circle out of anything solid. Returns what was hit and the way out, or null. Of several things it is the deepest, so the order in which tiles came does not matter. */
  push(p: Vec, r: number): { what: 'parked car' | 'wall'; p: Vec; nx: number; ny: number } | null {
    let best: { what: 'parked car' | 'wall'; p: Vec; nx: number; ny: number } | null = null, deep = 0
    const take = (what: 'parked car' | 'wall', out: { p: Vec; nx: number; ny: number }) => { const d = Math.hypot(out.p[0] - p[0], out.p[1] - p[1]); if (d > deep + 1e-9 || (best && Math.abs(d - deep) <= 1e-9 && (out.p[0] - best.p[0] || out.p[1] - best.p[1]) < 0)) { deep = Math.max(d, deep); best = { what, ...out } } }
    for (const c of this.cars.around(p, r)) {
      const out = outOfBox(p, r, c.p, c.heading, c.len, c.width)
      if (out) take('parked car', out)
    }
    if (best) return best
    for (const w of this.walls.around(p, r)) {
      const ex = w.b[0] - w.a[0], ey = w.b[1] - w.a[1], t = Math.max(0, Math.min(1, ((p[0] - w.a[0]) * ex + (p[1] - w.a[1]) * ey) / (ex * ex + ey * ey)))
      const dx = p[0] - w.a[0] - ex * t, dy = p[1] - w.a[1] - ey * t, d = Math.hypot(dx, dy)
      if (d < r && d > 1e-6) take('wall', { p: [p[0] + (dx / d) * (r - d), p[1] + (dy / d) * (r - d)], nx: dx / d, ny: dy / d })
    }
    return best
  }
}
type Box = [number, number, number, number]
const carBox = (c: Parked): Box => [c.p[0] - 3, c.p[1] - 3, c.p[0] + 3, c.p[1] + 3]
const wallBox = (w: Wall): Box => [Math.min(w.a[0], w.b[0]), Math.min(w.a[1], w.b[1]), Math.max(w.a[0], w.b[0]), Math.max(w.a[1], w.b[1])]

/** If a circle touches a turned box, the nearest place outside it. */
export function outOfBox(p: Vec, r: number, c: Vec, heading: number, len: number, width: number): { p: Vec; nx: number; ny: number } | null {
  const cos = Math.cos(heading), sin = Math.sin(heading), dx = p[0] - c[0], dy = p[1] - c[1]
  const u = dx * cos + dy * sin, v = -dx * sin + dy * cos, outU = len / 2 + r - Math.abs(u), outV = width / 2 + r - Math.abs(v)
  if (outU <= 0 || outV <= 0) return null
  const [mu, mv] = outU < outV ? [Math.sign(u || 1) * outU, 0] : [0, Math.sign(v || 1) * outV], m = Math.hypot(mu, mv)
  return { p: [p[0] + mu * cos - mv * sin, p[1] + mu * sin + mv * cos], nx: (mu * cos - mv * sin) / m, ny: (mu * sin + mv * cos) / m }
}
