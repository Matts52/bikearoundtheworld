// Ball courts: where they are and what is played there is the map's. Lines, nets and hoops follow the rules of the game, fitted to the outline.
import type { Vec } from '../geo/coords.ts'
import { area, dist } from '../geo/polyline.ts'
import type { Area } from '../world/pack.ts'

export interface Court { sport: string; at: Vec; /** Along the long side. */ heading: number; long: number; wide: number }
/** The upright box round a four-sided court, turned with its longest side. Null for shapes that are not courts. */
export function courtOf(a: Area): Court | null {
  if (a.kind !== 'pitch' || !a.sport || !/^(tennis|pickleball|basketball|volleyball|soccer)$/.test(a.sport)) return null
  let heading = 0, longest = 0
  a.ring.forEach((p, i) => { const q = a.ring[(i + 1) % a.ring.length], d = dist(p, q); if (d > longest) { longest = d; heading = Math.atan2(q[1] - p[1], q[0] - p[0]) } })
  const c = Math.cos(heading), s = Math.sin(heading), u = a.ring.map((p) => p[0] * c + p[1] * s), v = a.ring.map((p) => -p[0] * s + p[1] * c)
  const u0 = Math.min(...u), u1 = Math.max(...u), v0 = Math.min(...v), v1 = Math.max(...v), long = u1 - u0, wide = v1 - v0, mu = (u0 + u1) / 2, mv = (v0 + v1) / 2
  if (Math.abs(area(a.ring)) < 0.8 * long * wide || wide < 4) return null
  return { sport: a.sport, at: [mu * c - mv * s, mu * s + mv * c], heading, long, wide }
}
/** Size of the marked part, never larger than the outline. */
const FULL: Record<string, [number, number]> = { tennis: [23.77, 10.97], pickleball: [13.41, 6.1], basketball: [28, 15], volleyball: [18, 9], soccer: [90, 60] }
export function marked(c: Court): { long: number; wide: number; half: boolean } {
  const [L, W] = FULL[c.sport], half = c.sport === 'basketball' && c.long < 1.35 * c.wide, k = Math.min(1, (c.long - 0.6) / (half ? L / 2 : L), (c.wide - 0.6) / W)
  return { long: (half ? L / 2 : L) * k, wide: W * k, half }
}
export function paintCourt(ctx: CanvasRenderingContext2D, c: Court, k: number) {
  const { long, wide, half } = marked(c), x = long / 2, y = wide / 2
  ctx.save(); ctx.translate(...c.at); ctx.rotate(c.heading)
  if (c.sport !== 'soccer') { ctx.fillStyle = { tennis: '#41708f', pickleball: '#41708f', basketball: '#9b6a50', volleyball: '#d8c79c' }[c.sport]!; ctx.fillRect(-x, -y, long, wide) }
  ctx.strokeStyle = '#eceae2'; ctx.lineWidth = Math.max(c.sport === 'soccer' ? 0.1 : 0.06, 0.8 / k)
  const line = (...p: number[]) => { ctx.beginPath(); for (let i = 0; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]); ctx.stroke() }, ring = (cx: number, cy: number, r: number, a0 = 0, a1 = 7) => { ctx.beginPath(); ctx.arc(cx, cy, r, a0, a1); ctx.stroke() }
  ctx.strokeRect(-x, -y, long, wide)
  if (c.sport === 'tennis') { const s = wide / 10.97, b = 6.4 * s, w = 4.115 * s; line(-x, w, x, w); line(-x, -w, x, -w); line(-b, -w, -b, w); line(b, -w, b, w); line(-b, 0, b, 0) }
  if (c.sport === 'pickleball') { const s = wide / 6.1, b = 2.13 * s; line(-b, -y, -b, y); line(b, -y, b, y); line(-x, 0, -b, 0); line(b, 0, x, 0) }
  if (c.sport === 'basketball') for (const e of half ? [-1] : [-1, 1]) { const s = wide / 15, key = 5.8 * s; ctx.strokeRect(e < 0 ? -x : x - key, -2.45 * s, key, 4.9 * s); ring(e * (x - key), 0, 1.8 * s); ring(e * (x - 1.575 * s), 0, 6.75 * s, e < 0 ? -1.4 : Math.PI - 1.4, e < 0 ? 1.4 : Math.PI + 1.4) }
  if (c.sport === 'soccer' || (c.sport === 'basketball' && !half)) { line(0, -y, 0, y); ring(0, 0, c.sport === 'soccer' ? wide * 0.15 : wide * 0.12) }
  ctx.restore()
}
