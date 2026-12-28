// One building, worked out: which kind it is, how its walls are divided, and what is put up of it.
// `shape` is what can be seen from across the city: walls, roofs, cornices, bays. `trimmings` is what only shows from the street: sills, brackets, steps, fire escapes. Both read the same plan, so they fit.
// Outlines, heights and what `Facts` say are records. All else is INVENTED.
import * as THREE from 'three/webgpu'
import type { Vec } from '../geo/coords.ts'
import { area, clamp, inside } from '../geo/polyline.ts'
import { rng } from '../geo/random.ts'
import { inCore } from '../world/area.ts'
import type { City } from '../world/city.ts'
import { facing, groundFloor, outline, roofOf, strollsOf, wallKey } from '../world/fronts.ts'
import type { PackTile } from '../world/pack.ts'
import { type Frame, type Pane, type Solids, type Stuff, type Walls } from './facade.ts'
import { type About, choose, NEW_YORK, SHEETS, type Style } from './facade-style.ts'

type Building = PackTile['buildings'][number]
interface Side extends Frame {
  a: Vec; c: Vec; L: number; /** The class of street it looks onto. */ street: string | null; named: boolean; shop: boolean; main: boolean
  /** Heights of the ground at its foot, low and high, and of the first floor line over it. */ foot: number; ground: number; floor: number
}
/** A row of openings that are really there, for whoever adds sills to them. */
interface Row { side: Side; s0: number; from: number; n: number; z0: number; floors: number; pane: Pane; /** Its cell is so much taller than the wall, so that the last line of dots does not begin a new one. */ over?: number }
interface Unit { side: Side; s0: number; s1: number; closed: boolean; colour: THREE.Color }
interface Door { side: Side; s: number; wide: number; high: number; z: number; ground: number; glass: boolean }
export interface Plan { b: Building; style: Style; seed: number; low: number; top: number; base: number; sides: Side[]; rows: Row[]; units: Unit[]; doors: Door[]; tint: THREE.Color; trim: THREE.Color; dark: THREE.Color; main: Side | null; floors: number; tall: number; bays: { side: Side; s: number; wide: number; deep: number; z0: number; z1: number }[] }
export interface Out { walls: Walls; solid: Solids }

const WHITE = new THREE.Color('#ffffff'), IRON = new THREE.Color('#1c1d1e'), of = (list: string[], chance: () => number) => new THREE.Color(list[Math.floor(chance() * list.length)])
const FASCIA = ['#23282c', '#5e2420', '#24413a', '#2b3d57', '#c9bfa6', '#7b6a52', '#3a332c', '#8a8d8c', '#b04a2a', '#d8d2c2'].map((c) => new THREE.Color(c)), CLOTH = ['#23423a', '#6b2321', '#26374f', '#2a2a2c', '#7a3a24', '#5a5f3a', '#b8ac90'].map((c) => new THREE.Color(c))
/** East of this line in New York is Brooklyn and Queens: points down the middle of the East River, longitude by latitude, turned into metres once for each city. */
const RIVER: [number, number][] = [[-74.02, 40.695], [-74.0, 40.7025], [-73.99, 40.7062], [-73.977, 40.7085], [-73.9705, 40.7135], [-73.9655, 40.725], [-73.963, 40.737]]
const across = (city: City, p: Vec) => {
  if (city.info.id !== 'new-york') return false
  const lat = city.info.origin.lat + p[1] / 111_320, lon = city.info.origin.lon + p[0] / (111_320 * Math.cos((city.info.origin.lat * Math.PI) / 180)); let i = 1; while (i < RIVER.length - 1 && RIVER[i][1] < lat) i++
  const [a, b] = [RIVER[i - 1], RIVER[i]]; return lon > a[0] + ((b[0] - a[0]) * (lat - a[1])) / (b[1] - a[1])
}
/** Streets with shops in them: which fronts have one is INVENTED where no name is on record. */
const BUSY: Record<string, number> = { primary: 0.62, secondary: 0.62, tertiary: 0.5 }

