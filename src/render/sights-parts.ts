// Pieces that several sights share: roofs with a ridge either way, gables, spires, clocks, and names in strokes.
import type { Vec } from '../geo/coords.ts'
import { circle, type Model, type P3, rect, type Skin, square } from './model.ts'
import type { Stuff } from './facade.ts'

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const mix = (a: Vec, b: Vec, t: number): Vec => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)]
/** Walls with windows under a roof with a ridge along x or y, and a gable of the wall's own stuff at each end. `over`: how far the gable stands above the roof. */
export function hall(m: Model, along: 'x' | 'y', x0: number, x1: number, y0: number, y1: number, eave: number, ridge: number, skin: Skin, roof: string, over = 0.4, stuff: Stuff = 'shingles') {
  m.round(rect(x0, x1, y0, y1), -1, eave, skin)
  // The slopes alone: a roof's own end would lie in the gable's plane.
  if (along === 'x') { const c = (y0 + y1) / 2; m.quad([x0, y0 - 0.3, eave], [x1, y0 - 0.3, eave], [x1, c, ridge], [x0, c, ridge], roof, stuff); m.quad([x1, y1 + 0.3, eave], [x0, y1 + 0.3, eave], [x0, c, ridge], [x1, c, ridge], roof, stuff) }
  else { const c = (x0 + x1) / 2; m.quad([x1 + 0.3, y0, eave], [x1 + 0.3, y1, eave], [c, y1, ridge], [c, y0, ridge], roof, stuff); m.quad([x0 - 0.3, y1, eave], [x0 - 0.3, y0, eave], [c, y0, ridge], [c, y1, ridge], roof, stuff) }
  const [a, b] = along === 'x' ? [y0, y1] : [x0, x1], shape: Vec[] = [[a, eave - 0.3], [b, eave - 0.3], [b, eave + over], [(a + b) / 2, ridge + over], [a, eave + over]]
  for (const [d, s] of along === 'x' ? [[x0, 1], [x1, -1]] : [[y0, 1], [y1, -1]]) m.plate(along === 'x' ? 'x' : 'y', shape, d, d + s * 0.6, skin.tint, skin.stuff)
}
/** A pointed roof on a foot with as many corners. */
export const spire = (m: Model, foot: Vec[], z0: number, z1: number, tint: string, stuff: Stuff = 'shingles') => { const x = foot.reduce((t, p) => t + p[0], 0) / foot.length, y = foot.reduce((t, p) => t + p[1], 0) / foot.length; foot.forEach((p, i) => { const q = foot[(i + 1) % foot.length]; m.quad([...p, z0], [...q, z0], [x, y, z1], [x, y, z1], tint, stuff) }) }
/** Eight sides that stand square to the axes, `r` from the middle to a side. */
export const eight = (x: number, y: number, r: number): Vec[] => circle(0, 0, r / Math.cos(Math.PI / 8), 8).map(([a, b]) => { const c = Math.cos(Math.PI / 8), s = Math.sin(Math.PI / 8); return [x + a * c - b * s, y + a * s + b * c] })
/** A cross on top of something, its arms along x or y. */
export function cross(m: Model, x: number, y: number, z: number, tall: number, tint: string, along: 'x' | 'y') { const a = tall * 0.28, h = z + tall * 0.68; m.bar([x, y, z], [x, y, z + tall], 0.12, tint, 'metal'); m.bar(along === 'x' ? [x - a, y, h] : [x, y - a, h], along === 'x' ? [x + a, y, h] : [x, y + a, h], 0.12, tint, 'metal') }
/** Small spires on the corners of a tower. */
export const pinnacles = (m: Model, x: number, y: number, half: number, r: number, z0: number, z1: number, z2: number, tint: string) => { for (const [a, b] of square(half, x, y)) { m.loft(square(r, a, b), z0, square(r, a, b), z1, tint); spire(m, square(r, a, b), z1, z2, tint, 'stone') } }
/** A clock face or a rose window, out from a wall that looks along `side`. */
export function disc(m: Model, side: 'x' | 'y', sign: 1 | -1, at: number, across: number, z: number, r: number, tint: string, stuff: Stuff, sides = 14) {
  const p = (q: number, i: number): P3 => { const a = (i / sides) * 2 * Math.PI, u = across + Math.cos(a) * q * (side === 'x' ? sign : -sign), h = z + Math.sin(a) * q; return side === 'x' ? [at, u, h] : [u, at, h] }
  for (let i = 0; i < sides; i += 2) m.quad(p(0, 0), p(r, i), p(r, i + 1), p(r, i + 2), tint, stuff)
}
/** A flat pointed or round opening drawn on a wall, dark or lit. */
export function lancet(m: Model, side: 'x' | 'y', sign: 1 | -1, at: number, across: number, z: number, w: number, h: number, tint: string, stuff: Stuff = 'metal', round = false) {
  const top = z + h, s = side === 'x' ? sign : -sign, p = (u: number, v: number): P3 => (side === 'x' ? [at, across + u * s, v] : [across + u * s, at, v]), spring = top - (round ? w / 2 : w * 0.8)
  m.quad(p(-w / 2, z), p(w / 2, z), p(w / 2, spring), p(-w / 2, spring), tint, stuff)
  if (round) m.quad(p(-w / 2, spring), p(w / 2, spring), p(w * 0.35, top - w * 0.14), p(-w * 0.35, top - w * 0.14), tint, stuff); else m.quad(p(-w / 2, spring), p(w / 2, spring), p(w * 0.32, spring + w * 0.45), p(-w * 0.32, spring + w * 0.45), tint, stuff)
  const k = round ? 0.35 : 0.32, z1 = round ? top - w * 0.14 : spring + w * 0.45; m.quad(p(-w * k, z1), p(w * k, z1), p(0, top), p(0, top), tint, stuff)
}
