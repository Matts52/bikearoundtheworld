// The city from above, coloured by stress. The same drawing serves the big map and the small one on the handlebars.
import type { Game } from '../app/game.ts'
import type { Vec } from '../geo/coords.ts'
import { Line } from '../geo/polyline.ts'
import type { Route } from '../route/router.ts'
import { type Walking, walkingOf } from '../app/walking.ts'
import { gaps, isOpen, type Level } from '../route/stress.ts'
import type { City } from '../world/city.ts'
import { gradeKnown } from '../world/evidence.ts'
import type { Edge } from '../world/graph.ts'
import type { Place } from '../world/places.ts'
import { estimated } from './grade.ts'
import { drawPlaces } from './places.ts'

export const LINE: Record<Level, { colour: string; width: number; dash: number[] }> = { 1: { colour: '#16805f', width: 4.2, dash: [] }, 2: { colour: '#6fa53a', width: 2.6, dash: [] }, 3: { colour: '#e08a1e', width: 3.4, dash: [9, 3] }, 4: { colour: '#b5303a', width: 4.6, dash: [2.5, 3] } }
/** A street whose level is not known: two thin kerbs, white between them, and a row of dots. Pixels on screen at every zoom. */
export const OPEN = { kerb: '#7d8890', ink: '#2a3540', wide: 6.4, white: 4.4, dot: 2.8, gap: 11, near: 9 }
/** Draws lines as such streets, all of one stroke before the next, so that no dot is cut at a corner. In bunches: a single path across the whole city takes the browser longer to paint. `k`: pixels a metre. */
export function strokeOpen(ctx: CanvasRenderingContext2D, lines: Vec[][], k = 1, gap = OPEN.gap) {
  const lay = (colour: string, wide: number, cap: CanvasLineCap, dash: number[]) => {
    ctx.strokeStyle = colour; ctx.lineWidth = wide / k; ctx.lineCap = cap; ctx.setLineDash(dash)
    for (let i = 0; i < lines.length; i += 20) { ctx.beginPath(); for (const l of lines.slice(i, i + 20)) l.forEach((p, n) => (n ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke() }
  }
  lay(OPEN.kerb, OPEN.wide, 'butt', []); lay('#ffffff', OPEN.white, 'butt', []); lay(OPEN.ink, OPEN.dot, 'round', [0.01 / k, gap / k])
  ctx.setLineDash([]); ctx.lineCap = 'butt'
}
/** The mark of what the map does not say, in screen pixels: a white disc with a dotted ring, and a question mark where there is one to ask. */
function doubt(ctx: CanvasRenderingContext2D, x: number, y: number, ask: boolean) {
  ctx.beginPath(); ctx.arc(x, y, 8, 0, 7); ctx.fillStyle = '#ffffff'; ctx.fill()
  ctx.beginPath(); ctx.arc(x, y, 8, 0, 2 * Math.PI); ctx.lineCap = 'round'; ctx.setLineDash([0.01, (2 * Math.PI * 8) / 14 - 0.01]); ctx.lineWidth = 2.2; ctx.strokeStyle = OPEN.ink; ctx.stroke(); ctx.setLineDash([]); ctx.lineCap = 'butt'
  if (ask) { ctx.fillStyle = OPEN.ink; ctx.font = '700 11px system-ui'; ctx.fillText('?', x, y + 0.5) }
}
/** A bike, struck out: bikes may not. The same lines serve the panel. In a box of 24 by 24. */
export const NO_BIKES = 'M8 15.2a2.6 2.6 0 1 1-5.2 0a2.6 2.6 0 1 1 5.2 0M21.2 15.2a2.6 2.6 0 1 1-5.2 0a2.6 2.6 0 1 1 5.2 0M5.4 15.2 9 9.6h6l3.6 5.6M9 9.6l2.8 5.6L15 9.6M15 9.6 14.2 7.6h2M7.8 8h2.4'
let bike: Path2D | null = null
function noBikes(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.beginPath(); ctx.arc(x, y, 9, 0, 7); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = OPEN.ink; ctx.lineWidth = 1.8; ctx.stroke()
  ctx.save(); ctx.translate(x - 7.8, y - 7.8); ctx.scale(0.65, 0.65); ctx.lineWidth = 1.7; ctx.stroke((bike ??= new Path2D(NO_BIKES))); ctx.restore()
  ctx.beginPath(); ctx.moveTo(x - 6.2, y - 6.2); ctx.lineTo(x + 6.2, y + 6.2); ctx.lineWidth = 2; ctx.stroke()
}
export interface Camera { x: number; y: number; k: number; turn: number }
/** An end of the route, or with no text a stop between. */
export interface Mark { p: Vec; text: 'A' | 'B' | '' }
export interface Extras { routes: { route: Route; on: boolean }[]; marks: Mark[]; picked: Edge | null; names: boolean; /** The place asked about, and a list to fill with the places drawn. */ place: Place | null; seen: Seen[] }
export interface Seen { p: Place; x: number; y: number }

/** Streets for walking: edge, paving and the ties across it. */
const WALK = { edge: '#b9a98a', fill: '#efe6d3', tie: '#a08e6b' }
/** Short forms for the map alone, the Azerbaijani ones as the map's own addresses write them. */
const short = (name: string) => name.replace(/ Street$/, ' St').replace(/ Avenue$/, ' Ave').replace(/ küçəsi$/, ' küç.').replace(/ prospekti$/, ' pr.')
const lined = new WeakMap<Route, Line>()
const lineOf = (r: Route) => { let l = lined.get(r); if (!l) lined.set(r, (l = new Line(r.pts))); return l }
/** What the map says of bikes on each street for walking in view, once for each name. Never on park paths: hundreds of question marks would say nothing. */
function walkMarks(ctx: CanvasRenderingContext2D, { all }: Walking, { k, w, hgt, at, free }: { k: number; w: number; hgt: number; at: (p: Vec) => Vec; free: (x: number, y: number, rw: number, rh: number) => boolean }) {
  if (k < 1.2) return
  const done = new Set<string>()
  for (const { walk, line, kind } of all.filter((o) => o.kind === 'street').sort((a, b) => b.line.length - a.line.length)) {
    if (kind !== 'street' || !walk.name || done.has(walk.name)) continue
    // Not in the middle, where the name stands.
    const [x, y] = at(line.place(line.length * 0.15).p)
    if (x < 10 || y < 10 || x > w - 10 || y > hgt - 10 || !free(x, y, 9, 9)) continue
    done.add(walk.name); if (walk.bikes === 'no') noBikes(ctx, x, y); else doubt(ctx, x, y, true)
  }
}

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
/** Steepness of each street, and which end is higher. */
const steep = new WeakMap<Edge, number>()
const gradeOf = (game: Game, e: Edge) => { let g = steep.get(e); if (g === undefined) { const a = e.line.place(0).p, b = e.line.place(e.line.length).p, h = game.city.ground; g = (h.on(e.id, b) - h.on(e.id, a)) / Math.max(20, e.line.length); steep.set(e, g) } return g }

export function drawMap(ctx: CanvasRenderingContext2D, game: Game, w: number, hgt: number, cam: Camera, extra: Partial<Extras> = {}) {
  const { city, router } = game, g = city.graph, dpr = ctx.canvas.width / w, k = cam.k
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = '#d9d6cb'; ctx.fillRect(0, 0, w, hgt)
  ctx.translate(w / 2, hgt / 2); ctx.rotate(cam.turn); ctx.scale(k, -k); ctx.translate(-cam.x, -cam.y)
  const reach = Math.hypot(w, hgt) / 2 / k + 20
  const path = (pts: Vec[]) => { ctx.beginPath(); for (const p of pts) ctx.lineTo(p[0], p[1]) }
  const [x0, y0, x1, y1] = [cam.x - reach, cam.y - reach, cam.x + reach, cam.y + reach], seen = (pts: Vec[]) => { const b = boxOf(pts); return b[0] < x1 && b[2] > x0 && b[1] < y1 && b[3] > y0 }
  // Darker where the map ends.
  ctx.fillStyle = '#eceae2'; for (const [bw, bs, be, bn] of city.info.boxes) ctx.fillRect(bw, bs, be - bw, bn - bs)
  for (const a of city.streets.areas) if (GROUND[a.kind] && seen(a.ring)) { path(a.ring); ctx.fillStyle = GROUND[a.kind]!; ctx.fill() }
  // The city's own look for what its map does not say. The other cities draw as they always did.
  const bare = !g.edges?.length, map = !bare && gaps(g), foot = bare ? null : walkingOf(city), guess = !bare && estimated(city), more = (pts: Vec[]) => pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])))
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
  if (foot) {
    const all = foot.all.filter((o) => seen(o.walk.pts)), lay = (kind: string) => { ctx.beginPath(); for (const o of all) if (o.kind === kind) more(o.walk.pts) }
    ctx.beginPath(); for (const o of all) if (o.kind === 'square') { more(o.walk.pts); ctx.closePath() } ctx.fillStyle = WALK.fill; ctx.fill()
    // Paving by texture, not by colour: thin ties across the street.
    lay('street'); ctx.strokeStyle = WALK.edge; ctx.lineWidth = 10.6 / k; ctx.stroke(); ctx.strokeStyle = WALK.fill; ctx.lineWidth = 9 / k; ctx.stroke(); ctx.strokeStyle = WALK.tie; ctx.lineWidth = 5.6 / k; ctx.setLineDash([1.2 / k, 5 / k]); ctx.stroke(); ctx.setLineDash([])
    if (k >= 0.8) { ctx.beginPath(); for (const o of all) if (o.kind === 'path' || o.kind === 'steps') more(o.walk.pts); ctx.strokeStyle = WALK.edge; ctx.lineWidth = 2.2 / k; ctx.stroke(); ctx.strokeStyle = WALK.fill; ctx.lineWidth = 1 / k; ctx.stroke() }
  }
  for (const t of city.streets.tracks) if (seen(t)) { path(t); ctx.strokeStyle = '#a9afb3'; ctx.lineWidth = 1 / k; ctx.stroke() }
  const open: Vec[][] = []
  for (const e of edges) {
    if (!e.src.bikeOk) continue
    const a = g.bikeMay(e, 1) ? router.stressOf(e, 1) : null, b = g.bikeMay(e, -1) ? router.stressOf(e, -1) : null, worse = !a ? b : !b || a.level > b.level || (a.level === b.level && !(isOpen(a) && !isOpen(b))) ? a : b, s = worse && { level: worse.level, atLeast: !!(a?.atLeast || b?.atLeast) }
    if (!s) continue
    if (isOpen(worse)) { if (seen(e.src.pts)) open.push(e.src.pts); continue }
    const l = LINE[s.level]
    path(e.src.pts); ctx.strokeStyle = l.colour; ctx.lineWidth = l.width / k; ctx.setLineDash(l.dash.map((d) => d / k)); ctx.stroke()
    // Hollow: could be worse, something is unknown. But nothing is worse than Hard, and in grey a hollow one looks like dots.
    if (s.atLeast && !(map && s.level === 4)) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = (l.width * 0.36) / k; ctx.stroke() }
    ctx.setLineDash([])
  }
  if (open.length) strokeOpen(ctx, open, k, extra.names ? OPEN.gap : OPEN.near) // last, over the ends of the others
  // Arrows point uphill: one for 5% or more, two for 10%, three for 15%.
  const about: Vec[] = [], rings: Line[] = []
  if (extra.names) for (const e of edges) {
    const grade = gradeOf(game, e), n = Math.min(3, Math.floor(Math.abs(grade) / 0.05)), up = grade > 0 ? 1 : -1, size = 4.5 / k
    if (guess && e.inner) continue
    if (guess && e.src.kind !== 'freeway') {
      const known = gradeKnown(city, e.id), steep = Math.abs(grade), band = known.how === 'estimate' ? known.band : 0
      if (known.how === 'unknown' || (band >= steep && steep + band >= 0.08 - 1e-9)) { if (e.line.length * k > 60) rings.push(e.line); continue }
      if (band >= steep) continue
      if (n && e.line.length * k >= 34) { const q = e.line.place(e.line.length / 3 - (up * 11) / k); about.push(q.p) }
    }
    if (!n || e.src.kind === 'freeway' || e.line.length * k < 34) continue
    ctx.strokeStyle = '#2a3540'; ctx.lineWidth = 1.5 / k
    for (let i = 0; i < n; i++) { const q = e.line.place(e.line.length / 3 + up * i * size * 1.1), c = Math.cos(q.heading) * up, s = Math.sin(q.heading) * up; ctx.beginPath(); ctx.moveTo(q.p[0] - c * size - s * size, q.p[1] - s * size + c * size); ctx.lineTo(q.p[0], q.p[1]); ctx.lineTo(q.p[0] - c * size + s * size, q.p[1] - s * size - c * size); ctx.stroke() }
  }
  for (const e of edges) if (game.wasRidden(e)) { path(e.line.offset(6 / k)); ctx.strokeStyle = '#7a4fb5'; ctx.lineWidth = 2 / k; ctx.stroke() }
  if (extra.picked) { path(extra.picked.src.pts); ctx.strokeStyle = 'rgba(22,32,43,.45)'; ctx.lineWidth = 12 / k; ctx.lineCap = 'round'; ctx.stroke(); ctx.lineCap = 'butt' }
  for (const { route, on } of [...extra.routes ?? []].sort((a, b) => Number(a.on) - Number(b.on))) {
    path(route.pts); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = (on ? 9 : 6) / k; ctx.stroke(); ctx.strokeStyle = on ? '#1f6fe5' : '#7f97b8'; ctx.lineWidth = (on ? 5.5 : 3) / k; ctx.setLineDash(on ? [] : [8 / k, 5 / k]); ctx.stroke(); ctx.setLineDash([])
  }
  // Labels and marks are drawn in screen pixels.
  const cos = Math.cos(cam.turn), sin = Math.sin(cam.turn), at = (p: Vec): Vec => { const x = (p[0] - cam.x) * k, y = -(p[1] - cam.y) * k; return [w / 2 + x * cos - y * sin, hgt / 2 + x * sin + y * cos] }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  const text = (s: string, x: number, y: number, font: string, colour: string) => { ctx.font = font; ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(255,255,255,.92)'; ctx.strokeText(s, x, y); ctx.fillStyle = colour; ctx.fillText(s, x, y) }
  for (const p of about) { const [x, y] = at(p); text('~', x, y, '700 13px system-ui', OPEN.ink) }
  // Where the map does not say who must stop, on the chosen way. Two that would touch are one.
  if (extra.names && k >= 0.4) for (const { route, on } of extra.routes ?? []) if (on && route.missing.nobodyKnowsAt.length) {
    const line = lineOf(route), put: Vec[] = []
    for (const s of route.missing.nobodyKnowsAt) { const [x, y] = at(line.place(s).p); if (put.some((q) => Math.hypot(q[0] - x, q[1] - y) < 18)) continue; put.push([x, y]); doubt(ctx, x, y, true) }
  }
  if (extra.names) {
    const taken: [number, number, number, number][] = [], free = (x: number, y: number, rw: number, rh: number) => { if (taken.some((t) => Math.abs(t[0] - x) < t[2] + rw && Math.abs(t[1] - y) < t[3] + rh)) return false; taken.push([x, y, rw, rh]); return true }
    if (extra.seen) extra.seen.splice(0, Infinity, ...drawPlaces(ctx, game, { w, h: hgt, k, at, free, text, picked: extra.place ?? null }))
    const last = new Map<string, Vec[]>(), { names } = game, two = names.two
    if (foot) for (const o of foot.all) if (o.kind === 'square' && o.walk.name && o.line.length * k > 160 && seen(o.walk.pts)) {
      const [cx, cy] = o.walk.pts.reduce((m, p): Vec => [m[0] + p[0] / o.walk.pts.length, m[1] + p[1] / o.walk.pts.length], [0, 0]), [x, y] = at([cx, cy]), own = short(names.line(o.walk.name))
      if (free(x, y, own.length * 3.1, 7)) text(own, x, y, '600 11.5px system-ui', '#2a3540')
    }
    // Beside the names, not under them: where a street has no room for its ring, the panel still says it.
    for (const l of rings) for (const f of [1 / 3, 2 / 3, 1 / 2]) { const [x, y] = at(l.place(l.length * f).p); if (free(x, y, 8, 8)) { doubt(ctx, x, y, false); break } }
    if (foot) walkMarks(ctx, foot, { k, w, hgt, at, free })
    const called: { src: { name: string; kind?: string }; line: Line }[] = [...edges, ...(foot?.all ?? []).filter((o) => o.kind === 'street' && o.walk.name && seen(o.walk.pts)).map((o) => ({ src: { name: o.walk.name! }, line: o.line }))]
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
  for (const pin of game.store.data.pins) {
    const [x, y] = at(game.local(pin.at)); ctx.fillStyle = pin.kind === 'liked' ? '#2f9e5b' : '#d1493b'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath()
    if (pin.kind === 'liked') ctx.arc(x, y, 6, 0, 7); else ctx.rect(x - 5.5, y - 5.5, 11, 11)
    ctx.fill(); ctx.stroke()
  }
  for (const { p, text: letter } of extra.marks ?? []) {
    const [x, y] = at(p); ctx.beginPath(); ctx.arc(x, y, letter ? 12 : 8, 0, 7); ctx.fillStyle = letter ? '#1f6fe5' : '#fff'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = letter ? '#fff' : '#1f6fe5'; ctx.stroke()
    if (letter) { ctx.fillStyle = '#fff'; ctx.font = '700 13px system-ui'; ctx.fillText(letter, x, y + 1) }
  }
  if (!game.auto && game.ride) { const b = game.bike, [x, y] = at(b.p); ctx.save(); ctx.translate(x, y); ctx.rotate(-b.heading + cam.turn); ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(-8, 7.5); ctx.lineTo(-4, 0); ctx.lineTo(-8, -7.5); ctx.closePath(); ctx.fillStyle = '#16202b'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.stroke(); ctx.fill(); ctx.restore() }
}