/** `named`: walls with a shop on record. `afar`: the height of the roof over the sea, for the skyline: then no wall is asked which street it looks onto. */
export function planOf(city: City, b: Building, named: Set<string>, afar?: number): Plan {
  const { id } = b, chance = rng(id * 2654435761), ring = outline(b.ring), { low, top } = afar === undefined ? roofOf(city.ground, ring, b.h) : { low: afar - b.h, top: afar }, base = b.lift ? low + b.lift : low - 1, said = b.facts ?? {}, stone = city.settings.walls === 'stone', highest = Math.max(b.h, ...(b.tiers ?? []).map((t) => t.h))
  // A count of floors that cannot be true of this height, as where a lot has two houses, says nothing.
  const storey = b.h / (said.floors ?? 1), facts = said.floors && (storey < 2.3 || storey > 6.5) ? { ...said, floors: undefined } : said
  const sides = ring.map((a, i): Side => {
    const c = ring[(i + 1) % ring.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1e-6, u: Vec = [(c[0] - a[0]) / L, (c[1] - a[1]) / L], n: Vec = [u[1], -u[0]], street = afar === undefined && L > 0.9 && b.h > 2.6 && !b.lift ? facing(city.graph, [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2], Math.atan2(n[1], n[0]), stone ? strollsOf(city.streets.walks) : undefined) : null
    const g = groundFloor(city.ground, a, c, top), za = city.ground.height(a[0], a[1]), zc = city.ground.height(c[0], c[1])
    return { a, c, L, p: a, u, n, street, named: named.has(wallKey(id, i)), shop: false, main: false, foot: g.foot, ground: Math.max(za, zc), floor: g.floor }
  })
  const seen = sides.filter((s) => s.street), main = seen.reduce<Side | null>((m, s) => (s.L > (m?.L ?? 1.7) ? s : m), null); if (main) main.main = true
  const size = Math.abs(area(ring)), large = size > 700 || b.h > 17, shop = seen.some((s) => s.named) || (!stone && !!main && b.h > 3.2 && facts.use !== 'house' && (facts.use === 'mixed' || facts.use === 'shop' || chance() < (BUSY[main.street!] ?? 0.04) * (large ? 1.25 : 1)))
  // Houses on one stretch of street were often put up together, so half of them take their kind from the place and not from themselves.
  const run = rng(Math.imul(Math.floor(ring[0][0] / 38), 73856093) ^ Math.imul(Math.floor(ring[0][1] / 38), 19349663)), roll = chance() < 0.45 ? run() : chance()
  const about: About = { facts, high: highest, floors: facts.floors ?? Math.max(1, Math.round(highest / 3.15)), size, front: main?.L ?? Math.sqrt(size), street: main?.street ?? null, shop, core: inCore(city.info, ring[0]), across: across(city, ring[0]) }
  const sheet = SHEETS[city.info.id] ?? NEW_YORK, style = choose(sheet, about, roll)
  const tint = facts.colour ? new THREE.Color(facts.colour) : b.look?.startsWith('#') ? new THREE.Color(b.look) : of(style.tints, chance).offsetHSL((chance() - 0.5) * 0.014, (chance() - 0.5) * 0.05, (chance() - 0.5) * 0.05), trim = of(style.trims, chance), dark = tint.clone().multiplyScalar(0.8)
  if (!stone) for (const s of seen) s.shop = shop && (s.named || s === main || (s.L > 5 && chance() < 0.55)); else for (const s of seen) s.shop = s.named
  // Floors: as many as are on record, or as fit.
  const plan: Plan = { b, style, seed: (id % 977) + 1, low, top, base, sides, rows: [], units: [], doors: [], tint, trim, dark, main, floors: 0, tall: style.tall, bays: [] }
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
      if (s.shop) { shopfront(plan, s, chance, top); if (top - s.floor > 1.6) { plan.floors = Math.max(1, facts.floors ? facts.floors - 1 : Math.round((top - s.floor) / style.tall)); windows(s, 0, L, s.floor, top, plan.floors) } continue }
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
  return plan
}
/** The ground floor of a front without a shop. */
function ground(plan: Plan, s: Side, grand: boolean, step: number, line: number, windows: (s: Side, s0: number, s1: number, z0: number, z1: number, floors: number, more?: Partial<Pane>) => void, chance: () => number) {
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
const blank = (plan: Plan, s: Side, s0: number, s1: number, z0: number, z1: number) => plan.rows.push({ side: s, s0, from: 0, n: 1, z0, floors: 1, over: 0.02, pane: { datum: z0, pitch: s1 - s0, tall: z1 - z0 + 0.02, wide: 0, high: 0, sill: 0, share: 0, low: true } })
/** Shops: glass between piers, a door beside it, and a band over it for a name (names.ts). The house's own door is at one end. */
function shopfront(plan: Plan, s: Side, chance: () => number, top: number) {
  const { L } = s, z = s.ground, line = s.floor, room = line - z, sign = Math.min(1.05, room * 0.3), high = Math.max(1.4, room - sign - 0.1); let at = 0
  const put = (d: Partial<Pane>, w: number) => { plan.rows.push({ side: s, s0: at, from: 0, n: 1, z0: z, floors: 1, over: 0.02, pane: { datum: z, pitch: w, tall: room + 0.02, wide: w - 0.3, high, sill: 0, round: 'none', low: true, frame: 1, ...d } }); at += w }
  const home = s.main && top - line > 2 && L > 5.5, doorway = 1.35
  if (home) { plan.doors.push({ side: s, s: doorway / 2, wide: 0.95, high: Math.min(2.35, high), z: z + 0.08, ground: z, glass: false }); put({ fill: 'door', wide: 0.95, high: Math.min(2.35, high), sill: 0.08 }, doorway) }
  const n = Math.max(1, Math.round((L - at) / 6)), w = (L - at) / n
  for (let i = 0; i < n; i++) {
    const closed = !s.named && chance() < 0.13, frame = [1, 1, 4, 2, 7, 3][Math.floor(chance() * 6)]; plan.units.push({ side: s, s0: at, s1: at + w, closed, colour: FASCIA[Math.floor(chance() * FASCIA.length)] })
    if (closed || w < 2.4) { put({ fill: closed ? 'shutter' : 'shop', sill: closed ? 0 : 0.4, high: closed ? high : high - 0.4, frame }, w); continue }
    const way = 1.35, glass = w - way, first = chance() < 0.5, door = () => put({ fill: 'shop', wide: 1.0, sill: 0.06, high: high - 0.06, frame }, way), wide = () => put({ fill: 'shop', sill: 0.42, high: high - 0.42, frame, wide: glass - 0.24 }, glass)
    if (first) { door(); wide() } else { wide(); door() }
  }
}

const SOOT = new THREE.Color(), at2 = (s: Side, d: number, o: number): Vec => [s.p[0] + s.u[0] * d + s.n[0] * o, s.p[1] + s.u[1] * d + s.n[1] * o]
/** Everything that shows from afar. */
export function shape(city: City, plan: Plan, { walls, solid }: Out) {
  const { b, style, sides, top, base, tint, trim, seed } = plan, ring = sides.map((s) => s.a), chance = rng(b.id * 2654435761 + 3), holes = (b.holes ?? []).map((h) => (area(h) > 0 ? h.slice().reverse() : h)), pitched = roofed(plan, chance), roofTint = b.facts?.roof ? new THREE.Color(b.facts.roof) : of(style.roofs ?? ['#5b5853'], chance), size = Math.abs(area(ring))
  const flank = style.flank && { stuff: style.flank[0], tint: of(style.flank[1], chance) }, foot = style.foot && { stuff: style.foot[0], tint: of(style.foot[1], chance) }, doors = of(style.doors, chance), shutter = of(['#8d9094', '#6c6f70', '#a9a7a1', '#4c5a52', '#5b6a78'], chance), shopWall = of(['#2f3133', '#4a4038', '#6b665c', '#3a4640', '#8a8478'], chance)
  const door = new THREE.Color(), gate = trim.clone().lerp(WHITE, 0.2)
  for (const { side: s, s0, n, z0, floors, pane, over = 0 } of plan.rows) {
    if (style.clean) pane.clean = style.clean; if (style.rustic && s.street && !s.shop && floors === 1 && z0 <= s.ground + 0.01) pane.rustic = true
    const back = !s.street, low = z0 <= s.ground + 0.01, last = floors > 1 || z0 > s.ground + 1.5 || back, w = n * pane.pitch, begin = back ? base : low ? s.foot - 0.6 : z0, end = back || pane.share === 0 && !low ? top : z0 + floors * pane.tall - over
    const skin: { stuff: Stuff; tint: THREE.Color } = s.shop && low ? { stuff: 'plaster', tint: shopWall } : back && flank ? flank : low && foot && s.street ? foot : { stuff: style.wall, tint }
    walls.quad(at2(s, s0, 0), at2(s, s0 + w, 0), begin, last ? Math.max(end, back ? top : end) : end, pane, skin.tint, skin.stuff, pane.fill === 'door' ? door.copy(doors) : pane.fill === 'garage' ? gate : pane.fill === 'shutter' ? shutter : trim, seed)
  }
  for (const h of holes) h.forEach((p, i) => { const q = h[(i + 1) % h.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.round(L / 3)), floors = Math.max(1, Math.round((top - base - 1.3) / style.tall)); if (L > 0.05) walls.quad(p, q, base, top, { datum: base + 1.3, pitch: L / n, tall: (top - base - 1.3) / floors, wide: L > 2 ? 1 : 0, high: 1.5, sill: 0.9, share: L > 2 ? 0.8 : 0 }, flank?.tint ?? tint, flank?.stuff ?? style.wall, trim, seed) })
  for (const [a, c] of b.legs ?? []) solid.wall(...(area(b.ring) > 0 ? [a, c] as const : [c, a] as const), plan.low - 1, base, tint, style.wall)
  if (b.lift) solid.flat(ring, holes, base, SOOT.copy(tint).multiplyScalar(0.5), 'plaster', -1)
  // Bays: three sides with windows, a lid and an underside.
  for (const y of plan.bays) {
    const { side: s, z0, z1 } = y, h = y.wide / 2, q = [at2(s, y.s - h, 0), at2(s, y.s - h + 0.62, y.deep), at2(s, y.s + h - 0.62, y.deep), at2(s, y.s + h, 0)], floors = Math.max(1, Math.round((z1 - z0) / style.tall))
    for (let k = 0; k < 3; k++) { const L = Math.hypot(q[k + 1][0] - q[k][0], q[k + 1][1] - q[k][1]), wide = Math.min(L - 0.34, k === 1 ? 1.35 : 0.7); walls.quad(q[k], q[k + 1], z0, z1, { datum: z0, pitch: L, tall: (z1 - z0) / floors, wide, high: Math.min(style.win[1], (z1 - z0) / floors - 0.95), sill: 0.66, panes: 'one', round: 'boards', frame: style.frames[(b.id >> 2) % style.frames.length] }, tint, style.wall, trim, seed + k + 1) }
    solid.flat(q, [], z1, trim, 'plaster'); solid.flat(q, [], z0, SOOT.copy(trim).multiplyScalar(0.6), 'plaster', -1)
    for (let f = 0; f <= floors; f++) for (let k = 0; k < 3; k++) belt(solid, q[k], q[k + 1], z0 + ((z1 - z0) * f) / floors - (f === floors ? 0.24 : 0.02), f === floors ? 0.24 : 0.16, 0.07, trim)
  }
  if (pitched) { pitchedRoof(solid, plan, pitched, roofTint); return }
  // Flat roofs: tar behind a wall that goes on a little higher, with its coping.
  const rim = style.top === 'none' || size < 14 ? 0.05 : b.tiers?.length ? 0.3 : 0.45 + (seed % 5) * 0.09
  const coping = trim.clone().lerp(new THREE.Color('#6f6b64'), 0.6)
  solid.flat(ring, holes, top, roofTint, 'roof')
  for (const s of sides) if (s.L > 0.7) {
    const wallStuff: Stuff = s.street || !flank ? style.wall : flank.stuff, c = s.street || !flank ? tint : flank.tint
    if (rim > 0.1) { solid.box(s, 0, s.L, -0.26, 0, top - 0.02, top + rim, c, wallStuff, 'btue'); solid.wall(at2(s, s.L, -0.26), at2(s, 0, -0.26), top, top + rim, c, wallStuff); solid.box(s, -0.02, s.L + 0.02, -0.3, 0.05, top + rim, top + rim + 0.07, coping, 'concrete', 'bu') }
    if (!s.street || s.L < 1.6) continue
    const bed = top - 0.02
    if (style.top === 'bracket') solid.run(s, -0.05, s.L + 0.05, bed, [[0, -0.78], [0.1, -0.74], [0.1, -0.42], [0.2, -0.36], [0.5, -0.08], [0.58, 0.02], [0.58, 0.14], [0.46, 0.2], [0, 0.26]], trim, 'plaster')
    else if (style.top === 'plain') solid.run(s, -0.02, s.L + 0.02, bed, [[0, -0.4], [0.07, -0.38], [0.09, -0.16], [0.24, -0.04], [0.24, 0.08], [0, 0.12]], trim, 'plaster')
    if (style.top !== 'parapet' && !s.shop && top - s.floor > 2.2) solid.run(s, 0, s.L, s.floor, [[0, -0.14], [0.1, -0.12], [0.1, 0.04], [0, 0.1]], trim, 'plaster')
  }
  for (const u of plan.units) { const s = u.side, z = s.floor; if (u.s1 - u.s0 > 1) { solid.box(s, u.s0 + 0.04, u.s1 - 0.04, 0, 0.06, z - Math.min(1.05, (z - s.ground) * 0.3), z - 0.2, u.colour, 'paint'); solid.box(s, u.s0, u.s1, 0, 0.16, z - 0.2, z - 0.06, trim, 'plaster') } }
  for (const t of b.tiers ?? []) tier(plan, t.ring, top + t.h - b.h, { walls, solid }, roofTint)
  rooftop(plan, solid, size, holes, roofTint, chance)
}
const belt = (solid: Solids, a: Vec, c: Vec, z: number, tall: number, out: number, tint: THREE.Color) => { const L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L < 0.05) return; const u: Vec = [(c[0] - a[0]) / L, (c[1] - a[1]) / L]; solid.box({ p: a, u, n: [u[1], -u[0]] }, -0.02, L + 0.02, 0, out, z, z + tall, tint, 'plaster', 'b') }
/** A higher part of a building. */
function tier(plan: Plan, raw: Vec[], high: number, { walls, solid }: Out, roofTint: THREE.Color) {
  const { style, b, tint, trim, seed, top } = plan, ring = outline(raw), mid: Vec = [ring.reduce((t, p) => t + p[0], 0) / ring.length, ring.reduce((t, p) => t + p[1], 0) / ring.length], from = Math.max(top, ...(b.tiers ?? []).filter((o) => top + o.h - b.h < high && inside(mid, o.ring)).map((o) => top + o.h - b.h)) - 0.4, tall = high - from, thin = Math.abs(area(ring)) < 45, floors = Math.max(1, Math.round((tall - 0.4) / style.tall))
  ring.forEach((a, i) => { const c = ring[(i + 1) % ring.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L < 0.05) return; const n = Math.max(1, Math.round(L / style.pitch)), blind = thin || L < 1.6 || tall < 2.8; walls.quad(a, c, from, high, { datum: from + 0.4, pitch: L / n, tall: (tall - 0.4) / floors, wide: blind ? 0 : Math.min(style.win[0], L / n - (style.curtain ? 0.05 : 0.4)), high: Math.min(style.win[1], (tall - 0.4) / floors - 0.5), sill: style.win[2], rise: style.rise, panes: style.panes[b.id % style.panes.length], round: style.round, frame: style.frames[(b.id >> 2) % style.frames.length], fill: style.curtain ? 'curtain' : 'sash', share: blind ? 0 : 1 }, tint, style.wall, trim, seed); if (L > 0.7 && !thin) belt(solid, a, c, high - 0.1, 0.42, 0.06, trim) })
  solid.flat(ring, [], high, roofTint, 'roof')
}
/** What stands on a flat roof: a stair head, chimneys, skylights, machines, and in New York a water tank. */
function rooftop(plan: Plan, solid: Solids, size: number, holes: Vec[][], roofTint: THREE.Color, chance: () => number) {
  if (size < 45) return
  const { b, sides, top, tint, style } = plan, ring = sides.map((s) => s.a), xs = ring.map((p) => p[0]), ys = ring.map((p) => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), wx = Math.max(...xs) - x0, wy = Math.max(...ys) - y0, turn = Math.atan2(sides[0].u[1], sides[0].u[0]), want = 2 + Math.min(9, Math.floor(size / 170)), metal = new THREE.Color('#9a9c9b'), pale = new THREE.Color('#b9b6ae'), wood = new THREE.Color('#6b5544'), dull = tint.clone().lerp(new THREE.Color('#8d857a'), 0.5)
  const tank = style.tank && top - plan.low > 17 && size > 130 && chance() < style.tank; let done = 0
  const clear = (p: Vec, r: number) => [[r, 0], [-r, 0], [0, r], [0, -r], [r * 0.7, r * 0.7], [-r * 0.7, -r * 0.7], [r * 0.7, -r * 0.7], [-r * 0.7, r * 0.7]].every(([x, y]) => inside([p[0] + x, p[1] + y], ring)) && !holes.some((h) => inside(p, h)) && !(b.tiers ?? []).some((t) => inside(p, t.ring))
  for (let tries = 0; done < want && tries < want * 5; tries++) {
    const p: Vec = [x0 + chance() * wx, y0 + chance() * wy], roll = chance()
    if (done === 0) { if (!clear(p, 2)) continue; const h = 2.4; solid.block(p, turn, 3.1, 2.3, top, top + h, dull, 'brickOld', roofTint, 'roof'); solid.block([p[0] + Math.cos(turn) * 1.57, p[1] + Math.sin(turn) * 1.57], turn, 0.04, 0.95, top, top + 2.05, wood, 'paint'); done++ }
    else if (tank && done === 1) {
      if (!clear(p, 2.3)) continue; const z = top + 3.4 // legs, a wooden tub with its hoops, a cone
      for (const [x, y] of [[-1.2, -1.2], [1.2, -1.2], [1.2, 1.2], [-1.2, 1.2]]) solid.bar([p[0] + x, p[1] + y, top], [p[0] + x * 0.95, p[1] + y * 0.95, z], 0.09, IRON, 'iron')
      solid.bar([p[0] - 1.2, p[1] - 1.2, top + 0.4], [p[0] + 1.2, p[1] - 1.2, z - 0.3], 0.04, IRON, 'iron'); solid.bar([p[0] + 1.2, p[1] + 1.2, top + 0.4], [p[0] - 1.2, p[1] + 1.2, z - 0.3], 0.04, IRON, 'iron')
      solid.drum(p, 1.85, 1.85, z, z + 0.16, 14, IRON, 'iron'); solid.drum(p, 1.78, 1.7, z + 0.16, z + 3.9, 16, wood, 'siding', false); for (const k of [0.7, 1.6, 2.5, 3.3]) solid.drum(p, 1.82, 1.81, z + k, z + k + 0.06, 16, IRON, 'iron', false)
      solid.drum(p, 1.95, 0.05, z + 3.9, z + 5, 16, new THREE.Color('#55504b'), 'metal', false); done++
    } else if (roll < 0.35) { if (!clear(p, 0.7)) continue; const h = 0.9 + chance() * 1.1; solid.block(p, turn, 0.9, 0.55, top, top + h, dull, 'brickOld'); solid.drum(p, 0.13, 0.13, top + h, top + h + 0.35, 6, new THREE.Color('#8a5a44'), 'paint'); done++ }
    else if (roll < 0.6) { if (!clear(p, 1.2)) continue; solid.block(p, turn, 1.7, 1.1, top, top + 0.45, metal, 'concrete', new THREE.Color('#4d5a62'), 'iron'); done++ }
    else if (roll < 0.9 || size < 250) { if (!clear(p, 1.1)) continue; solid.block(p, turn, 1.1 + chance() * 0.8, 0.9, top + 0.15, top + 1 + chance() * 0.4, pale, 'concrete'); done++ }
    else { if (!clear(p, 2.4)) continue; solid.block(p, turn, 3.4, 2, top + 0.2, top + 2, metal, 'concrete'); solid.drum(p, 0.7, 0.7, top + 2, top + 2.25, 10, new THREE.Color('#5a5c5d'), 'iron'); done++ }
  }
}
interface Pitch { mid: Vec; u: Vec; v: Vec; l: number; w: number; rise: number; gable: boolean }
/** Whether a house has a sloping roof, and along which way its ridge runs: the longer side of the box that fits it best. */
function roofed(plan: Plan, chance: () => number): Pitch | null {
  const { style, b, sides, main } = plan, said = b.facts?.roofShape; if (said === 'flat' || (!said && !style.gable && !style.hip) || b.tiers?.length || b.holes?.length) return null
  const roll = chance(), kind = said ? said === 'gabled' : roll < (style.gable ?? 0) ? true : roll < (style.gable ?? 0) + (style.hip ?? 0) ? false : null; if (kind === null) return null
  let best: Pitch | null = null, least = Infinity; const ring = sides.map((s) => s.a)
  for (const s of sides) if (s.L > 2) {
    const v: Vec = [-s.u[1], s.u[0]], xs = ring.map((p) => p[0] * s.u[0] + p[1] * s.u[1]), ys = ring.map((p) => p[0] * v[0] + p[1] * v[1]), a0 = Math.min(...xs), a1 = Math.max(...xs), b0 = Math.min(...ys), b1 = Math.max(...ys), l = a1 - a0, w = b1 - b0; if (l * w >= least - 0.01) continue
    least = l * w; const x = (a0 + a1) / 2, y = (b0 + b1) / 2, mid: Vec = [s.u[0] * x + v[0] * y, s.u[1] * x + v[1] * y]; best = l >= w ? { mid, u: s.u, v, l, w, rise: 0, gable: kind } : { mid, u: v, v: [-s.u[0], -s.u[1]], l: w, w: l, rise: 0, gable: kind }
  }
  const size = Math.abs(area(ring)); if (!best || size / least < 0.62 || best.w > 14 || best.w < 3) return null
  // A Victorian's gable looks at the street, whichever side is longer.
  if (style.bay && main && Math.abs(main.n[0] * best.u[0] + main.n[1] * best.u[1]) < 0.7) best = { ...best, u: best.v, v: [-best.u[0], -best.u[1]], l: best.w, w: best.l }
  if (best.w > 14) return null
  best.rise = Math.min(3.6, best.w * (style.bay ? 0.42 : 0.27)); return best
}
function pitchedRoof(solid: Solids, plan: Plan, r: Pitch, tint: THREE.Color) {
  const { sides, top, trim, style, tint: wall } = plan, out = 0.42, ridge = r.gable ? r.l / 2 + out : Math.max(0.05, r.l / 2 - r.w / 2), z = top - 0.05, up = z + r.rise * (1 + out / (r.w / 2)), n = sides.length
  // Where a corner of the eaves stands: the corner of the wall, moved out both ways.
  const eave = sides.map((s, i): Vec => { const q = sides[(i + n - 1) % n], cross = q.n[0] * s.n[1] - q.n[1] * s.n[0], x = s.n[0] + (Math.abs(cross) > 0.3 ? q.n[0] : 0), y = s.n[1] + (Math.abs(cross) > 0.3 ? q.n[1] : 0); return [s.a[0] + x * out, s.a[1] + y * out] }), top3 = (p: Vec): [number, number, number] => { const d = clamp((p[0] - r.mid[0]) * r.u[0] + (p[1] - r.mid[1]) * r.u[1], -ridge, ridge); return [r.mid[0] + r.u[0] * d, r.mid[1] + r.u[1] * d, up] }
  sides.forEach((s, i) => {
    const a = eave[i], c = eave[(i + 1) % n], A = top3(a), C = top3(c), along = Math.abs(s.n[0] * r.u[0] + s.n[1] * r.u[1]) > 0.7, end = r.gable && along && s.L > r.w * 0.4
    if (end) {
      // The wall goes up into the gable, under a roof that comes out over it.
      const h = r.rise, m: [number, number, number] = [s.p[0] + s.u[0] * s.L / 2, s.p[1] + s.u[1] * s.L / 2, z + h * 0.98]; solid.quad([...s.a, z], [...s.c, z], m, m, wall, style.wall)
      const peak = (o: number, d: number): [number, number, number] => [m[0] + s.n[0] * o, m[1] + s.n[1] * o, z + h + d], f = (p: Vec, o: number, d: number): [number, number, number] => [p[0] + s.n[0] * o, p[1] + s.n[1] * o, z + d]
      solid.quad(f(s.a, out, -0.2), peak(out, -0.12), peak(out, 0.16), f(s.a, out, 0.05), trim, 'paint'); solid.quad(peak(out, -0.12), f(s.c, out, -0.2), f(s.c, out, 0.05), peak(out, 0.16), trim, 'paint')
      const w = Math.min(1, s.L * 0.16), g: Frame = { p: [m[0], m[1]], u: s.u, n: s.n }; if (h > 1.7) { solid.box(g, -w / 2 - 0.1, w / 2 + 0.1, 0, 0.05, z + 0.3, z + 0.3 + h * 0.5, trim, 'paint'); solid.box(g, -w / 2, w / 2, 0, 0.07, z + 0.4, z + 0.2 + h * 0.5, new THREE.Color('#1d2226'), 'iron') }
    } else {
      solid.quad([...a, z], [...c, z], C, A, tint, 'shingles')
      solid.quad([...a, z - 0.2], [...c, z - 0.2], [...c, z], [...a, z], trim, 'paint'); solid.quad([...s.a, z - 0.2], [...s.c, z - 0.2], [...c, z - 0.2], [...a, z - 0.2], trim, 'paint')
    }
  })
  // The underside of the roof, seen where it comes out over the gables.
  const chimney: Vec = [r.mid[0] + r.u[0] * r.l * 0.18 + r.v[0] * r.w * 0.12, r.mid[1] + r.u[1] * r.l * 0.18 + r.v[1] * r.w * 0.12]; if (plan.seed % 3) solid.block(chimney, Math.atan2(r.u[1], r.u[0]), 0.75, 0.5, z, up + 0.55, new THREE.Color('#7d5445'), 'brickOld')
}

const GLASSY = new THREE.Color('#d9d2c2'), COOLER = new THREE.Color('#c3c0b6'), LAMP = new THREE.Color('#ffd9a0')
/** What shows from the street only. */
export function trimmings(plan: Plan, solid: Solids) {
  const { b, style, top, trim, tint, main } = plan, chance = rng(b.id * 40503 + 7), wood = style.round === 'boards', sillStuff: Stuff = wood ? 'paint' : 'brownstone', across: { side: Side; x: number }[] = []
  for (const r of plan.rows) {
    const { side: s, pane: p } = r; if (!s.street || p.share === 0 || style.curtain) continue
    if (p.fill === 'sash' && p.sill > 0.32) for (let f = 0; f < r.floors; f++) for (let i = 0; i < r.n; i++) {
      const x = r.s0 + (i + 0.5) * p.pitch, z = r.z0 + f * p.tall, h = p.wide / 2, over = plan.bays.some((y) => y.side === s && Math.abs(y.s - x) < y.wide / 2 + 0.5); if (over && z > s.floor - 0.1) continue
      solid.box(s, x - h - 0.11, x + h + 0.11, 0, wood ? 0.07 : 0.1, z + p.sill - 0.13, z + p.sill, trim, sillStuff, 'b')
      if (p.round === 'stone') { solid.box(s, x - h - 0.13, x + h + 0.13, 0, 0.05, z + p.sill + p.high, z + p.sill + p.high + 0.24, trim, sillStuff, 'b'); if (style.top === 'bracket') solid.box(s, x - h - 0.2, x + h + 0.2, 0, 0.17, z + p.sill + p.high + 0.24, z + p.sill + p.high + 0.33, trim, sillStuff, 'b') }
      else if (wood) solid.box(s, x - h - 0.18, x + h + 0.18, 0, 0.11, z + p.sill + p.high + 0.15, z + p.sill + p.high + 0.23, trim, 'paint', 'b')
      if (style.cool && chance() < style.cool && p.high > 1) { solid.box(s, x - 0.31, x + 0.31, -0.1, 0.3, z + p.sill + 0.02, z + p.sill + 0.42, COOLER, 'paint', 'b'); solid.box(s, x - 0.26, x + 0.26, 0.3, 0.315, z + p.sill + 0.08, z + p.sill + 0.36, IRON, 'iron', 'btue') }
      // Bars before the windows of a ground floor in a city.
      if (f === 0 && z < s.ground + 1.3 && !wood && b.id % 5 < 2 && style.flank) for (let k = 0; k <= 5; k++) solid.box(s, x - h + (k * p.wide) / 5 - 0.012, x - h + (k * p.wide) / 5 + 0.012, 0.05, 0.075, z + p.sill, z + p.sill + p.high - 0.1, IRON, 'iron', 'btu')
    }
  }
  if (style.top === 'bracket') for (const s of plan.sides) if (s.street && s.L > 1.6) { const n = Math.max(2, Math.round(s.L / 0.78)); for (let i = 0; i <= n; i++) { const x = clamp((s.L * i) / n, 0.09, s.L - 0.09), big = i % 3 === 0; solid.box(s, x - 0.07, x + 0.07, 0.08, big ? 0.46 : 0.34, top - (big ? 0.72 : 0.42), top - 0.12, trim, 'paint', 'b') } }
  for (const u of plan.units) {
    // An awning over some shops, never over a name on record.
    const s = u.side, w = u.s1 - u.s0; if (s.named || u.closed || w < 2.6 || chance() > 0.5) continue
    const cloth = CLOTH[Math.floor(chance() * CLOTH.length)], z = s.floor - 0.28, x0 = u.s0 + 0.15, x1 = u.s1 - 0.15, at = (x: number, o: number, h: number): [number, number, number] => [...at2(s, x, o), h], d = 1.15, h = 0.75
    solid.quad(at(x0, d, z - h), at(x1, d, z - h), at(x1, 0.08, z), at(x0, 0.08, z), cloth, 'paint'); solid.quad(at(x0, d, z - h - 0.22), at(x1, d, z - h - 0.22), at(x1, d, z - h), at(x0, d, z - h), cloth, 'paint'); solid.quad(at(x1, d, z - h), at(x0, d, z - h), at(x0, 0.08, z), at(x1, 0.08, z), SOOT.copy(cloth).multiplyScalar(0.5), 'paint')
    solid.quad(at(x0, 0.08, z - h), at(x0, d, z - h), at(x0, 0.08, z), at(x0, 0.08, z), cloth, 'paint'); solid.quad(at(x1, d, z - h), at(x1, 0.08, z - h), at(x1, 0.08, z), at(x1, 0.08, z), cloth, 'paint')
  }
  for (const u of plan.units) for (const x of [u.s0, u.s1]) { const s = u.side; if (u.s1 - u.s0 > 2) solid.box(s, clamp(x - 0.11, 0, s.L), clamp(x + 0.11, 0, s.L), 0, 0.09, s.foot - 0.3, s.floor - 0.2, SOOT.copy(u.colour).lerp(trim, 0.4), 'paint', 'b') }
  for (const d of plan.doors) entrance(plan, d, solid, chance)
  if (main && style.escape && chance() < style.escape && plan.floors >= 2 && !plan.bays.length && main.L > 4.4) across.push({ side: main, x: main.L / 2 })
  for (const { side, x } of across) escape(plan, side, x, solid)
  if (style.balcony && main && plan.floors >= 2 && !plan.bays.length && chance() < style.balcony) balconies(plan, main, solid, chance)
  void tint
}
/** Round the door: piers and a ledge over them, a lamp, and steps up with a rail on each side. */
function entrance(plan: Plan, d: Door, solid: Solids, chance: () => number) {
  const { style, trim, main } = plan, s = d.side, h = d.wide / 2, tall = d.z + d.high, stuff: Stuff = style.round === 'boards' ? 'paint' : 'brownstone', x = d.s; if (!main) return
  if (!s.shop) {
    for (const k of [-1, 1]) { const c = x + k * (h + 0.13); solid.box(s, c - 0.13, c + 0.13, 0, 0.13, d.z, tall + 0.05, trim, stuff, 'b') }
    solid.box(s, x - h - 0.32, x + h + 0.32, 0, 0.2, tall + 0.05, tall + 0.32, trim, stuff, 'b'); solid.box(s, x - h - 0.4, x + h + 0.4, 0, 0.36, tall + 0.32, tall + 0.42, trim, stuff, 'b')
    for (const k of [-1, 1]) if (chance() < 0.6) solid.box(s, x + k * (h + 0.36) - 0.07, x + k * (h + 0.36) + 0.07, 0.02, 0.16, tall - 0.55, tall - 0.28, LAMP, 'lamp', 'b')
  }
  const up = d.z - d.ground, n = Math.max(1, Math.round(up / 0.19)); if (up < 0.1) return
  const deep = n < 3 ? 0.34 : 0.27, land = n < 3 ? 0.35 : 0.8, w = h + (n < 3 ? 0.2 : 0.3), step = style.round === 'boards' && n > 2 ? GLASSY : trim
  // As short as steps can be, so that people still pass on the sidewalk.
  for (let i = 0; i < n; i++) { const z = d.z - (i * up) / n; solid.box(s, x - w, x + w, 0, land + i * deep, i === n - 1 ? s.foot - 0.4 : z - up / n, z, step, 'brownstone', 'b') }
  if (n >= 3) for (const k of [-1, 1]) {
    const o0 = land, o1 = land + (n - 1) * deep, c = x + k * (w - 0.05), at = (o: number, z: number): [number, number, number] => [...at2(s, c, o), z]
    solid.bar(at(0.05, d.z + 0.92), at(o0, d.z + 0.92), 0.025, IRON, 'iron'); solid.bar(at(o0, d.z + 0.92), at(o1, d.ground + 1.12), 0.025, IRON, 'iron'); solid.bar(at(o0, d.z + 0.12), at(o1, d.ground + 0.32), 0.015, IRON, 'iron')
    for (let i = 0; i <= n; i++) { const o = o0 + ((o1 - o0) * i) / n, z = d.z - ((up - 0.2) * i) / n; solid.bar(at(o, z), at(o, z + 0.92), 0.012, IRON, 'iron') }
    for (const o of [0.1, 0.27, 0.44, 0.61]) solid.bar(at(o, d.z), at(o, d.z + 0.92), 0.012, IRON, 'iron')
    solid.block(at2(s, c, o1 + 0.06), 0, 0.13, 0.13, s.foot - 0.2, d.ground + 1.25, IRON, 'iron')
  }
}
/** Iron stairs down the front: a landing at each floor, its rail, and a flight to the next. */
function escape(plan: Plan, s: Side, x: number, solid: Solids) {
  const row = plan.rows.find((r) => r.side === s && r.floors >= 1 && r.z0 >= s.floor - 0.05 && r.pane.fill === 'sash'); if (!row) return
  // Over two windows, so that it stands in step with them.
  const { pitch, tall } = row.pane, k = Math.max(1, Math.round(x / pitch)), mid = row.s0 + k * pitch, half = Math.min(Math.max(1.5, pitch - 0.1), mid - 0.1, s.L - mid - 0.1), deep = 0.95, red = plan.b.id % 4 === 0 ? new THREE.Color('#5a2a22') : plan.b.id % 7 === 0 ? new THREE.Color('#8a857a') : IRON; if (half < 1) return
  const at = (d: number, o: number, z: number): [number, number, number] => [...at2(s, mid + d, o), z]
  for (let f = 0; f < row.floors; f++) {
    const z = row.z0 + f * tall + Math.min(0.42, row.pane.sill - 0.15), rail = z + 0.92
    for (let i = 0; i < 6; i++) solid.box(s, mid - half, mid + half, 0.1 + i * 0.145, 0.18 + i * 0.145, z - 0.035, z, red, 'iron', 'e'); solid.box(s, mid - half, mid + half, deep - 0.03, deep, z - 0.1, z, red, 'iron', '')
    for (const h of [rail, z + 0.5]) { solid.bar(at(-half, deep, h), at(half, deep, h), 0.018, red, 'iron'); for (const e of [-half, half]) solid.bar(at(e, 0, h), at(e, deep, h), 0.018, red, 'iron') }
    const n = Math.round((half * 2) / 0.2); for (let i = 0; i <= n; i++) solid.bar(at(-half + (half * 2 * i) / n, deep, z), at(-half + (half * 2 * i) / n, deep, rail), 0.009, red, 'iron'); for (const e of [-half, half]) for (const o of [0.2, 0.4, 0.6, 0.8]) solid.bar(at(e, o, z), at(e, o, rail), 0.009, red, 'iron')
    for (const e of [-half + 0.1, half - 0.1]) solid.bar(at(e, 0, z - 0.75), at(e, deep - 0.08, z - 0.05), 0.02, red, 'iron')
    const turn = f % 2 ? -1 : 1, last = f === row.floors - 1, a = turn * (half - 0.35), c = -turn * (half - 0.75)
    if (!last) for (const o of [0.42, 0.82]) solid.bar(at(a, o, z), at(c, o, z + tall), 0.025, red, 'iron')
    if (!last) for (let i = 1; i < 11; i++) { const t = i / 11, d = a + (c - a) * t; solid.box(s, mid + d - 0.1, mid + d + 0.1, 0.42, 0.82, z + tall * t - 0.015, z + tall * t + 0.01, red, 'iron', 'e') }
    if (f === 0) { for (const d of [half - 0.55, half - 0.2]) solid.bar(at(d, deep + 0.05, z - 1.4), at(d, deep + 0.05, z + 1.5), 0.018, red, 'iron'); for (let i = 0; i < 9; i++) solid.bar(at(half - 0.55, deep + 0.05, z - 1.3 + i * 0.33), at(half - 0.2, deep + 0.05, z - 1.3 + i * 0.33), 0.01, red, 'iron') }
  }
}
/** Small balconies before some windows, one over the other. */
function balconies(plan: Plan, s: Side, solid: Solids, chance: () => number) {
  const row = plan.rows.find((r) => r.side === s && r.z0 >= s.floor - 0.05 && r.pane.fill !== 'door'); if (!row) return
  const { pitch, tall, wide } = row.pane, every = row.n < 4 ? 1 : 2 + Math.floor(chance() * 2), half = Math.min(pitch - 0.2, wide + 0.9) / 2, deep = 0.95, slab = new THREE.Color('#a8a398'), glass = plan.style.of === 'glass'
  for (let i = Math.floor(chance() * every); i < row.n; i += every) for (let f = 0; f < row.floors; f++) {
    const x = row.s0 + (i + 0.5) * pitch, z = row.z0 + f * tall + 0.1, at = (d: number, o: number, h: number): [number, number, number] => [...at2(s, x + d, o), h]
    solid.box(s, x - half, x + half, 0, deep, z - 0.16, z, slab, 'concrete'); for (const h of [z + 1, z + 0.12]) { solid.bar(at(-half, deep - 0.04, h), at(half, deep - 0.04, h), 0.022, IRON, 'iron'); for (const e of [-half + 0.03, half - 0.03]) solid.bar(at(e, 0, h), at(e, deep - 0.04, h), 0.022, IRON, 'iron') }
    const n = Math.round((half * 2) / (glass ? 0.6 : 0.16)); for (let k = 0; k <= n; k++) solid.bar(at(-half + (half * 2 * k) / n, deep - 0.04, z), at(-half + (half * 2 * k) / n, deep - 0.04, z + 1), 0.009, IRON, 'iron')
  }
}
