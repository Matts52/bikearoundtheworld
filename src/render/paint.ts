// Paints the ground from the lane graph: asphalt, sidewalks, bikeways, markings, tracks, parks.
// Drawn in metres onto a canvas, so nothing here can disagree with the lanes that traffic and scoring use.
import type { Vec } from '../geo/coords.ts'
import { hash, rng } from '../geo/random.ts'
import type { City } from '../world/city.ts'
import type { Dir, Edge } from '../world/graph.ts'
import type { PackTile } from '../world/pack.ts'
import { pavementOf, TRACK } from '../world/pavement.ts'
import { BUFFER, type Mark, marked, marksOf, TRACK_EDGE, TRACK_LINE } from './bikeways.ts'
import { Parkland } from './parkland.ts'
import { blocks } from './stones.ts'

type Ctx = CanvasRenderingContext2D
type Box = [number, number, number, number]
const boxOf = (pts: Vec[]): Box => [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))]
/** Dots to the metre from which the feet of buildings and the pits of trees are painted. */
const SHADE = 1.2
export const COLOUR = {
  yard: '#8f9a70', bare: '#a29d90', paved: '#96938b', water: '#7f9fb0', brink: '#aaa290', seawall: '#a39c8f', sidewalk: '#a29e93', kerb: '#b5b0a4', pathside: '#a5a196',
  asphalt: '#5b5d62', alley: '#66686b', stone: '#85817a', slabs: '#8f8b83', parking: 'rgba(150,152,158,.13)', path: '#6d6f70', bike: '#4a7c62', separated: '#3a8a5f', track: '#38876b', white: '#eceae2', yellow: '#e0b03a', bus: 'rgba(30,32,42,.16)', rail: '#8d9196', railbed: '#51535a',
}
export class Painter {
  private city: City
  private textures: Record<'ground' | 'asphalt', CanvasPattern> | null = null
  /** What stands on the open tiles. */
  private standing = new Map<string, { buildings: { ring: Vec[]; box: Box }[]; box: Box }>()
  private parks: Parkland
  private tracks: { pts: Vec[]; box: Box }[]
  /** Pieces of track that run in a street, where the paving keeps clear of them. */
  private inStreet: { pts: Vec[]; box: Box }[]
  /** The colour of the line between the two directions. */
  private middle: string
  /** Ground the map says nothing about is plain, not grass. */
  private bare: boolean
  /** Green, buffers and blocks that photos show, by bikeway. */
  private seen: Map<number, Mark[]>
  constructor(city: City) {
    this.city = city; this.middle = COLOUR[city.settings.centreLine ?? 'yellow']; this.bare = !!city.settings.bare; this.seen = marksOf(city)
    const box = boxOf
    this.parks = new Parkland(city)
    this.tracks = city.streets.tracks.map((pts) => ({ pts, box: box(pts) }))
    this.inStreet = city.streets.tracks.flatMap((t) => t.slice(1).map((b, i): Vec[] => [t[i], b])).filter(([a, b]) => {
      const m: Vec = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
      return [...city.graph.around(m, 2)].some((e) => e.src.kind === 'street' && e.line.nearest(m).d < e.section.left + e.section.sidewalkL)
    }).map((pts) => ({ pts, box: box(pts) }))
  }
  /** Takes note of what stands on a tile. Returns the square its marks on the ground reach, or null when there are none. */
  put(key: string, tile: PackTile): Box | null {
    const buildings = tile.buildings.map((b) => ({ ring: b.ring, box: boxOf(b.ring) })), corners = [...buildings.flatMap((b): Vec[] => [[b.box[0], b.box[1]], [b.box[2], b.box[3]]]), ...this.parks.put(key, tile.parkTrees ?? [])]
    if (!corners.length) return null
    const [w, s, e, n] = boxOf(corners), box: Box = [w - 5, s - 5, e + 5, n + 5] // paving runs up to a wall from a little way off
    this.standing.set(key, { buildings, box })
    return box
  }
  drop(key: string) { this.standing.delete(key); this.parks.drop(key) }
  /** Whether a picture this fine shows what stands on it. */
  shows(size: number, px: number) { return px / size > SHADE }
  /** Paints a bridge's roadway. `to` turns world metres into the picture. */
  deck(ctx: Ctx, e: Edge, to: [number, number, number, number, number, number], k: number, w: number, h: number) {
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = COLOUR.sidewalk; ctx.fillRect(0, 0, w, h)
    ctx.setTransform(...to); ctx.lineJoin = 'round'; ctx.lineCap = 'butt'
    for (const c of [e.src.kind === 'path' ? COLOUR.path : COLOUR.asphalt, (this.textures ??= textures(ctx, this.bare)).asphalt]) this.stroke(ctx, e.src.pts, this.wide(e), c)
    if (e.src.kind === 'street') this.lanes(ctx, e, k > 6, k)
    if (e.src.kind === 'path') this.path(ctx, e, Math.max(k, 6.1))
  }
  /** Paints a square of ground with its south-west corner at x0, y0. */
  paint(ctx: Ctx, x0: number, y0: number, size: number, px: number) {
    const k = px / size, x1 = x0 + size, y1 = y0 + size, fine = k > 6
    const wear = (this.textures ??= textures(ctx, this.bare))
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.fillStyle = this.bare ? COLOUR.bare : COLOUR.yard; ctx.fillRect(0, 0, px, px)
    ctx.setTransform(k, 0, 0, -k, -x0 * k, y1 * k)
    ctx.lineJoin = 'round'
    const hits = (b: [number, number, number, number], pad = 4) => b[0] < x1 + pad && b[2] > x0 - pad && b[1] < y1 + pad && b[3] > y0 - pad
    // Patterns are fixed to the ground, not to the tile, so neighbouring tiles agree.
    ctx.fillStyle = wear.ground; ctx.fillRect(x0, y0, size, size)
    // Between the buildings downtown nobody mapped the ground: paving is a better guess there than a yard with grass. ASSUMED.
    const { core } = this.city.info
    if (core && hits(core, 0)) for (const c of [COLOUR.paved, wear.asphalt]) { ctx.fillStyle = c; ctx.fillRect(Math.max(x0, core[0]), Math.max(y0, core[1]), Math.min(x1, core[2]) - Math.max(x0, core[0]), Math.min(y1, core[3]) - Math.max(y0, core[1])) }
    // The sea. A mapped shore is one shape, drawn sharp by the rule of `Ground.isSea`. Where only the height tells, it goes by squares: water runs a little under the beach, so there is no gap.
    const cell = size / 32, low = this.city.ground, sea = low.shore, edge: [number, number][] = []
    ctx.fillStyle = COLOUR.water
    if (sea && 'rings' in sea) { ctx.beginPath(); for (const ring of sea.rings) { ring.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath() } ctx.fill('evenodd') }
    else if (sea) for (let j = 0; j < 32; j++) for (let i = 0; i < 32; i++) {
      const x = x0 + (i + 0.5) * cell, y = y0 + (j + 0.5) * cell, z = low.height(x, y)
      if (low.isSea(x, y, z)) ctx.fillRect(x0 + i * cell, y0 + j * cell, cell * 1.02, cell * 1.02)
      if (core && size <= 64 && z > 0.35 && z < 3 && [[3, 0], [-3, 0], [0, 3], [0, -3]].some(([u, v]) => low.isSea(x + u, y + v))) edge.push([x, y])
    }
    this.parks.paint(ctx, x0, y0, size, k)
    // The brink of a mapped shore: a plain edge of 40 cm, on the land only, which also colours the drop to the water (land.ts).
    if (sea && 'rings' in sea && k > 1) {
      const shore = () => { for (const ring of sea.rings) { ring.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath() } }
      ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, size, size); shore(); ctx.clip('evenodd'); ctx.beginPath(); shore(); ctx.strokeStyle = COLOUR.brink; ctx.lineWidth = 0.8; ctx.stroke(); ctx.restore()
    }
    // Downtown the shore is a seawall, not a lawn that runs into the bay. ASSUMED: what it looks like.
    ctx.fillStyle = COLOUR.seawall; for (const [x, y] of edge) ctx.fillRect(x - cell * 0.51, y - cell * 0.51, cell * 1.02, cell * 1.02)
    ctx.lineCap = 'round'
    // A bridge is painted on its own deck; the ground below keeps what lies there. Where bridges stand at their height, so do freeways, and their parts on the ground are painted too.
    const { decks } = this.city.ground, edges = [...this.city.graph.near(x0 - 12, y0 - 12, x1 + 12, y1 + 12)].filter((e) => !decks.has(e.id) && (e.src.kind !== 'freeway' || (decks.size > 0 && !e.src.bridge))).sort((a, b) => a.id - b.id)
    const streets = edges.filter((e) => e.src.kind !== 'path'), paths = edges.filter((e) => e.src.kind === 'path')
    // Under and beyond the raised slab (render/pavement.ts), in the colour it has from afar.
    const beside = (e: Edge) => 2 * (e.section.left + Math.min(e.section.sidewalkL, e.section.sidewalkR)), link = (e: Edge) => e.inner && e.src.cls !== 'service'
    for (const e of streets) if (e.section.sidewalkL > 0 && link(e)) for (const c of [COLOUR.asphalt, wear.asphalt]) this.stroke(ctx, e.src.pts, beside(e), c)
    for (const e of streets) if (e.section.sidewalkL > 0 && !link(e)) this.stroke(ctx, e.src.pts, beside(e), COLOUR.sidewalk)
    for (const e of streets) if (e.section.sidewalkL > 0 && this.shows(size, px) && e.src.cls !== 'service') for (const side of [1, -1] as const) this.back(ctx, e, side)
    for (const e of streets) if (e.section.sidewalkL > 0 && e.src.cls !== 'service' && !e.inner) this.stroke(ctx, e.src.pts, 2 * e.section.left + 0.3, COLOUR.kerb)
    for (const t of this.inStreet) if (hits(t.box)) for (const c of [COLOUR.asphalt, wear.asphalt]) this.stroke(ctx, t.pts, 2 * TRACK + 0.04, c)
    for (const e of paths) this.stroke(ctx, e.src.pts, 2 * e.section.left + 0.5, COLOUR.pathside)
    const here = k > SHADE ? [...this.standing.values()].filter((t) => hits(t.box)) : []
    for (const t of here) this.shade(ctx, t.buildings, hits)
    for (const e of paths) this.stroke(ctx, e.src.pts, this.wide(e), COLOUR.path)
    for (const e of streets) if (e.src.cls === 'service') this.stroke(ctx, e.src.pts, 2 * e.section.left, COLOUR[laid(e) ?? 'alley'])
    for (const e of streets) if (e.src.cls !== 'service') this.stroke(ctx, e.src.pts, 2 * e.section.left, COLOUR[laid(e) ?? 'asphalt'])
    const stony = edges.some(laid), over = { stone: fine && edges.some((e) => laid(e) === 'stone') ? blocks(ctx, 'setts') : wear.asphalt, slabs: fine && edges.some((e) => laid(e) === 'slabs') ? blocks(ctx, 'slabs') : wear.asphalt }
    for (const e of edges) { const of = laid(e); this.stroke(ctx, e.src.pts, this.wide(e), of ? over[of] : wear.asphalt) }
    if (fine) for (const e of streets) if (!laid(e)) this.worn(ctx, e)
    ctx.lineCap = 'butt'
    // Rounded corners give a little ground to the road. The hair of stroke closes the seams between squares.
    if (size <= 128) { ctx.lineWidth = 0.04; for (const ring of pavementOf(this.city).cuts(x0, y0, x1, y1, size > 32 ? 0.5 : 0.25)) {
      // A corner has the stones of the street it belongs to, where all the streets round it are stone.
      const round = stony ? [...this.city.graph.around(ring[0], 4)] : [], of = round.every(laid) ? round.map(laid)[0] : undefined
      ctx.fillStyle = ctx.strokeStyle = COLOUR[of ?? 'asphalt']; this.fill(ctx, ring); ctx.stroke(); ctx.fillStyle = of ? over[of] : wear.asphalt; this.fill(ctx, ring)
    } }
    for (const t of this.tracks) if (hits(t.box)) {
      this.stroke(ctx, t.pts, 2.3, COLOUR.railbed)
      if (k > 2) for (const side of [-0.72, 0.72]) this.stroke(ctx, shift(t.pts, side), Math.max(0.09, 1 / k), COLOUR.rail)
    }
    if (k > 1.2) for (const e of streets) this.lanes(ctx, e, fine, k)
    if (k > 1.2) for (const e of paths) this.path(ctx, e, k)
  }
  /** Darker ground where walls meet it, so buildings stand on the street and do not float. */
  private shade(ctx: Ctx, buildings: { ring: Vec[]; box: Box }[], hits: (b: Box) => boolean) {
    ctx.lineJoin = 'round'
    for (const b of buildings) if (hits(b.box)) for (const w of [3.4, 2, 0.9]) { ctx.strokeStyle = 'rgba(38,34,40,.09)'; ctx.lineWidth = w; ctx.beginPath(); for (const p of b.ring) ctx.lineTo(p[0], p[1]); ctx.closePath(); ctx.stroke() }
  }
  /** The sidewalk of one side, out to the walls behind it. */
  private back(ctx: Ctx, e: Edge, side: 1 | -1) {
    const walk = pavementOf(this.city), far: Vec[] = []
    for (let i = 0; i <= Math.ceil(e.line.length); i++) far.push(e.line.place(Math.min(i, e.line.length), side * (e.section.left + walk.back(e, side, i))).p)
    ctx.fillStyle = COLOUR.sidewalk; this.fill(ctx, [...e.src.pts, ...far.reverse()])
  }
  /** Patches, cracks, covers and oil: INVENTED, faint, and never the colour of a marking. */
  private worn(ctx: Ctx, e: Edge) {
    const s0 = e.trimA + 2, s1 = e.line.length - e.trimB - 2, chance = rng(hash(`worn${e.src.way}:${e.id}`)), half = e.section.left
    if (e.inner || s1 - s0 < 8) return
    for (let s = s0 + chance() * 12; s < s1 - 5; s += 9 + chance() * 22) {
      const at = (chance() * 1.7 - 0.85) * half, what = chance()
      if (what < 0.36) { const long = 1.5 + chance() * 5, w = 0.4 + chance() * 0.7; this.band(ctx, e, Math.max(-half, at - w), Math.min(half, at + w), s, Math.min(s1, s + long), chance() < 0.6 ? 'rgba(25,26,32,.17)' : 'rgba(200,200,205,.07)') }
      else if (what < 0.56) { const p = e.line.place(s, at * 0.6).p; ctx.fillStyle = '#47474a'; ctx.beginPath(); ctx.arc(p[0], p[1], 0.36, 0, 7); ctx.fill(); ctx.strokeStyle = '#77777a'; ctx.lineWidth = 0.05; ctx.stroke(); ctx.lineWidth = 0.025; ctx.beginPath(); for (const o of [-0.18, 0, 0.18]) { ctx.moveTo(p[0] - 0.24, p[1] + o); ctx.lineTo(p[0] + 0.24, p[1] + o) } ctx.stroke() }
      else { ctx.strokeStyle = 'rgba(28,28,32,.34)'; ctx.lineWidth = 0.045; ctx.beginPath(); let off = at; for (let d = s; d < Math.min(s1, s + 3 + chance() * 9); d += 0.7) { off = Math.max(-half, Math.min(half, off + (chance() - 0.5) * 0.35)); const p = e.line.place(d, off).p; ctx.lineTo(p[0], p[1]) } ctx.stroke() }
    }
    for (const strip of e.section.strips) if (strip.kind === 'park') for (let s = s0 + chance() * 6; s < s1; s += 5.5 + chance() * 5) { const p = e.line.place(s, (strip.from + strip.to) / 2).p, r = 0.3 + chance() * 0.45; for (const q of [1, 0.6]) { ctx.fillStyle = 'rgba(22,20,22,.13)'; ctx.beginPath(); ctx.arc(p[0], p[1], r * q, 0, 7); ctx.fill() } }
  }
  private lanes(ctx: Ctx, e: Edge, fine: boolean, k: number) {
    const { section: sec, trimA, trimB, line } = e, a = trimA + 0.3, b = line.length - trimB - 0.3
    if (e.inner || b - a < 3) return
    for (const s of sec.strips) {
      if (s.kind === 'park') this.band(ctx, e, s.from, s.to, a, b, COLOUR.parking)
      if (s.kind === 'bus') this.band(ctx, e, s.from, s.to, a, b, COLOUR.bus)
      // Green is painted only where a photo shows it, and none shows it on a street in Baku: lines and bicycles there.
      if (s.kind === 'bike' && !this.city.settings.cycleMarks) {
        const touch = (x: typeof s, y: typeof s) => Math.abs(x.to - y.from) < 0.05 || Math.abs(x.from - y.to) < 0.05, guarded = sec.strips.some((x) => x.guard && (touch(x, s) || sec.strips.some((y) => y !== s && y.kind === 'bike' && touch(y, s) && touch(x, y)))), colour = guarded || s.to - s.from > 1.7 ? COLOUR.separated : COLOUR.bike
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
    // No lines on a small street of stone: photos of Böyük Qala Street, 2019 and 2020, show none.
    if (b1 - a1 < 2 || (laid(e) && !['trunk', 'primary', 'secondary', 'tertiary'].includes(e.src.cls))) return
    for (let i = 0; i < sec.strips.length; i++) {
      const s = sec.strips[i], n = sec.strips[i + 1]
      if (s.kind === 'buffer') {
        for (const at of [s.from, s.to]) this.band(ctx, e, at - thin / 2, at + thin / 2, a1, b1, COLOUR.white)
        if (fine) for (let d = a1 + 1; d < b1 - 1; d += 3) this.quad(ctx, e, [[d, s.from], [d + 0.7, s.to], [d + 0.95, s.to], [d + 0.25, s.from]], COLOUR.white)
      }
      if (!n) continue
      const at = s.from, pair = `${s.kind}/${n.kind}`
      if (pair === 'drive/drive' && s.dir !== n.dir) { if (e.src.cls !== 'residential' || sec.strips.filter((x) => x.kind === 'drive').length > 2) for (const o of [-0.13, 0.13]) this.band(ctx, e, at + o - thin / 2, at + o + thin / 2, a1, b1, this.middle) }
      else if (pair === 'drive/drive') this.dash(ctx, e, at, thin, 3, 6, COLOUR.white, a1, b1)
      else if ((pair === 'drive/bus' || pair === 'bus/drive') && s.dir !== n.dir) for (const o of [-0.13, 0.13]) this.band(ctx, e, at + o - thin / 2, at + o + thin / 2, a1, b1, this.middle)
      else if (pair === 'drive/bus' || pair === 'bus/drive') this.band(ctx, e, at - thin / 2, at + thin / 2, a1, b1, COLOUR.white)
      else if (pair === 'drive/turn' || pair === 'turn/drive') this.band(ctx, e, at - thin / 2, at + thin / 2, a1, b1, this.middle)
      // Two bikeways side by side: in Baku broken white, as on Əziz Əliyev Street in a photo of 2025.
      else if (pair === 'bike/bike') this.dash(ctx, e, at, thin, 1, 2, this.middle, a1, b1)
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
  /** How wide the asphalt of a street or path is painted. */
  private wide(e: Edge) { return 2 * (marked(this.city, e) ? Math.min(TRACK_EDGE, e.section.left) : e.section.left) }
  /** What is painted on a path: the line between the two ways, and on a marked bikeway its edges, bicycles, arrows and what photos show there. */
  private path(ctx: Ctx, e: Edge, k: number) {
    const fine = k > 6, a = e.trimA, b = e.line.length - e.trimB, thin = Math.max(0.1, 0.8 / k), own = marked(this.city, e), seen = this.seen.get(e.id) ?? []
    for (const m of seen) {
      if (m.what === 'green') { this.band(ctx, e, -TRACK_LINE, TRACK_LINE, m.s0, m.s1, COLOUR.track); if (fine && e.src.crosses) for (const at of [-TRACK_LINE, TRACK_LINE]) this.dash(ctx, e, at, 0.35, 0.45, 0.45, COLOUR.white, m.s0, m.s1); continue }
      this.band(ctx, e, m.side * TRACK_LINE, m.side * (BUFFER + 0.05), m.s0, m.s1, COLOUR.asphalt); this.band(ctx, e, m.side * (BUFFER - thin), m.side * BUFFER, m.s0, m.s1, COLOUR.white)
      if (fine) for (let d = m.s0 + 0.3; d < m.s1 - 0.6; d += 0.8) this.quad(ctx, e, [[d, m.side * TRACK_LINE], [d + 0.22, m.side * BUFFER], [d + 0.44, m.side * BUFFER], [d + 0.22, m.side * TRACK_LINE]], COLOUR.white)
    }
    if (e.inner) { if (fine) for (const m of seen) if (m.what === 'green') this.dash(ctx, e, 0, 0.1, 1, 2.5, COLOUR.white, m.s0, m.s1); return }
    if (own && !e.src.shared && !e.src.crosses) for (const at of [-TRACK_LINE, TRACK_LINE]) this.band(ctx, e, at - thin / 2, at + thin / 2, a, b, COLOUR.white)
    if (!fine) return
    if (!e.src.oneway && e.line.length > (seen.length ? 0 : 30)) this.dash(ctx, e, 0, 0.1, 1, 2.5, this.middle)
    if (own) for (const dir of e.src.oneway ? [1] as Dir[] : [1, -1] as Dir[]) for (let d = 7; d < b - a - 5; d += 40) this.rider(ctx, e, dir, dir === 1 ? a + d : b - d, e.src.oneway ? 0 : (-dir * TRACK_LINE) / 2, false, true)
  }
  private fill(ctx: Ctx, ring: Vec[]) { ctx.beginPath(); for (const p of ring) ctx.lineTo(p[0], p[1]); ctx.closePath(); ctx.fill() }
  private stroke(ctx: Ctx, pts: Vec[], width: number, colour: string | CanvasPattern) { ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.beginPath(); for (const p of pts) ctx.lineTo(p[0], p[1]); ctx.stroke() }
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
  private rider(ctx: Ctx, e: Edge, dir: Dir, s: number, side: number, chevrons: boolean, arrow = false) {
    this.frame(ctx, e, dir, s, side, () => {
      if (arrow) ctx.scale(0.72, 0.85)
      ctx.strokeStyle = COLOUR.white; ctx.lineWidth = 0.09; ctx.beginPath()
      for (const x of [-0.42, 0.42]) { ctx.moveTo(x + 0.27, 0.5); ctx.ellipse(x, 0.5, 0.27, 0.45, 0, 0, 7) }
      ctx.moveTo(-0.42, 0.5); ctx.lineTo(-0.12, 1.25); ctx.lineTo(0.32, 1.25); ctx.lineTo(0, 0.5); ctx.lineTo(-0.12, 1.25); ctx.moveTo(0.42, 0.5); ctx.lineTo(0.28, 1.6); ctx.stroke()
      if (chevrons) { ctx.lineWidth = 0.14; for (const y of [2, 2.6]) { ctx.beginPath(); ctx.moveTo(-0.45, y); ctx.lineTo(0, y + 0.5); ctx.lineTo(0.45, y); ctx.stroke() } }
      if (arrow) { ctx.fillStyle = COLOUR.white; ctx.beginPath(); for (const [x, y] of [[-0.09, 2.3], [-0.09, 3.6], [-0.4, 3.6], [0, 4.5], [0.4, 3.6], [0.09, 3.6], [0.09, 2.3]]) ctx.lineTo(x, y); ctx.fill() }
    })
  }
}
function shift(pts: Vec[], side: number): Vec[] {
  return pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] - ((b[1] - a[1]) / L) * side, p[1] + ((b[0] - a[0]) / L) * side] })
}
/** Stone the map says a street is laid with: sett and cobbles, or paving stones. */
const laid = (e: Edge) => (e.src.stone ? 'stone' : e.src.slabs ? 'slabs' : undefined)
/** Three repeating pictures of clear and dark specks, laid over flat colour. */
function textures(ctx: Ctx, bare: boolean): Record<'ground' | 'asphalt', CanvasPattern> {
  const chance = rng(9), make = (metres: number, draw: (g: Ctx, n: number) => void) => {
    const c = document.createElement('canvas'), n = 512; c.width = c.height = n
    draw(c.getContext('2d')!, n)
    const p = ctx.createPattern(c, 'repeat')!; p.setTransform(new DOMMatrix().scale(metres / n)); return p
  }
  /** A mark drawn again on the other side wherever it crosses the edge, so the picture repeats without a seam. */
  const wrap = (n: number, x: number, y: number, r: number, f: (x: number, y: number) => void) => { for (const i of [-n, 0, n]) for (const j of [-n, 0, n]) if (x + i > -r && x + i < n + r && y + j > -r && y + j < n + r) f(x + i, y + j) }
  const blots = (g: Ctx, n: number, count: number, r: number, colours: string[]) => { for (let k = 0; k < count; k++) { const s = r * (0.5 + chance()), c = colours[Math.floor(chance() * colours.length)]; wrap(n, chance() * n, chance() * n, s, (x, y) => { const f = g.createRadialGradient(x, y, 0, x, y, s); f.addColorStop(0, c); f.addColorStop(1, c.replace(/[\d.]+\)$/, '0)')); g.fillStyle = f; g.fillRect(x - s, y - s, s * 2, s * 2) }) } }
  const specks = (g: Ctx, n: number, count: number, size: number, colours: string[]) => { for (let k = 0; k < count; k++) { g.fillStyle = colours[Math.floor(chance() * colours.length)]; g.fillRect(chance() * n, chance() * n, size * (0.5 + chance()), size * (0.5 + chance())) } }
  return {
    // Bare ground says neither grass nor paving: dust in soft spots and a fine grain, without joints or stalks.
    ground: bare ? make(12, (g, n) => { blots(g, n, 60, 70, ['rgba(112,104,90,.09)', 'rgba(222,216,202,.11)', 'rgba(126,122,112,.09)']); specks(g, n, 9000, 1.7, ['rgba(255,250,235,.08)', 'rgba(60,50,36,.1)', 'rgba(150,128,94,.12)']) }) : make(12, (g, n) => {
      blots(g, n, 60, 60, ['rgba(48,72,28,.16)', 'rgba(214,206,120,.13)', 'rgba(110,140,60,.16)'])
      for (let k = 0; k < 5200; k++) { const x = chance() * n, y = chance() * n; g.strokeStyle = ['rgba(44,70,26,.3)', 'rgba(196,208,120,.24)', 'rgba(84,118,46,.3)'][k % 3]; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (chance() - 0.5) * 5, y - 3 - chance() * 5); g.stroke() }
      specks(g, n, 60, 2.4, ['rgba(255,250,225,.75)', 'rgba(250,214,90,.7)'])
    }),
    asphalt: make(9, (g, n) => { blots(g, n, 46, 80, ['rgba(20,20,26,.1)', 'rgba(225,222,215,.055)']); specks(g, n, 15000, 1.6, ['rgba(255,255,255,.075)', 'rgba(0,0,0,.13)', 'rgba(210,200,180,.08)']) }),
  }
}
