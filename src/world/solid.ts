// Things a bike can hit that never move: walls and parked cars. Parked cars are INFERRED from where parking is mapped or assumed.
import type { Vec } from '../geo/coords.ts'
import { Grid } from '../geo/polyline.ts'
import { hash, rng } from '../geo/random.ts'
import type { LaneGraph } from './graph.ts'
import type { PackCity } from './pack.ts'

export interface Parked { p: Vec; heading: number; len: number; width: number; tint: number; shape: 0 | 1 | 2 }
/** Length and width of a parked car by shape, metres. */
export const PARKED_SIZE: [number, number][] = [[4.5, 1.78], [4.7, 1.85], [5.4, 1.95]]
interface Wall { a: Vec; b: Vec; nx: number; ny: number }

export class Solid {
  readonly parked: Parked[] = []
  private cars = new Grid<Parked>(12)
  private walls = new Grid<Wall>(12)
  constructor(graph: LaneGraph, data: PackCity, share = 0.82) {
    for (const e of graph.edges) for (const strip of e.section.strips) {
      if (strip.kind !== 'park' || e.src.kind !== 'street') continue
      const chance = rng(hash(`park${e.src.way}:${e.id}:${strip.from.toFixed(1)}`)), dir = strip.dir || 1
      for (let s = e.trimA + 7; s < e.line.length - e.trimB - 7;) {
        const roll = chance(), shape = roll < 0.55 ? 0 : roll < 0.92 ? 1 : 2, [len, width] = PARKED_SIZE[shape]
        if (chance() < share && s + len < e.line.length - e.trimB - 6) {
          const kerb = Math.abs(strip.from) > Math.abs(strip.to) ? strip.from : strip.to
          const q = e.line.place(s + len / 2, kerb - Math.sign(kerb) * (width / 2 + 0.2 + chance() * 0.12))
          const car: Parked = { p: q.p, heading: q.heading + (dir === 1 ? 0 : Math.PI) + (chance() - 0.5) * 0.03, len, width, tint: chance(), shape }
          // Streets that run close together can overlap: never park in another street's lanes or bikeway.
          const clash = [car.len / 2 - 0.3, 0, 0.3 - car.len / 2].some((d) => { const c: Vec = [q.p[0] + Math.cos(q.heading) * d, q.p[1] + Math.sin(q.heading) * d]; return [...graph.around(c, 2)].some((o) => { if (o === e || o.src.kind === 'freeway') return false; const h = o.line.nearest(c); return h.d < o.section.left + 1.2 && o.section.strips.some((x) => x.kind !== 'park' && h.side > x.from - 1 && h.side < x.to + 1) }) })
          if (!clash) this.parked.push(car); if (!clash) this.cars.add(car, q.p[0] - 3, q.p[1] - 3, q.p[0] + 3, q.p[1] + 3)
        }
        s += len + 0.8 + chance() * 0.9
        if (chance() < 0.16) s += 3.6 // a driveway
      }
    }
    for (const b of data.buildings) for (let i = 0; i < b.ring.length; i++) {
      const a = b.ring[i], c = b.ring[(i + 1) % b.ring.length], L = Math.hypot(c[0] - a[0], c[1] - a[1])
      if (L > 0.1) this.walls.add({ a, b: c, nx: -(c[1] - a[1]) / L, ny: (c[0] - a[0]) / L }, Math.min(a[0], c[0]), Math.min(a[1], c[1]), Math.max(a[0], c[0]), Math.max(a[1], c[1]))
    }
  }
  parkedNear(p: Vec, r: number) { return this.cars.around(p, r) }
  /** Pushes a circle out of anything solid. Returns what was hit and the way out, or null. */
  push(p: Vec, r: number): { what: 'parked car' | 'wall'; p: Vec; nx: number; ny: number } | null {
    for (const c of this.cars.around(p, r)) {
      const out = outOfBox(p, r, c.p, c.heading, c.len, c.width)
      if (out) return { what: 'parked car', ...out }
    }
    for (const w of this.walls.around(p, r)) {
      const ex = w.b[0] - w.a[0], ey = w.b[1] - w.a[1], t = Math.max(0, Math.min(1, ((p[0] - w.a[0]) * ex + (p[1] - w.a[1]) * ey) / (ex * ex + ey * ey)))
      const dx = p[0] - w.a[0] - ex * t, dy = p[1] - w.a[1] - ey * t, d = Math.hypot(dx, dy)
      if (d < r && d > 1e-6) return { what: 'wall', p: [p[0] + (dx / d) * (r - d), p[1] + (dy / d) * (r - d)], nx: dx / d, ny: dy / d }
    }
    return null
  }
}

/** If a circle touches a turned box, the nearest place outside it. */
export function outOfBox(p: Vec, r: number, c: Vec, heading: number, len: number, width: number): { p: Vec; nx: number; ny: number } | null {
  const cos = Math.cos(heading), sin = Math.sin(heading), dx = p[0] - c[0], dy = p[1] - c[1]
  const u = dx * cos + dy * sin, v = -dx * sin + dy * cos, outU = len / 2 + r - Math.abs(u), outV = width / 2 + r - Math.abs(v)
  if (outU <= 0 || outV <= 0) return null
  const [mu, mv] = outU < outV ? [Math.sign(u || 1) * outU, 0] : [0, Math.sign(v || 1) * outV], m = Math.hypot(mu, mv)
  return { p: [p[0] + mu * cos - mv * sin, p[1] + mu * sin + mv * cos], nx: (mu * cos - mv * sin) / m, ny: (mu * sin + mv * cos) / m }
}
