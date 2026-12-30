// One building, worked out: which kind it is, how its walls are divided into windows, shops and doors, and the steps before its door. src/render draws it (facade-plan.ts) and solid.ts stops a rider at its steps.
// Outlines, heights and what `Facts` say are records. All else is INVENTED.
import { projection, type Vec } from '../geo/coords.ts'
import { area, clamp } from '../geo/polyline.ts'
import { rng } from '../geo/random.ts'
import { inCore } from './area.ts'
import type { City } from './city.ts'
import { band, facing, outline, roofOf, shopFloor, type Stand, standsOf, strollsOf, wallKey } from './fronts.ts'
import { type About, choose, type Fill, NEW_YORK, type Panes_, type Round, SHEETS, type Style } from './house-style.ts'
import type { PackTile } from './pack.ts'

/** One piece of wall with openings on a grid. Metres. */
export interface Pane {
  /** From the start of the grid to this piece's left end, and the height of the grid's first floor line. */ from?: number; datum: number
  pitch: number; tall: number; wide: number; high: number; sill: number; rise?: number
  fill?: Fill; panes?: Panes_; round?: Round; frame?: number; /** Share of openings that are there, 0 to 1. */ share?: number; /** It stands on the ground, so it is dirty at its foot. */ low?: boolean
  /** How little the weather shows on it, 0 to 1. */ clean?: number; /** Cut into deep courses with joints between them. */ rustic?: boolean
}
/** Where something stands: a place, the way along it and the way out of it, level. */
export interface Frame { p: Vec; u: Vec; n: Vec }
type Building = PackTile['buildings'][number]
export interface Side extends Frame {
  a: Vec; c: Vec; L: number; /** The class of street it looks onto. */ street: string | null; named: boolean; shop: boolean; main: boolean
  /** Heights of the ground at its foot, low and high, and of the first floor line over it. */ foot: number; ground: number; floor: number; /** Its shops, one level after the other. */ stands: Stand[]
}
/** A row of openings that are really there, for whoever adds sills to them. */
export interface Row { side: Side; s0: number; from: number; n: number; z0: number; floors: number; pane: Pane; /** Its cell is so much taller than the wall, so that the last line of dots does not begin a new one. */ over?: number; /** Wall over the lower shops of a front that steps down a slope. */ up?: true }
/** One shop: `ground`, `foot` and `floor` are its own, which on a slope are not those of the whole wall. */
export interface Unit { side: Side; s0: number; s1: number; closed: boolean; colour: string; ground: number; foot: number; floor: number }
/** Steps up to a door: how many and how high in all, how deep each and the landing, half their width, and how far they come out of the wall. */
export interface Steps { n: number; up: number; deep: number; land: number; half: number; out: number }
export interface Door { side: Side; s: number; wide: number; high: number; z: number; ground: number; glass: boolean; steps?: Steps }
/** Colours are as written; `shift` moves the walls' a little in hue, strength and light. */
export interface House { b: Building; style: Style; seed: number; low: number; top: number; base: number; sides: Side[]; rows: Row[]; units: Unit[]; doors: Door[]; paint: { tint: string; shift?: [number, number, number]; trim: string }; main: Side | null; floors: number; tall: number; bays: { side: Side; s: number; wide: number; deep: number; z0: number; z1: number }[] }

const of = (list: string[], chance: () => number) => list[Math.floor(chance() * list.length)]
const FASCIA = ['#23282c', '#5e2420', '#24413a', '#2b3d57', '#c9bfa6', '#7b6a52', '#3a332c', '#8a8d8c', '#b04a2a', '#d8d2c2']
/** East of this line in New York is Brooklyn and Queens: points down the middle of the East River, longitude by latitude, turned into metres once for each city. */
const RIVER: [number, number][] = [[-74.02, 40.695], [-74.0, 40.7025], [-73.99, 40.7062], [-73.977, 40.7085], [-73.9705, 40.7135], [-73.9655, 40.725], [-73.963, 40.737]]
const across = (city: City, p: Vec) => {
  if (city.info.id !== 'new-york') return false
  const lat = city.info.origin.lat + p[1] / 111_320, lon = city.info.origin.lon + p[0] / (111_320 * Math.cos((city.info.origin.lat * Math.PI) / 180)); let i = 1; while (i < RIVER.length - 1 && RIVER[i][1] < lat) i++
  const [a, b] = [RIVER[i - 1], RIVER[i]]; return lon > a[0] + ((b[0] - a[0]) * (lat - a[1])) / (b[1] - a[1])
}
/** Belts of Saskatoon by when most homes were built: the city's neighbourhood profiles of 2025, "Age of dwelling", from the census of 2021. Holliston 40% before 1960 and 46% to 1980, Eastview 85% from 1961 to 1980; Lakeview 61% from 1981 to 1990; Briarwood, Stonebridge and Rosewood 90% or more after 1990.
 * The lines between them are Clarence Avenue, Circle Drive, Boychuk Drive and 8th Street: College Park, north of it, has streets that the city dates to 1966 to 1977. INFERRED for each house. */
