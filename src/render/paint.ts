// Paints the ground from the lane graph: asphalt, sidewalks, bikeways, markings, tracks, parks.
// Drawn in metres onto a canvas, so nothing here can disagree with the lanes that traffic and scoring use.
import type { Vec } from '../geo/coords.ts'
import type { City } from '../world/city.ts'
import type { Dir, Edge } from '../world/graph.ts'
import { pavementOf, TRACK } from '../world/pavement.ts'

type Ctx = CanvasRenderingContext2D
export const COLOUR = {
  yard: '#98a07c', park: '#7ea65a', wood: '#6f9150', pitch: '#8cb562', playground: '#c9b48a', walk: '#b3a98f', sidewalk: '#a29e93', kerb: '#b5b0a4', pathside: '#a5a196',
  asphalt: '#5b5d62', alley: '#66686b', parking: '#64666a', path: '#6d6f70', bike: '#4a7c62', separated: '#3a8a5f', white: '#eceae2', yellow: '#e0b03a', bus: '#54565c', rail: '#8d9196', railbed: '#51535a',
}
export class Painter {
  private city: City
  private grain: CanvasPattern | null = null
  private parks: { ring: Vec[]; kind: string; box: [number, number, number, number] }[]
  private walks: { pts: Vec[]; box: [number, number, number, number] }[]
  private tracks: { pts: Vec[]; box: [number, number, number, number] }[]
  /** Pieces of track that run in a street, where the paving keeps clear of them. */
  private inStreet: { pts: Vec[]; box: [number, number, number, number] }[]
  constructor(city: City) {
    this.city = city
    const box = (pts: Vec[]): [number, number, number, number] => [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))]
    this.parks = city.streets.areas.map((a) => ({ ring: a.ring, kind: a.kind, box: box(a.ring) }))
    this.walks = city.streets.walks.map((pts) => ({ pts, box: box(pts) }))
    this.tracks = city.streets.tracks.map((pts) => ({ pts, box: box(pts) }))
    this.inStreet = city.streets.tracks.flatMap((t) => t.slice(1).map((b, i): Vec[] => [t[i], b])).filter(([a, b]) => {
      const m: Vec = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
      return [...city.graph.around(m, 2)].some((e) => e.src.kind === 'street' && e.line.nearest(m).d < e.section.left + e.section.sidewalkL)
    }).map((pts) => ({ pts, box: box(pts) }))
  }
  /** Paints a square of ground with its south-west corner at x0, y0. */
  paint(ctx: Ctx, x0: number, y0: number, size: number, px: number) {
    const k = px / size, x1 = x0 + size, y1 = y0 + size, fine = k > 6
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.fillStyle = COLOUR.yard; ctx.fillRect(0, 0, px, px)
    ctx.setTransform(k, 0, 0, -k, -x0 * k, y1 * k)
    ctx.lineJoin = 'round'
    const hits = (b: [number, number, number, number], pad = 4) => b[0] < x1 + pad && b[2] > x0 - pad && b[1] < y1 + pad && b[3] > y0 - pad
    for (const a of this.parks) if (hits(a.box)) { ctx.fillStyle = COLOUR[a.kind as 'park']; this.fill(ctx, a.ring) }
    ctx.lineCap = 'round'
    for (const w of this.walks) if (hits(w.box)) this.stroke(ctx, w.pts, 2.2, COLOUR.walk)
    const edges = [...this.city.graph.near(x0 - 12, y0 - 12, x1 + 12, y1 + 12)].filter((e) => e.src.kind !== 'freeway').sort((a, b) => a.id - b.id)
    const streets = edges.filter((e) => e.src.kind !== 'path'), paths = edges.filter((e) => e.src.kind === 'path')
    // Under and beyond the raised slab (render/pavement.ts), in the colour it has from afar.
    const beside = (e: Edge) => 2 * (e.section.left + Math.min(e.section.sidewalkL, e.section.sidewalkR)), link = (e: Edge) => e.inner && e.src.cls !== 'service'
    for (const e of streets) if (e.section.sidewalkL > 0 && link(e)) this.stroke(ctx, e.src.pts, beside(e), COLOUR.asphalt)
    for (const e of streets) if (e.section.sidewalkL > 0 && !link(e)) this.stroke(ctx, e.src.pts, beside(e), COLOUR.sidewalk)
    for (const e of streets) if (e.section.sidewalkL > 0 && e.src.cls !== 'service') for (const side of [1, -1] as const) this.back(ctx, e, side)
    for (const e of streets) if (e.section.sidewalkL > 0 && e.src.cls !== 'service' && !e.inner) this.stroke(ctx, e.src.pts, 2 * e.section.left + 0.3, COLOUR.kerb)
    for (const t of this.inStreet) if (hits(t.box)) this.stroke(ctx, t.pts, 2 * TRACK + 0.04, COLOUR.asphalt)
    for (const e of paths) this.stroke(ctx, e.src.pts, 2 * e.section.left + 0.5, COLOUR.pathside)
    for (const e of paths) this.stroke(ctx, e.src.pts, 2 * e.section.left, COLOUR.path)
    for (const e of streets) if (e.src.cls === 'service') this.stroke(ctx, e.src.pts, 2 * e.section.left, COLOUR.alley)
    for (const e of streets) if (e.src.cls !== 'service') this.stroke(ctx, e.src.pts, 2 * e.section.left, COLOUR.asphalt)
    ctx.lineCap = 'butt'
    // Rounded corners give a little ground to the road. The hair of stroke closes the seams between squares.
    if (size <= 128) { ctx.fillStyle = ctx.strokeStyle = COLOUR.asphalt; ctx.lineWidth = 0.04; for (const ring of pavementOf(this.city).cuts(x0, y0, x1, y1, size > 32 ? 0.5 : 0.25)) { this.fill(ctx, ring); ctx.stroke() } }
    for (const t of this.tracks) if (hits(t.box)) {
      this.stroke(ctx, t.pts, 2.3, COLOUR.railbed)
      if (k > 2) for (const side of [-0.72, 0.72]) this.stroke(ctx, shift(t.pts, side), Math.max(0.09, 1 / k), COLOUR.rail)
    }
    if (k > 1.2) for (const e of streets) this.lanes(ctx, e, fine, k)
    if (fine) for (const e of paths) if (!e.src.oneway && !e.inner && e.line.length > 30) this.dash(ctx, e, 0, 0.1, 1, 2.5, COLOUR.yellow)
    if (fine) { // A little grain so close asphalt is not a flat sheet.
      this.grain ??= grain(ctx)
      if (this.grain) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 0.5; ctx.fillStyle = this.grain; ctx.fillRect(0, 0, px, px); ctx.globalAlpha = 1 }
    }
  }
  private lanes(ctx: Ctx, e: Edge, fine: boolean, k: number) {
    const { section: sec, trimA, trimB, line } = e, a = trimA + 0.3, b = line.length - trimB - 0.3
    if (e.inner || b - a < 3) return
    for (const s of sec.strips) {
      if (s.kind === 'park') this.band(ctx, e, s.from, s.to, a, b, COLOUR.parking)
      if (s.kind === 'bus') this.band(ctx, e, s.from, s.to, a, b, COLOUR.bus)
      if (s.kind === 'bike') {
        const colour = s.to - s.from > 1.7 ? COLOUR.separated : COLOUR.bike, guarded = sec.strips.some((x) => x.guard && (Math.abs(x.to - s.from) < 0.05 || Math.abs(x.from - s.to) < 0.05))
        // A separated bikeway opens up before a marked junction: broken green says cars may cross here.
        const g = this.city.graph, a2 = guarded ? trimA + g.mixing(e, -1, (s.dir || 1) as Dir) : a, b2 = guarded ? line.length - trimB - g.mixing(e, 1, (s.dir || 1) as Dir) : b
        this.band(ctx, e, s.from, s.to, a2, b2, colour)
        if (guarded) for (const [from, to] of [[a, a2], [b2, b]]) if (to - from > 6) for (let d = from; d < to - 0.5; d += 2.4) this.band(ctx, e, s.from, s.to, d, Math.min(to, d + 1.2), colour); else if (to > from) this.band(ctx, e, s.from, s.to, from, to, colour)
      }
    }
    const g = this.city.graph, thin = Math.max(0.11, 0.8 / k)
    const endA = g.approachOf(e.id, -1), endB = g.approachOf(e.id, 1)
    const back = (x: typeof endA) => { const j = x && g.junctions[x.junction]; return j && j.approaches.length > 2 && j.marked ? 4.6 : 0.8 }
    const a1 = a + (trimA > 0 ? back(endA) : 0), b1 = b - (trimB > 0 ? back(endB) : 0)
    if (b1 - a1 < 2) return
    for (let i = 0; i < sec.strips.length; i++) {
      const s = sec.strips[i], n = sec.strips[i + 1]
      if (s.kind === 'buffer') {
        for (const at of [s.from, s.to]) this.band(ctx, e, at - thin / 2, at + thin / 2, a1, b1, COLOUR.white)
        if (fine) for (let d = a1 + 1; d < b1 - 1; d += 3) this.quad(ctx, e, [[d, s.from], [d + 0.7, s.to], [d + 0.95, s.to], [d + 0.25, s.from]], COLOUR.white)
      }
      if (!n) continue
      const at = s.from, pair = `${s.kind}/${n.kind}`
      if (pair === 'drive/drive' && s.dir !== n.dir) { if (e.src.cls !== 'residential' || sec.strips.filter((x) => x.kind === 'drive').length > 2) for (const o of [-0.13, 0.13]) this.band(ctx, e, at + o - thin / 2, at + o + thin / 2, a1, b1, COLOUR.yellow) }
      else if (pair === 'drive/drive') this.dash(ctx, e, at, thin, 3, 6, COLOUR.white, a1, b1)
      else if ((pair === 'drive/bus' || pair === 'bus/drive') && s.dir !== n.dir) for (const o of [-0.13, 0.13]) this.band(ctx, e, at + o - thin / 2, at + o + thin / 2, a1, b1, COLOUR.yellow)
      else if (pair === 'drive/bus' || pair === 'bus/drive') this.band(ctx, e, at - thin / 2, at + thin / 2, a1, b1, COLOUR.white)
      else if (pair === 'drive/turn' || pair === 'turn/drive') this.band(ctx, e, at - thin / 2, at + thin / 2, a1, b1, COLOUR.yellow)
      else if ((s.kind === 'bike') !== (n.kind === 'bike') && s.kind !== 'buffer' && n.kind !== 'buffer') this.band(ctx, e, at - thin / 2, at + thin / 2, a1, b1, COLOUR.white)
      else if (fine && (s.kind === 'park' || n.kind === 'park') && s.kind !== 'buffer' && n.kind !== 'buffer') this.dash(ctx, e, at, 0.08, 0.5, 5.4, COLOUR.white, a1, b1)
    }
    for (const dir of [1, -1] as Dir[]) {
      const ap = dir === 1 ? endB : endA, end = dir === 1 ? b : a, j = ap && g.junctions[ap.junction]
      const mine = sec.strips.filter((s) => s.dir === dir && (s.kind === 'drive' || s.kind === 'bike' || s.kind === 'bus'))
      if (j && j.approaches.length > 2 && (dir === 1 ? trimB : trimA) > 0) {
        if (j.marked) for (let y = -sec.right + 0.35; y < sec.left - 0.4; y += 1.05) this.band(ctx, e, y, y + 0.55, end - dir * 3.5, end - dir * 0.6, COLOUR.white)
        const line = end - dir * (j.marked ? 4.2 : 1.2)
        if (ap.control !== 'none' && mine.length) {
          this.band(ctx, e, Math.min(...mine.map((s) => s.from)), Math.max(...mine.map((s) => s.to)), line, line - dir * 0.4, COLOUR.white)
          if (fine && ap.control === 'stop') for (const s of mine) if (s.kind === 'drive') this.word(ctx, e, dir, line - dir * 3.4, (s.from + s.to) / 2, 'STOP', 1.9)
        }
      }
      if (!fine) continue
      const bike = g.bike(e, dir), own = mine.find((s) => s.kind === 'bike')
      if (own) for (let d = 12; d < b - a - 8; d += 45) this.rider(ctx, e, dir, dir === 1 ? a + d : b - d, (own.from + own.to) / 2, false)
      else if (bike?.type === 'shared') for (let d = 14; d < b - a - 10; d += 50) this.rider(ctx, e, dir, dir === 1 ? a + d : b - d, g.rideSide(e, dir) + dir * 0.35, true)
      for (const s of mine) if (s.kind === 'bus') for (let d = 16; d < b - a - 10; d += 40) this.word(ctx, e, dir, dir === 1 ? a + d : b - d, (s.from + s.to) / 2, 'BUS', 1.9)
      if (e.src.oneway && dir === 1) {
        const lanes = mine.filter((s) => s.kind === 'drive').sort((x, y) => x.from - y.from), turning = e.src.crossF ? lanes[e.src.bikeLeft ? lanes.length - 1 : 0] : undefined
        for (const s of lanes) this.arrow(ctx, e, Math.min(a + 14, (a + b) / 2), (s.from + s.to) / 2, s !== turning ? 0 : e.src.bikeLeft ? -1 : 1)
        if (turning && b - a > 40) this.arrow(ctx, e, b - 12, (turning.from + turning.to) / 2, e.src.bikeLeft ? -1 : 1)
      }
    }
  }
  /** The sidewalk of one side, out to the walls behind it. */
  private back(ctx: Ctx, e: Edge, side: 1 | -1) {
    const walk = pavementOf(this.city), far: Vec[] = []
    for (let i = 0; i <= Math.ceil(e.line.length); i++) far.push(e.line.place(Math.min(i, e.line.length), side * (e.section.left + walk.back(e, side, i))).p)
    ctx.fillStyle = COLOUR.sidewalk; this.fill(ctx, [...e.src.pts, ...far.reverse()])
  }
  private fill(ctx: Ctx, ring: Vec[]) { ctx.beginPath(); for (const p of ring) ctx.lineTo(p[0], p[1]); ctx.closePath(); ctx.fill() }
  private stroke(ctx: Ctx, pts: Vec[], width: number, colour: string) { ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.beginPath(); for (const p of pts) ctx.lineTo(p[0], p[1]); ctx.stroke() }
  /** Fills between two offsets from the centre line. */
  private band(ctx: Ctx, e: Edge, from: number, to: number, s0: number, s1: number, colour: string) {
    if (s0 > s1) [s0, s1] = [s1, s0]
    ctx.fillStyle = colour
    this.fill(ctx, [...e.line.offset(from, s0, s1), ...e.line.offset(to, s0, s1).reverse()])
  }
  private dash(ctx: Ctx, e: Edge, at: number, w: number, on: number, off: number, colour: string, s0 = e.trimA, s1 = e.line.length - e.trimB) {
    for (let d = s0; d < s1 - 0.2; d += on + off) this.band(ctx, e, at - w / 2, at + w / 2, d, Math.min(s1, d + on), colour)
  }
  private quad(ctx: Ctx, e: Edge, at: [number, number][], colour: string) { ctx.fillStyle = colour; this.fill(ctx, at.map(([s, side]) => e.line.place(s, side).p)) }
  /** Draws in a frame with x to the right of travel and y forward, in metres. */
  private frame(ctx: Ctx, e: Edge, dir: Dir, s: number, side: number, draw: () => void) {
    const q = e.line.place(s, side)
    ctx.save(); ctx.translate(q.p[0], q.p[1]); ctx.rotate(q.heading + (dir === 1 ? -Math.PI / 2 : Math.PI / 2)); draw(); ctx.restore()
  }
  private word(ctx: Ctx, e: Edge, dir: Dir, s: number, side: number, text: string, width: number) {
    this.frame(ctx, e, dir, s, side, () => { ctx.scale(1, -2.3); ctx.fillStyle = COLOUR.white; ctx.font = '700 0.9px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(text, 0, 0, width) })
  }
  private arrow(ctx: Ctx, e: Edge, s: number, side: number, turn: -1 | 0 | 1 = 0) {
    this.frame(ctx, e, 1, s, side, () => { ctx.fillStyle = COLOUR.white; ctx.beginPath(); for (const [x, y] of turn ? [[-0.09, 0], [-0.09, 2.2], [0.45, 2.2], [0.45, 2.8], [1, 2], [0.45, 1.2], [0.45, 1.8], [0.09, 1.8], [0.09, 0]].map(([x, y]) => [x * turn, y]) : [[-0.09, 0], [-0.09, 1.7], [-0.42, 1.7], [0, 2.9], [0.42, 1.7], [0.09, 1.7], [0.09, 0]]) ctx.lineTo(x, y); ctx.fill() })
  }
  private rider(ctx: Ctx, e: Edge, dir: Dir, s: number, side: number, chevrons: boolean) {
    this.frame(ctx, e, dir, s, side, () => {
      ctx.strokeStyle = COLOUR.white; ctx.lineWidth = 0.09; ctx.beginPath()
      for (const x of [-0.42, 0.42]) { ctx.moveTo(x + 0.27, 0.5); ctx.ellipse(x, 0.5, 0.27, 0.45, 0, 0, 7) }
      ctx.moveTo(-0.42, 0.5); ctx.lineTo(-0.12, 1.25); ctx.lineTo(0.32, 1.25); ctx.lineTo(0, 0.5); ctx.lineTo(-0.12, 1.25); ctx.moveTo(0.42, 0.5); ctx.lineTo(0.28, 1.6); ctx.stroke()
      if (chevrons) { ctx.lineWidth = 0.14; for (const y of [2, 2.6]) { ctx.beginPath(); ctx.moveTo(-0.45, y); ctx.lineTo(0, y + 0.5); ctx.lineTo(0.45, y); ctx.stroke() } }
    })
  }
}
function shift(pts: Vec[], side: number): Vec[] {
  return pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] - ((b[1] - a[1]) / L) * side, p[1] + ((b[0] - a[0]) / L) * side] })
}
function grain(ctx: Ctx): CanvasPattern | null {
  const c = document.createElement('canvas'); c.width = c.height = 256
  const g = c.getContext('2d')!, image = g.createImageData(256, 256)
  for (let i = 0; i < image.data.length; i += 4) { const v = Math.random() < 0.5 ? 0 : 255; image.data[i] = image.data[i + 1] = image.data[i + 2] = v; image.data[i + 3] = Math.random() * 26 }
  g.putImageData(image, 0, 0)
  return ctx.createPattern(c, 'repeat')
}
