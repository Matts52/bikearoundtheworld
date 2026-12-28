// The city from above. The same drawing serves the big map and the small one beside the speed.
import type { Game } from '../app/game.ts'
import type { Vec } from '../geo/coords.ts'
import type { City } from '../world/city.ts'
import type { Place } from '../world/places.ts'
import { drawPlaces } from './places.ts'

export interface Camera { x: number; y: number; k: number; turn: number }
export interface Extras { names: boolean; /** The place asked about, and a list to fill with the places drawn. */ place: Place | null; seen: Seen[] }
export interface Seen { p: Place; x: number; y: number }

/** Short forms for the map alone, the Azerbaijani ones as the map's own addresses write them. */
const short = (name: string) => name.replace(/ Street$/, ' St').replace(/ Avenue$/, ' Ave').replace(/ küçəsi$/, ' küç.').replace(/ prospekti$/, ' pr.')

const GROUND: Partial<Record<City['streets']['areas'][number]['kind'], string>> = {
  park: '#cfe0bb', garden: '#cfe0bb', dog: '#cfe0bb', grass: '#cfe0bb', cemetery: '#cfe0bb', scrub: '#cfe0bb', shrubs: '#cfe0bb', wood: '#bfd6a8', rock: '#dcc6ae', water: '#b5cfdc', beach: '#efe3bf', pier: '#d3cfc4',
}
const ROW = 25, seas = new WeakMap<City, { strips: [number, number, number][]; shore: Vec[][] }>()
/** The sea where no source draws its shore: strips of open water, where each starts and how wide it is, and pieces along the shore, whose edge is found to about 2 m. */
function seaOf(city: City) {
  let out = seas.get(city)
  if (out) return out
  seas.set(city, (out = { strips: [], shore: [] }))
  const [w, s, e, n] = city.info.bounds, wet = (x: number, y: number) => city.ground.isSea(x, y), nx = Math.ceil((e - w) / ROW)
  const turn = (a: Vec, b: Vec): Vec => { let p = a, q = b; for (let i = 0; i < 4; i++) { const m: Vec = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; if (wet(...m)) p = m; else q = m } return q }
  let low = Array.from({ length: nx + 1 }, (_, i) => wet(w + i * ROW, s))
  for (let y = s; y < n; y += ROW) {
    const high = low.map((_, i) => wet(w + i * ROW, y + ROW))
    for (let i = 0, from: number | null = null; i <= nx; i++) {
      const corners = i < nx ? [low[i], low[i + 1], high[i + 1], high[i]] : [false], all = corners.every(Boolean), x = w + i * ROW
      if (all) { from ??= x; continue }
      if (from !== null) { out.strips.push([from, y, x - from]); from = null }
      if (!corners.some(Boolean)) continue
      const at: Vec[] = [[x, y], [x + ROW, y], [x + ROW, y + ROW], [x, y + ROW]]
      out.shore.push(at.flatMap((p, k) => { const m = (k + 1) % 4, q = at[m]; return [...(corners[k] ? [p] : []), ...(corners[k] !== corners[m] ? [corners[k] ? turn(p, q) : turn(q, p)] : [])] }))
    }
    low = high
  }
  return out
}
const boxes = new WeakMap<Vec[], [number, number, number, number]>()
const boxOf = (pts: Vec[]) => { let b = boxes.get(pts); if (!b) { b = [Infinity, Infinity, -Infinity, -Infinity]; for (const p of pts) { b[0] = Math.min(b[0], p[0]); b[1] = Math.min(b[1], p[1]); b[2] = Math.max(b[2], p[0]); b[3] = Math.max(b[3], p[1]) } boxes.set(pts, b) } return b }
export function drawMap(ctx: CanvasRenderingContext2D, game: Game, w: number, hgt: number, cam: Camera, extra: Partial<Extras> = {}) {
  const { city } = game, g = city.graph, dpr = ctx.canvas.width / w, k = cam.k
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = '#d9d6cb'; ctx.fillRect(0, 0, w, hgt)
  ctx.translate(w / 2, hgt / 2); ctx.rotate(cam.turn); ctx.scale(k, -k); ctx.translate(-cam.x, -cam.y)
  const reach = Math.hypot(w, hgt) / 2 / k + 20
  const path = (pts: Vec[]) => { ctx.beginPath(); for (const p of pts) ctx.lineTo(p[0], p[1]) }
  const [x0, y0, x1, y1] = [cam.x - reach, cam.y - reach, cam.x + reach, cam.y + reach], seen = (pts: Vec[]) => { const b = boxOf(pts); return b[0] < x1 && b[2] > x0 && b[1] < y1 && b[3] > y0 }
  // Darker where the map ends.
  ctx.fillStyle = '#eceae2'; for (const [bw, bs, be, bn] of city.info.boxes) ctx.fillRect(bw, bs, be - bw, bn - bs)
  for (const a of city.streets.areas) if (GROUND[a.kind] && seen(a.ring)) { path(a.ring); ctx.fillStyle = GROUND[a.kind]!; ctx.fill() }
  const more = (pts: Vec[]) => pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])))
  ctx.fillStyle = GROUND.water!
  // A mapped shore as it is drawn; a ring inside a ring is an island.
  const { shore } = city.ground
  if (shore && 'rings' in shore) { ctx.beginPath(); for (const r of shore.rings) if (seen(r)) { more(r); ctx.closePath() } ctx.fill('evenodd') }
  else {
    const water = seaOf(city)
    for (const [x, y, wide] of water.strips) if (y < y1 && y + ROW > y0) ctx.fillRect(x - 0.5, y - 0.5, wide + 1, ROW + 1)
    for (const ring of water.shore) if (seen(ring)) { path(ring); ctx.fill() }
  }
  ctx.lineJoin = 'round'; ctx.lineCap = 'butt'
  const edges = [...g.near(cam.x - reach, cam.y - reach, cam.x + reach, cam.y + reach)]
  for (const e of edges) if (e.src.kind !== 'path') { path(e.src.pts); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(e.section.left * 2, 7 / k); ctx.stroke() }
  ctx.beginPath(); for (const w of city.streets.walks) if (seen(w.pts)) more(w.pts); ctx.strokeStyle = '#f6f2e6'; ctx.lineWidth = 2.2 / k; ctx.stroke()
  for (const e of edges) if (e.src.kind === 'path') { path(e.src.pts); ctx.strokeStyle = '#8fb98a'; ctx.lineWidth = 3 / k; ctx.stroke() }
  for (const t of city.streets.tracks) if (seen(t)) { path(t); ctx.strokeStyle = '#a9afb3'; ctx.lineWidth = 1 / k; ctx.stroke() }
  for (const e of edges) if (game.wasRidden(e)) { path(e.line.offset(6 / k)); ctx.strokeStyle = '#7a4fb5'; ctx.lineWidth = 2 / k; ctx.stroke() }
  // Labels and marks are drawn in screen pixels.
  const cos = Math.cos(cam.turn), sin = Math.sin(cam.turn), at = (p: Vec): Vec => { const x = (p[0] - cam.x) * k, y = -(p[1] - cam.y) * k; return [w / 2 + x * cos - y * sin, hgt / 2 + x * sin + y * cos] }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  const text = (s: string, x: number, y: number, font: string, colour: string) => { ctx.font = font; ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(255,255,255,.92)'; ctx.strokeText(s, x, y); ctx.fillStyle = colour; ctx.fillText(s, x, y) }
  if (extra.names) {
    const taken: [number, number, number, number][] = [], free = (x: number, y: number, rw: number, rh: number) => { if (taken.some((t) => Math.abs(t[0] - x) < t[2] + rw && Math.abs(t[1] - y) < t[3] + rh)) return false; taken.push([x, y, rw, rh]); return true }
    if (extra.seen) extra.seen.splice(0, Infinity, ...drawPlaces(ctx, game, { w, h: hgt, k, at, free, text, picked: extra.place ?? null }))
    const last = new Map<string, Vec[]>(), { names } = game, two = names.two
    const called = [...edges]
    for (const e of called.sort((a, b) => b.line.length - a.line.length)) {
      if (!e.src.name || e.line.length * k < 60 || e.src.kind === 'freeway') continue
      const m = e.line.place(e.line.length / 2), [x, y] = at(m.p), was = last.get(e.src.name) ?? []
      if (was.some((q) => Math.hypot(q[0] - x, q[1] - y) < 330) || x < 0 || y < 0 || x > w || y > hgt) continue
      let a = -m.heading + cam.turn; if (Math.cos(a) < 0) a += Math.PI
      const own = short(names.line(e.src.name)), under = two && k >= 1.2 ? short(names.under(e.src.name)) : '', half = Math.max((two ? own : e.src.name).length, under.length * 0.85) * 3.1
      if (!free(x, y, half * Math.abs(Math.cos(a)) + 6, half * Math.abs(Math.sin(a)) + (under ? 12 : 6))) continue
      last.set(e.src.name, [...was, [x, y]]); ctx.save(); ctx.translate(x, y); ctx.rotate(a); text(own, 0, under ? -6 : 0, '600 11.5px system-ui', '#2a3540'); if (under) text(under, 0, 7, '500 10px system-ui', '#52606d'); ctx.restore()
    }
  }
  if (!game.auto && game.ride) { const b = game.bike, [x, y] = at(b.p); ctx.save(); ctx.translate(x, y); ctx.rotate(-b.heading + cam.turn); ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(-8, 7.5); ctx.lineTo(-4, 0); ctx.lineTo(-8, -7.5); ctx.closePath(); ctx.fillStyle = '#16202b'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.stroke(); ctx.fill(); ctx.restore() }
}