const CLARENCE = -106.6465, CIRCLE = [-106.6046, 52.0893], BOYCHUK = -106.5735, EIGHTH = 52.1148
export const beltOf = (city: Pick<City, 'info'>, p: Vec): About['belt'] => {
  if (city.info.id !== 'saskatoon') return undefined
  const [lon, lat] = projection(city.info.origin).toLonLat(...p)
  return lat < CIRCLE[1] && lon < CIRCLE[0] ? 'new' : lon < CLARENCE ? undefined : lat > 52.119 && lon < CIRCLE[0] ? undefined : lon < CIRCLE[0] || lat > EIGHTH ? 'sixties' : lon < BOYCHUK ? 'eighties' : 'new'
}
/** Streets with shops in them: which fronts have one is INVENTED where no name is on record. */
const BUSY: Record<string, number> = { primary: 0.62, secondary: 0.62, tertiary: 0.5 }

/** `named`: walls with a shop on record. `afar`: the height of the roof over the sea, for the skyline: then no wall is asked which street it looks onto. */
export function houseOf(city: City, b: Building, named: Set<string>, afar?: number): House {
  const { id } = b, chance = rng(id * 2654435761), ring = outline(b.ring), { low, top } = afar === undefined ? roofOf(city.ground, ring, b.h) : { low: afar - b.h, top: afar }, base = b.lift ? low + b.lift : low - 1, said = b.facts ?? {}, stone = city.settings.walls === 'stone', highest = Math.max(b.h, ...(b.tiers ?? []).map((t) => t.h))
  // A count of floors that cannot be true of this height, as where a lot has two houses, says nothing.
  const storey = b.h / (said.floors ?? 1), facts = said.floors && (storey < 2.3 || storey > 6.5) ? { ...said, floors: undefined } : said
  const high = shopFloor(city.info.id, b), sides = ring.map((a, i): Side => {
    const c = ring[(i + 1) % ring.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1e-6, u: Vec = [(c[0] - a[0]) / L, (c[1] - a[1]) / L], n: Vec = [u[1], -u[0]], street = afar === undefined && L > 0.9 && b.h > 2.6 && !b.lift ? facing(city.graph, [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2], Math.atan2(n[1], n[0]), stone ? strollsOf(city.streets.walks) : undefined) : null
    const g = standsOf(city.ground, a, c, top, high), za = city.ground.height(a[0], a[1]), zc = city.ground.height(c[0], c[1])
    return { a, c, L, p: a, u, n, street, named: named.has(wallKey(id, i)), shop: false, main: false, foot: Math.min(za, zc), ground: Math.max(za, zc), floor: Math.max(...g.map((q) => q.floor)), stands: g }
  })
  const seen = sides.filter((s) => s.street), main = seen.reduce<Side | null>((m, s) => (s.L > (m?.L ?? 1.7) ? s : m), null); if (main) main.main = true
  const size = Math.abs(area(ring)), large = size > 700 || b.h > 17, shop = seen.some((s) => s.named) || (!stone && !!main && b.h > 3.2 && facts.use !== 'house' && (facts.use === 'mixed' || facts.use === 'shop' || chance() < (BUSY[main.street!] ?? 0.04) * (large ? 1.25 : 1)))
  // Houses on one stretch of street were often put up together, so half of them take their kind from the place and not from themselves.
  const run = rng(Math.imul(Math.floor(ring[0][0] / 38), 73856093) ^ Math.imul(Math.floor(ring[0][1] / 38), 19349663)), roll = chance() < 0.45 ? run() : chance()
  const about: About = { facts, high: highest, floors: facts.floors ?? Math.max(1, Math.round(highest / 3.15)), size, front: main?.L ?? Math.sqrt(size), street: main?.street ?? null, shop, core: inCore(city.info, ring[0]), across: across(city, ring[0]), belt: beltOf(city, ring[0]) }
  const sheet = SHEETS[city.info.id] ?? NEW_YORK, style = choose(sheet, about, roll)
  const tint: House['paint'] = facts.colour ? { tint: facts.colour, trim: '' } : b.look?.startsWith('#') ? { tint: b.look, trim: '' } : { tint: of(style.tints, chance), shift: [(chance() - 0.5) * 0.014, (chance() - 0.5) * 0.05, (chance() - 0.5) * 0.05], trim: '' }, paint = { ...tint, trim: of(style.trims, chance) }
  if (!stone) for (const s of seen) s.shop = shop && (s.named || s === main || (s.L > 5 && chance() < 0.55)); else for (const s of seen) s.shop = s.named
  // Floors: as many as are on record, or as fit.
  const plan: House = { b, style, seed: (id % 977) + 1, low, top, base, sides, rows: [], units: [], doors: [], paint, main, floors: 0, tall: style.tall, bays: [] }
  const pane = (row: Partial<Pane> & { datum: number; tall: number; pitch: number }): Pane => ({ wide: style.win[0], high: Math.min(style.win[1], row.tall - style.win[2] - 0.3), sill: Math.min(style.win[2], row.tall * 0.4), rise: style.rise, fill: style.curtain ? 'curtain' : 'sash', panes: style.panes[id % style.panes.length], round: style.round, frame: style.frames[(id >> 2) % style.frames.length], ...row })
  /** Windows over a stretch of wall: whole ones, evenly spread. */
  const windows = (side: Side, s0: number, s1: number, z0: number, z1: number, floors: number, more: Partial<Pane> = {}) => {
    const L = s1 - s0, n = Math.max(1, Math.round(L / (more.pitch ?? style.pitch))), pitch = L / n, w = pane({ ...more, pitch, tall: (z1 - z0) / floors, datum: z0 })
    w.wide = Math.min(w.wide, pitch - (style.curtain ? 0.05 : 0.42)); if (w.wide < 0.4 || w.high < 0.35) w.share = 0
    plan.rows.push({ side, s0, from: 0, n, z0, floors, pane: w })
  }
  const roof = style.gable || style.hip
  for (const s of sides) {
    const { L } = s
    if (s.street && L >= 1.3) {
      const grand = s.main && L > 3
      if (s.shop) { shopfront(plan, s, chance, top, windows); if (top - s.floor > 1.6) { plan.floors = Math.max(1, facts.floors ? facts.floors - 1 : Math.round((top - s.floor) / style.tall)); windows(s, 0, L, s.floor, top, plan.floors) } continue }
      const step = style.base === 'stoop' ? 1.15 : style.base === 'garage' ? 0 : 0.18, room = top - s.ground, first = Math.min(room, style.base === 'stoop' ? style.tall + step + 0.1 : style.base === 'garage' ? 2.75 : style.base === 'lobby' ? Math.max(3.4, style.tall) : style.tall + step), rest = room - first, upper = rest < 1.7 ? 0 : facts.floors ? Math.max(1, facts.floors - 1) : Math.max(1, Math.round(rest / style.tall)), line = s.ground + (upper ? first : room)
      s.floor = line; if (upper) { windows(s, 0, L, line, top, upper); plan.floors = Math.max(plan.floors, upper) }
      ground(plan, s, grand, step, line, windows, chance)
    } else if (L >= 2.2 && top - base > 2.8) {
      // Walls that no street looks at: in some kinds the same as the front, in others plain, with a window here and there.
      const datum = s.ground + 0.3, floors = Math.max(1, Math.round((top - datum) / style.tall)), own = !style.flank
      windows(s, 0, L, datum, top, floors, own ? { share: roof ? 0.45 : 1 } : style.behind ? { share: style.behind, round: 'none', rise: 0, wide: style.win[0] * 0.92, high: style.win[1] * 0.92 } : { pitch: 3.5, wide: Math.min(1, style.win[0]), high: Math.min(1.55, style.win[1]), sill: 0.95, rise: 0, share: 0.29, round: 'none', panes: 'one', fill: 'sash' })
    } else plan.rows.push({ side: s, s0: 0, from: 0, n: 1, z0: s.ground, floors: 1, pane: { datum: s.ground, pitch: Math.max(1, L), tall: Math.max(1, top - s.ground), wide: 0, high: 0, sill: 0, share: 0, fill: 'sash' } })
  }
  // Bay windows, where the outline is plain: many outlines have the real ones.
  if (style.bay && main && ring.length < 9 && main.L > 4.6 && main.L < 26 && top - main.floor > 2.6 && chance() < style.bay) for (let k = 0, n = Math.max(1, Math.floor(main.L / 7.5)); k < n; k++) {
    const s = (main.L * (k + 0.5)) / n + (n === 1 && main.L < 9 ? (id % 2 ? -1 : 1) * clamp(main.L / 2 - 2, 0, 1) : 0); plan.bays.push({ side: main, s, wide: 3, deep: 0.8, z0: main.floor + 0.05, z1: top - 0.5 })
  }
  if (main && !b.lift) for (const d of plan.doors) d.steps = stepsTo(d)
  return plan
}
type Windows = (s: Side, s0: number, s1: number, z0: number, z1: number, floors: number, more?: Partial<Pane>) => void
/** The ground floor of a front without a shop. */
function ground(plan: House, s: Side, grand: boolean, step: number, line: number, windows: Windows, chance: () => number) {
  const { style, seed } = plan, { L } = s, z = s.ground, wide = style.base === 'lobby' ? Math.min(2.1, L * 0.4) : style.base === 'gates' ? 1.0 : 1.05, frame = wide + 0.5, put = (d: Partial<Pane>, s0: number, s1: number, z0: number) => plan.rows.push({ side: s, s0, from: 0, n: 1, z0, floors: 1, over: 0.02, pane: { datum: z0, pitch: s1 - s0, tall: line - z0 + 0.02, wide: s1 - s0 - 0.5, high: 2.2, sill: 0, round: 'none', ...d } })
  const under = (s0: number, s1: number) => { if (step > 1 && s1 - s0 > 0.9) windows(s, s0, s1, z, z + step, 1, { high: 0.62, sill: 0.3, round: 'none', rise: 0, wide: 0.9, panes: 'single', low: true }) }, row = (s0: number, s1: number) => { if (s1 - s0 < 0.05) return; under(s0, s1); windows(s, s0, s1, z + (step > 1 ? step : 0), line, 1, step > 1 ? { low: false } : { low: true, sill: Math.min(style.win[2] + step, 1.05) }) }
  if (!grand || line - z < 2.3) { row(0, L); return }
  const door = (at: number) => { const high = Math.min(2.75, line - z - step - 0.3); put({ fill: 'door', wide, high, sill: step, low: true }, at, at + frame, z); plan.doors.push({ side: s, s: at + frame / 2, wide, high, z: z + step, ground: z, glass: style.base === 'lobby' }) }
  if (style.base === 'garage' && L > 3.4 && L < 16 && line - z > 2.4) {
    // One garage and one door to a house, or two garages where it is wide: BUG-25.
    const left = seed % 2 === 0, gates = L > 11 ? 2 : 1, g = Math.min(2.75, L - frame - 0.9), pieces: [number, () => void][] = []; let at = 0
    const gate: [number, () => void] = [g + 0.5, () => put({ fill: 'garage', wide: g, high: 2.15, sill: 0, low: true, frame: 0 }, at, at + g + 0.5, z)], way: [number, () => void] = [frame, () => door(at)], used = gates * gate[0] + frame, gap = (L - used) / (gates + 1)
    pieces.push(left ? way : gate, ...(left ? [gate] : gates > 1 ? [gate] : [way]), ...(gates > 1 ? [left ? gate : way] : []))
    at = gap / 2; if (at > 0) blank(plan, s, 0, at, z, line)
    pieces.forEach(([w, draw], i) => { draw(); at += w; const next = i < pieces.length - 1 ? at + gap : L; if (next - at > 1.7) row(at, next); else if (next - at > 0.02) blank(plan, s, at, next, z, line); at = next })
    return
  }
  if (style.base === 'gates') {
    const n = Math.max(1, Math.round(L / 4.6)), w = (L - frame) / n; if (w < 2.2) { row(0, L); return }
    for (let i = 0; i < n; i++) if (chance() < 0.6) put({ fill: chance() < 0.7 ? 'shutter' : 'garage', high: Math.min(3, line - z - 0.5), low: true }, i * w, (i + 1) * w, z); else row(i * w, (i + 1) * w)
    door(L - frame); return
  }
  // The door is at one end of a narrow house and in the middle of a wide one, in step with the windows over it.
  const n = Math.max(1, Math.round(L / style.pitch)), pitch = L / n, k = L < 9.5 ? (seed % 3 ? 0 : n - 1) : Math.floor(n / 2), mid = (k + 0.5) * pitch, s0 = clamp(mid - frame / 2, 0, L - frame)
  if (s0 > 0.05) (s0 > 1.3 ? row(0, s0) : blank(plan, s, 0, s0, z, line)); door(s0); const s1 = s0 + frame; if (L - s1 > 0.05) (L - s1 > 1.3 ? row(s1, L) : blank(plan, s, s1, L, z, line))
}
const blank = (plan: House, s: Side, s0: number, s1: number, z0: number, z1: number) => plan.rows.push({ side: s, s0, from: 0, n: 1, z0, floors: 1, over: 0.02, pane: { datum: z0, pitch: s1 - s0, tall: z1 - z0 + 0.02, wide: 0, high: 0, sill: 0, share: 0, low: true } })
/** Shops: glass between piers, a door beside it, and a band over it for a name (names.ts). The house's own door is at one end. On a slope they step down with the street, each at its own level (`standsOf`). */
function shopfront(plan: House, s: Side, chance: () => number, top: number, windows: Windows) {
  const { L } = s, home = s.main && top - s.floor > 2 && L > 5.5, doorway = 1.35; let at = 0
  for (const { s1, ground: z, foot, floor } of s.stands) {
    const from = at, room = floor - z, high = Math.max(1.4, room - band(room) - 0.1)
    const put = (d: Partial<Pane>, w: number) => { plan.rows.push({ side: s, s0: at, from: 0, n: 1, z0: z, floors: 1, over: 0.02, pane: { datum: z, pitch: w, tall: room + 0.02, wide: w - 0.3, high, sill: 0, round: 'none', low: true, frame: 1, ...d } }); at += w }
    if (home && !from) { plan.doors.push({ side: s, s: doorway / 2, wide: 0.95, high: Math.min(2.35, high), z: z + 0.08, ground: z, glass: false }); put({ fill: 'door', wide: 0.95, high: Math.min(2.35, high), sill: 0.08 }, doorway) }
    const n = Math.max(1, Math.round((s1 - at) / 6)), w = (s1 - at) / n
    for (let i = 0; i < n; i++) {
      const closed = !s.named && chance() < 0.13, frame = [1, 1, 4, 2, 7, 3][Math.floor(chance() * 6)]; plan.units.push({ side: s, s0: at, s1: at + w, closed, colour: FASCIA[Math.floor(chance() * FASCIA.length)], ground: z, foot, floor })
      if (closed || w < 2.4) { put({ fill: closed ? 'shutter' : 'shop', sill: closed ? 0 : 0.4, high: closed ? high : high - 0.4, frame }, w); continue }
      const way = 1.35, glass = w - way, first = chance() < 0.5, door = () => put({ fill: 'shop', wide: 1.0, sill: 0.06, high: high - 0.06, frame }, way), wide = () => put({ fill: 'shop', sill: 0.42, high: high - 0.42, frame, wide: glass - 0.24 }, glass)
      if (first) { door(); wide() } else { wide(); door() }
    }
    // Over a lower shop the wall goes on up to the line of the floor above, with windows where there is room for them.
    const gap = s.floor - floor; if (gap < 0.02) continue
    if (gap > 2.4) windows(s, from, s1, floor, s.floor, Math.max(1, Math.round(gap / plan.style.tall))); else blank(plan, s, from, s1, floor, s.floor)
    plan.rows[plan.rows.length - 1].up = true
  }
}
/** The steps before a door. As short as steps can be, so that people still pass on the sidewalk. */
function stepsTo(d: Door): Steps | undefined {
  const up = d.z - d.ground, n = Math.max(1, Math.round(up / 0.19)); if (up < 0.1) return undefined
  const deep = n < 3 ? 0.34 : 0.27, land = n < 3 ? 0.35 : 0.8; return { n, up, deep, land, half: d.wide / 2 + (n < 3 ? 0.2 : 0.3), out: land + (n - 1) * deep }
}
