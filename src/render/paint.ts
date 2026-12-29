// Says what lies on the ground, from the lane graph: asphalt, sidewalks, bikeways, markings, tracks, parks.
// Written down in metres with a pen (pen.ts), so nothing here can disagree with the lanes that traffic and scoring use. A colour is the name of a surface; ground.ts gives it its look.
import type { Vec } from '../geo/coords.ts'
import { hash, rng } from '../geo/random.ts'
import type { City } from '../world/city.ts'
import type { Dir, Edge } from '../world/graph.ts'
import type { PackTile } from '../world/pack.ts'
import { pavementOf, TRACK } from '../world/pavement.ts'
import { stripAt } from '../world/strips.ts'
import { BUFFER, type Mark, marked, marksOf, TRACK_EDGE, TRACK_LINE } from './bikeways.ts'
import { Parkland } from './parkland.ts'
import { lawnOf } from './pavement.ts'
import { dirt, litter, MARKS, type Pen, SURFACES } from './pen.ts'

type Ctx = CanvasRenderingContext2D
type Box = [number, number, number, number]
const boxOf = (pts: Vec[]): Box => [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))]
/** Dots to the metre from which the feet of buildings and the pits of trees are painted. */
const SHADE = 1.2
const ink = Object.fromEntries(Object.entries(SURFACES).map(([k, v]) => [k, v.ink])) as { [K in keyof typeof SURFACES]: string }
/** Every surface and mark by its colour. `parking` and `bus` are how a lane has been worn, not paint. */
export const COLOUR = { ...ink, ...MARKS, parking: dirt(0.1), bus: dirt(0.14), stone: ink.setts }
type Ink = string
export class Painter {
  private city: City
  /** What stands on the open tiles. */
  private standing = new Map<string, { buildings: { ring: Vec[]; box: Box }[]; box: Box }>()
  private parks: Parkland
  private tracks: { pts: Vec[]; box: Box }[]
  /** Pieces of track that run in a street, where the paving keeps clear of them. */
  private inStreet: { pts: Vec[]; box: Box }[]
  /** The colour of the line between the two directions. */
  private middle: Ink
  /** Ground the map says nothing about is plain, not grass. */
  private bare: boolean
  /** Green, buffers and blocks that photos show, by bikeway. */
  private seen: Map<number, Mark[]>
  constructor(city: City) {
    this.city = city; this.middle = COLOUR[city.settings.centreLine ?? 'yellow']; this.bare = !!city.settings.bare; this.seen = marksOf(city); this.leaves = { 'new-york': 0.62, saskatoon: 0.2, baku: 0.12 }[city.settings.id as string] ?? 0.3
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
  /** Leaves in the gutters: how many is a GUESS at each city's December. */
  private leaves: number
  /** How worn a street is, by the way it is on the map: INVENTED, the same every time. */
  private age(e: Edge): Ink { const a = hash(`age${e.src.way}`) % 100; return a < 30 ? COLOUR.asphaltOld : a < 38 ? COLOUR.asphaltNew : COLOUR.asphalt }
  /** Paints a bridge's roadway. `to` turns world metres into the picture. */
  deck(pen: Pen, e: Edge, to: [number, number, number, number, number, number], k: number, w: number, h: number) {
    const ctx = pen as unknown as Ctx
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = COLOUR.sidewalk; ctx.fillRect(0, 0, w, h)
    ctx.setTransform(...to); ctx.lineJoin = 'round'; ctx.lineCap = 'butt'
    this.stroke(ctx, e.src.pts, this.wide(e), e.src.kind === 'path' ? COLOUR.path : this.age(e))
    if (e.src.kind === 'street') this.lanes(ctx, e, k > 6, k)
    if (e.src.kind === 'path') this.path(ctx, e, Math.max(k, 6.1))
  }
  /** Paints a square of ground with its south-west corner at x0, y0. */
  paint(ctx: Ctx, x0: number, y0: number, size: number, px: number) { for (const _ of this.steps(ctx, x0, y0, size, px)); }
  /** The same, stopping often, so that the work can be spread over frames. */
  *steps(ctx: Ctx, x0: number, y0: number, size: number, px: number): Generator<void, void> {
    const k = px / size, x1 = x0 + size, y1 = y0 + size, fine = k > 6
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.fillStyle = this.bare ? COLOUR.bare : COLOUR.yard; ctx.fillRect(0, 0, px, px)
    ctx.setTransform(k, 0, 0, -k, -x0 * k, y1 * k)
    ctx.lineJoin = 'round'
    const hits = (b: [number, number, number, number], pad = 4) => b[0] < x1 + pad && b[2] > x0 - pad && b[1] < y1 + pad && b[3] > y0 - pad
    // Between the buildings downtown nobody mapped the ground: paving is a better guess there than a yard with grass. ASSUMED.
    const { core } = this.city.info
    if (core && hits(core, 0)) { ctx.fillStyle = COLOUR.paved; ctx.fillRect(Math.max(x0, core[0]), Math.max(y0, core[1]), Math.min(x1, core[2]) - Math.max(x0, core[0]), Math.min(y1, core[3]) - Math.max(y0, core[1])) }
    // The sea. A mapped shore is one shape, drawn sharp by the rule of `Ground.isSea`. Where only the height tells, it goes by squares: water runs a little under the beach, so there is no gap.
    const cell = size / 32, low = this.city.ground, sea = low.shore, edge: [number, number][] = []
    ctx.fillStyle = COLOUR.water
    if (sea && 'rings' in sea) { ctx.beginPath(); for (const ring of sea.rings) { ring.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath() } ctx.fill('evenodd') }
    else if (sea) for (let j = 0; j < 32; j++) for (let i = 0; i < 32; i++) {
      const x = x0 + (i + 0.5) * cell, y = y0 + (j + 0.5) * cell, z = low.height(x, y)
      if (low.isSea(x, y, z)) ctx.fillRect(x0 + i * cell, y0 + j * cell, cell * 1.02, cell * 1.02)
      if (core && size <= 64 && z > 0.35 && z < 3 && [[3, 0], [-3, 0], [0, 3], [0, -3]].some(([u, v]) => low.isSea(x + u, y + v))) edge.push([x, y])
    }
    yield; this.parks.paint(ctx, x0, y0, size, k); yield
    // The brink of a mapped shore: a plain edge of 40 cm, on the land only, which also colours the drop to the water (land.ts). A river has a strip of bare earth: how wide is INVENTED.
    if (sea && 'rings' in sea && k > 1) {
      const shore = () => { for (const ring of sea.rings) { ring.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath() } }
      ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, size, size); shore(); ctx.clip('evenodd'); ctx.beginPath(); shore(); ctx.strokeStyle = sea.flow ? COLOUR.bed : COLOUR.brink; ctx.lineWidth = sea.flow ? 3.2 : 0.8; ctx.stroke(); ctx.restore()
    }
    // Downtown the shore is a seawall, not a lawn that runs into the bay. ASSUMED: what it looks like.
    ctx.fillStyle = COLOUR.seawall; for (const [x, y] of edge) ctx.fillRect(x - cell * 0.51, y - cell * 0.51, cell * 1.02, cell * 1.02)
    ctx.lineCap = 'round'
    // A bridge is painted on its own deck; the ground below keeps what lies there. Where bridges stand at their height, so do freeways, and their parts on the ground are painted too.
    const { decks } = this.city.ground, edges = [...this.city.graph.near(x0 - 12, y0 - 12, x1 + 12, y1 + 12)].filter((e) => !decks.has(e.id) && (e.src.kind !== 'freeway' || (decks.size > 0 && !e.src.bridge))).sort((a, b) => a.id - b.id)
    const streets = edges.filter((e) => e.src.kind !== 'path'), paths = edges.filter((e) => e.src.kind === 'path')
    // Under and beyond the raised slab (render/pavement.ts), in the colour it has from afar.
    const beside = (e: Edge) => 2 * (e.section.left + Math.min(e.section.sidewalkL, e.section.sidewalkR)), link = (e: Edge) => e.inner && e.src.cls !== 'service', lawns = streets.flatMap((e) => ([1, -1] as const).flatMap((side) => { const l = lawnOf(this.city, e, side); return l ? [{ e, side, l }] : [] })), green = new Set(lawns.map((l) => l.e))
    for (const e of streets) if (e.section.sidewalkL > 0 && link(e)) this.stroke(ctx, e.src.pts, beside(e), this.age(e))
    // No sidewalk is claimed beside a back lane: what lies there goes on up to it (BUG-26).
    for (const e of streets) if (e.section.sidewalkL > 0 && !link(e) && e.src.cls !== 'service') this.stroke(ctx, e.src.pts, beside(e), green.has(e) ? COLOUR.grass : COLOUR.sidewalk)
    yield
    for (const e of streets) if (e.section.sidewalkL > 0 && this.shows(size, px) && e.src.cls !== 'service') { for (const side of [1, -1] as const) this.back(ctx, e, side, green.has(e) ? COLOUR.grass : COLOUR.sidewalk); yield }
    if (k > 0.9) for (const { e, side, l } of lawns) this.band(ctx, e, side * (e.section.left + l[0]), side * (e.section.left + l[1]), 0, e.line.length, COLOUR.sidewalk)
    for (const e of streets) if (e.section.sidewalkL > 0 && e.src.cls !== 'service' && !e.inner) this.stroke(ctx, e.src.pts, 2 * e.section.left + 0.3, COLOUR.kerb)
    for (const t of this.inStreet) if (hits(t.box)) this.stroke(ctx, t.pts, 2 * TRACK + 0.04, COLOUR.asphalt)
    if (this.city.settings.flushStrips) for (const e of streets) this.strips(ctx, e, k > 6)
    for (const e of paths) this.stroke(ctx, e.src.pts, 2 * e.section.left + 0.5, COLOUR.pathside)
    const here = k > SHADE ? [...this.standing.values()].filter((t) => hits(t.box)) : []
    for (const t of here) { this.shade(ctx, t.buildings, hits); yield }
    for (const e of paths) this.stroke(ctx, e.src.pts, this.wide(e), COLOUR.path)
    for (const e of streets) if (e.src.cls === 'service') this.stroke(ctx, e.src.pts, 2 * e.section.left, COLOUR[laid(e) ?? 'alley'])
    for (const e of streets) if (e.src.cls !== 'service') this.stroke(ctx, e.src.pts, 2 * e.section.left, laid(e) ? COLOUR[laid(e)!] : this.age(e))
    const stony = edges.some(laid)
    if (fine) for (const e of streets) if (!laid(e)) { this.worn(ctx, e); yield }
    ctx.lineCap = 'butt'
    // Rounded corners give a little ground to the road. The hair of stroke closes the seams between squares.
    if (size <= 128) { ctx.lineWidth = 0.04; yield; for (const ring of pavementOf(this.city).cuts(x0, y0, x1, y1, size > 32 ? 0.5 : 0.25)) {
      // A corner has the stones of the street it belongs to, where all the streets round it are stone.
      const round = [...this.city.graph.around(ring[0], 4)].filter((e) => e.src.kind === 'street' && e.src.cls !== 'service'), of = stony && round.every(laid) ? round.map(laid)[0] : undefined, next = round.filter((e) => !laid(e)).sort((a, b) => b.id - a.id)[0]
      ctx.fillStyle = ctx.strokeStyle = of ? COLOUR[of] : next ? this.age(next) : COLOUR.asphalt; this.fill(ctx, ring); ctx.stroke()
    } yield }
    for (const t of this.tracks) if (hits(t.box)) {
      this.stroke(ctx, t.pts, 2.3, COLOUR.railbed)
      if (k > 2) for (const side of [-0.72, 0.72]) this.stroke(ctx, shift(t.pts, side), Math.max(0.09, 1 / k), COLOUR.rail)
    }
    if (k > 1.8) for (const e of streets) if (e.src.cls !== 'service') this.gutters(ctx, e)
    if (k > 1.2) for (const e of streets) { this.lanes(ctx, e, fine, k); yield }
    if (k > 1.2) for (const e of paths) { this.path(ctx, e, k); yield }
  }
  /** Darker ground where walls meet it, so buildings stand on the street and do not float. */
  private shade(ctx: Ctx, buildings: { ring: Vec[]; box: Box }[], hits: (b: Box) => boolean) {
    ctx.lineJoin = 'round'
    for (const b of buildings) if (hits(b.box)) for (const w of [3.4, 2, 0.9]) { ctx.strokeStyle = dirt(0.13); ctx.lineWidth = w; ctx.beginPath(); for (const p of b.ring) ctx.lineTo(p[0], p[1]); ctx.closePath(); ctx.stroke() }
  }
  /** The sidewalk of one side, out to the walls behind it. */
  private back(ctx: Ctx, e: Edge, side: 1 | -1, colour: Ink) {
    const walk = pavementOf(this.city), far: Vec[] = []
    for (let i = 0; i <= Math.ceil(e.line.length); i++) far.push(e.line.place(Math.min(i, e.line.length), side * (e.section.left + walk.back(e, side, i))).p)
    ctx.fillStyle = colour; this.fill(ctx, [...e.src.pts, ...far.reverse()])
  }
  /** What has been dug up and closed again, tar in the cracks, covers, drains and oil: INVENTED, and never like a marking. */
  private worn(ctx: Ctx, e: Edge) {
    const s0 = e.trimA + 2, s1 = e.line.length - e.trimB - 2, chance = rng(hash(`worn${e.src.way}:${e.id}`)), half = e.section.left, own = this.age(e)
    if (e.inner || s1 - s0 < 8 || e.src.cls === 'service') return
    const tar = (from: number, to: number, a: number, b: number) => this.band(ctx, e, Math.min(from, to), Math.max(from, to), a, b, COLOUR.tar), t = 0.03
    const sealed = (a: number, b: number, s: number, end: number) => { tar(a - t, a + t, s, end); tar(b - t, b + t, s, end); tar(a, b, s - t, s + t); tar(a, b, end - t, end + t) }
    /** Newer asphalt where the street is old. A new street was dug up long ago, if ever. */
    const fresh = own === COLOUR.asphaltNew ? COLOUR.asphalt : COLOUR.asphaltNew
    // A pipe or a cable: one trench down most of the block, with short ones from it to the houses.
    if (own !== COLOUR.asphaltNew && s1 - s0 > 25 && chance() < 0.55) {
      const at = (chance() < 0.5 ? -1 : 1) * half * (0.12 + chance() * 0.5), w = 0.3 + chance() * 0.28, from = s0 + chance() * (s1 - s0) * 0.35, to = s1 - chance() * (s1 - s0) * 0.35, fill = chance() < 0.7 ? fresh : own === COLOUR.asphaltOld ? COLOUR.asphalt : COLOUR.asphaltOld, tarred = chance() < 0.6
      this.band(ctx, e, at - w, at + w, from, to, fill); if (tarred) sealed(at - w, at + w, from, to)
      for (let s = from + 2 + chance() * 8; s < to - 2; s += 9 + chance() * 16) { const side = chance() < 0.5 ? -1 : 1, a = at + side * w, b = side * (half - 0.05), wide = 0.25 + chance() * 0.2; this.band(ctx, e, Math.min(a, b), Math.max(a, b), s - wide, s + wide, fill); if (tarred) { tar(a, b, s - wide - t, s - wide + t); tar(a, b, s + wide - t, s + wide + t) } }
    }
    for (let s = s0 + chance() * 10; s < s1 - 5; s += 6 + chance() * 15) {
      const at = (chance() * 1.7 - 0.85) * half, what = chance()
      if (what < 0.36) {
        // A hole dug and closed again: along the street, or across one side of it.
        const long = what < 0.14 ? 0.9 + chance() * 1.4 : 2 + chance() * 9, w = what < 0.14 ? 1.2 + chance() * 1.6 : 0.45 + chance() * 0.9, a = Math.max(-half + 0.1, at - w), b = Math.min(half - 0.1, at + w), end = Math.min(s1, s + long)
        this.band(ctx, e, a, b, s, end, fresh); if (chance() < 0.5) sealed(a, b, s, end)
      } else { // A crack somebody closed with tar. It wanders, and sometimes runs right across.
        const across = chance() < 0.3; ctx.strokeStyle = COLOUR.tar; ctx.lineWidth = 0.035 + chance() * 0.03; ctx.lineCap = 'round'; ctx.beginPath()
        if (across) { let d = s; for (let o = -half + 0.2; o < half - 0.1; o += 0.45) { d += (chance() - 0.5) * 0.28; const p = e.line.place(d, o).p; ctx.lineTo(p[0], p[1]) } }
        else { let off = at; for (let d = s; d < Math.min(s1, s + 4 + chance() * 14); d += 0.6) { off = Math.max(-half + 0.1, Math.min(half - 0.1, off + (chance() - 0.5) * 0.26)); const p = e.line.place(d, off).p; ctx.lineTo(p[0], p[1]) } }
        ctx.stroke(); ctx.lineCap = 'butt'
      }
    }
    // Covers, most of them set anew since the street was laid: a round collar, or a square one with tar round it.
    for (let s = s0 + 3 + chance() * 25; s < s1 - 2; s += 24 + chance() * 32) {
      const at = (chance() - 0.5) * 1.1 * half, p = e.line.place(s, at).p, disc = (r: number, c: Ink) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 7); ctx.fill() }, collar = chance(), w = 0.62 + chance() * 0.25
      if (collar < 0.45) { this.band(ctx, e, at - w, at + w, s - w, s + w, fresh); sealed(at - w, at + w, s - w, s + w) } else if (collar < 0.8) disc(w, fresh)
      disc(0.36, COLOUR.iron); ctx.strokeStyle = COLOUR.tar; ctx.lineWidth = 0.035; ctx.beginPath(); ctx.arc(p[0], p[1], 0.37, 0, 7); ctx.stroke()
    }
    // Drains at the kerb, a little before the corner.
    if (e.section.sidewalkL > 0) for (const side of [1, -1]) for (const s of [s0 + 1.5, s1 - 2.5]) if (chance() < 0.55) this.band(ctx, e, side * (half - 0.52), side * (half - 0.04), s, s + 0.95, COLOUR.drain)
    // Oil under parked cars: a dark pool under where the engine stands, car after car in nearly the same place, and drops round it.
    for (const strip of e.section.strips) if (strip.kind === 'park') for (let s = s0 + 1.5; s < s1; s += 5.9) {
      if (chance() < 0.3) continue
      const mid = (strip.from + strip.to) / 2, spot = (d: number, o: number, r: number, much: number) => { const p = e.line.place(s + d, mid + o).p; ctx.fillStyle = dirt(much); ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 7); ctx.fill() }, much = 0.16 + chance() * 0.2, wide = 0.7 + chance() * 0.6
      for (let i = 0; i < 4; i++) { const d = (chance() - 0.5) * 0.7, o = (chance() - 0.5) * 0.5, r = (0.16 + chance() * 0.22) * wide; spot(d, o, r * 1.6, much * 0.5); spot(d, o, r, much) }
      for (let i = 0; i < 4; i++) spot((chance() - 0.5) * 2.2, (chance() - 0.5) * 1.1, 0.05 + chance() * 0.05, 0.5)
    }
  }
  /** What the years leave: the two tracks that tyres blacken in each lane, oil between them, most where cars wait, and dirt and leaves along the kerbs. */
  private gutters(ctx: Ctx, e: Edge) {
    const a = e.inner ? 0 : Math.max(0, e.trimA - 1), b = e.inner ? e.line.length : e.line.length - Math.max(0, e.trimB - 1); if (b - a < 1) return
    // Inside a junction the ways of all turns lie over one another, so each leaves less.
    const much = e.inner ? 0.45 : 1, g = this.city.graph, L = e.line.length
    for (const s of e.section.strips) if (s.kind === 'drive' || s.kind === 'bus') {
      const m = (s.from + s.to) / 2, apart = Math.min(0.78, (s.to - s.from) / 2 - 0.3), band = (o: number, w: number, d: number, from = 0, to = L) => this.band(ctx, e, m + o - w, m + o + w, from, to, dirt(d * much))
      band(0, 0.3, 0.06); for (const o of [-apart, apart]) for (const [w, d] of [[0.38, 0.17], [0.27, 0.22], [0.15, 0.17]]) band(o, w, d)
      if (e.inner) continue
      for (const dir of s.dir ? [s.dir] : []) { const way = dir as Dir, ap = g.approachOf(e.id, way), trim = way === 1 ? e.trimB : e.trimA; if (!ap || ap.control === 'none' || trim <= 0) continue; const end = way === 1 ? L - trim - 4 : trim + 4; for (const [far, w, d] of [[17, 0.42, 0.1], [11, 0.36, 0.14], [6, 0.26, 0.18]]) { const to = end - way * Math.min(far, L * 0.4); band(0, w, d, Math.min(end, to), Math.max(end, to)) } }
    }
    if (e.inner || e.section.sidewalkL <= 0) return
    for (const side of [1, -1]) { const h = side * e.section.left; for (const [w, d] of [[0.7, 0.12], [0.35, 0.16], [0.16, 0.24]]) this.band(ctx, e, h - side * w, h, a, b, dirt(d)); for (const w of [0.75, 0.4, 0.2]) this.band(ctx, e, h - side * w, h, a, b, litter(this.leaves / 2.6)) }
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
      // No record says which streets have a centre line. A lane or a small street is drawn without one (BUG-27).
      if (pair === 'drive/drive' && s.dir !== n.dir) { if (e.src.cls !== 'service' && e.src.cls !== 'residential' || (e.src.cls !== 'service' && sec.strips.filter((x) => x.kind === 'drive').length > 2)) for (const o of [-0.13, 0.13]) this.band(ctx, e, at + o - thin / 2, at + o + thin / 2, a1, b1, this.middle) }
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
  /** Between a street and the bikeway beside it: asphalt with slanting stripes, as in the one photo there is (world/strips.ts). */
  private strips(ctx: Ctx, e: Edge, fine: boolean) {
    for (const side of [1, -1] as const) {
      const half = e.section.left, at = (s: number) => stripAt(this.city, e, side, s), end = e.line.length - e.trimB
      for (let s = e.trimA; s < end; s += 2) { const t = Math.min(end, s + 2), a = at(s), b = at(t); if (a && b) this.quad(ctx, e, [[s - 0.05, side * (half - 0.2)], [t + 0.05, side * (half - 0.2)], [t + 0.05, side * (half + b + 0.3)], [s - 0.05, side * (half + a + 0.3)]], COLOUR.asphalt) }
      if (fine) for (let s = e.trimA + 1.5; s < end - 3; s += 1.6) { const wide = Math.min(at(s), at(s + 2)); if (wide > 0.7) this.quad(ctx, e, [[s, side * (half + 0.2)], [s + 0.3, side * (half + 0.2)], [s + 0.3 + wide * 0.6, side * (half + wide - 0.2)], [s + wide * 0.6, side * (half + wide - 0.2)]], COLOUR.white) }
    }
  }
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
