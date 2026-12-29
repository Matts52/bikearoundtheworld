// The small round map: streets as light lines on dark ground, turning with the rider. The plain map of the whole city is drawn by the same few lines.
import type { Game } from '../app/game.ts'
import type { Vec } from '../geo/coords.ts'
import type { AreaKind } from '../world/pack.ts'

export interface Camera { x: number; y: number; /** Pixels a metre. */ k: number; turn: number }
type Box = [number, number, number, number]
const boxes = new WeakMap<Vec[], Box>()
const boxOf = (pts: Vec[]): Box => { let b = boxes.get(pts); if (!b) { b = [Infinity, Infinity, -Infinity, -Infinity]; for (const [x, y] of pts) { if (x < b[0]) b[0] = x; if (y < b[1]) b[1] = y; if (x > b[2]) b[2] = x; if (y > b[3]) b[3] = y } boxes.set(pts, b) } return b }
const GREEN = new Set<AreaKind>(['park', 'wood', 'scrub', 'garden', 'dog', 'grass', 'cemetery', 'shrubs'])
/** Lines of the smaller streets are at least 3 to 1 against every ground they cross (tests/looks.test.ts). */
export const INK = { ground: '#2a323a', green: '#33473c', water: '#22465c', small: 'rgb(214 222 228 / .5)', main: 'rgb(238 243 246 / .85)' }
const MAIN = /^(primary|secondary|tertiary|trunk|motorway)/

/** `w` and `hgt` in the page's pixels. */
export function drawStreets(ctx: CanvasRenderingContext2D, game: Game, w: number, hgt: number, { x, y, k, turn }: Camera) {
  const { graph, ground, streets } = game.city, dpr = ctx.canvas.width / w, reach = Math.hypot(w, hgt) / 2 / k + 20, [x0, y0, x1, y1] = [x - reach, y - reach, x + reach, y + reach]
  const seen = (pts: Vec[]) => { const b = boxOf(pts); return b[0] < x1 && b[2] > x0 && b[1] < y1 && b[3] > y0 }, line = (pts: Vec[]) => { ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]) }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = INK.ground; ctx.fillRect(0, 0, w, hgt)
  ctx.translate(w / 2, hgt / 2); ctx.rotate(turn); ctx.scale(k, -k); ctx.translate(-x, -y)
  ctx.beginPath(); for (const a of streets.areas) if (GREEN.has(a.kind) && seen(a.ring)) { line(a.ring); ctx.closePath() } ctx.fillStyle = INK.green; ctx.fill()
  ctx.beginPath(); for (const a of streets.areas) if (a.kind === 'water' && seen(a.ring)) { line(a.ring); ctx.closePath() } ctx.fillStyle = INK.water; ctx.fill()
  // A ring inside a ring is an island.
  const { shore } = ground
  if (shore && 'rings' in shore) { ctx.beginPath(); for (const r of shore.rings) if (seen(r)) { line(r); ctx.closePath() } ctx.fill('evenodd') }
  const all = [...graph.near(x0, y0, x1, y1)], lay = (colour: string, wide: number, which: (e: (typeof all)[number]) => boolean) => { ctx.beginPath(); for (const e of all) if (which(e)) line(e.src.pts); ctx.strokeStyle = colour; ctx.lineWidth = wide / k; ctx.stroke() }
  ctx.lineJoin = ctx.lineCap = 'round'
  if (k > 0.25) lay(INK.small, 1, (e) => e.src.kind === 'path'); lay(INK.small, 1.7, (e) => e.src.kind !== 'path' && !MAIN.test(e.src.cls)); lay(INK.main, 2.4, (e) => e.src.kind !== 'path' && MAIN.test(e.src.cls))
}
/** The rider, pointing the way they go. */
export function drawRider(ctx: CanvasRenderingContext2D, x: number, y: number, turn: number, big = 1) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(turn); ctx.scale(big, big); ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(6, 7); ctx.lineTo(0, 3.6); ctx.lineTo(-6, 7); ctx.closePath()
  ctx.fillStyle = '#fff'; ctx.shadowColor = 'rgb(0 0 0 / .6)'; ctx.shadowBlur = 4; ctx.fill(); ctx.restore()
}
