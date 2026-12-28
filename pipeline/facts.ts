// What records say of each building: when it was built, how many floors, what it is for, what its walls are made of (docs/chores/chore-24).
// Nothing here is guessed for a building nobody wrote about. What is worked out from a record, and not said by it, is marked INFERRED.
import type { Vec } from '../src/geo/coords.ts'
import { area, Grid, inside } from '../src/geo/polyline.ts'
import type { Facts } from '../src/world/pack.ts'
import type { Building, Frame, Osm, Report } from './frame.ts'

/** Buildings somebody described on the map. A city whose outlines are not the map's asks for these apart. */
export const FACADES = ['way', 'relation'].map((kind) => `${kind}[building][~"^(building:(material|colour|levels|facade:material|cladding)|roof:(shape|colour)|start_date)$"~"."]`)

type Use = NonNullable<Facts['use']>
type Walls = NonNullable<Facts['walls']>

/** New York's building classes, by the first letter, as the PLUTO data dictionary lists them. Condominiums (R) and a home over a shop are told by more than that letter. */
const PLUTO: Record<string, Use> = { A: 'house', B: 'house', C: 'walkup', D: 'elevator', E: 'factory', F: 'factory', G: 'garage', H: 'hotel', I: 'civic', J: 'civic', K: 'shop', L: 'factory', M: 'church', N: 'civic', O: 'office', P: 'civic', Q: 'civic', S: 'mixed', T: 'civic', U: 'other', W: 'school', Y: 'civic', Z: 'other' }
const CONDO: Record<string, Use> = { R1: 'walkup', R2: 'walkup', R3: 'house', R4: 'elevator', R5: 'shop', R6: 'house', R7: 'shop', R8: 'shop', R9: 'walkup', RA: 'civic', RB: 'office', RC: 'mixed', RD: 'elevator', RG: 'garage', RH: 'hotel', RI: 'mixed', RK: 'shop', RM: 'mixed', RR: 'elevator', RW: 'factory', RX: 'mixed', RZ: 'mixed' }
/** `landuse` 4: homes and trade in one building, by the city's own grouping. V is a vacant lot: what stands there is not described. */
export const useOfLot = (cls = '', landuse = ''): Use | undefined => (!cls || cls[0] === 'V' ? undefined : Number(landuse) === 4 ? 'mixed' : CONDO[cls] ?? PLUTO[cls[0]])

/** San Francisco's property classes (the assessor's reference list, pa56-ek2h). What is not here, such as vacant land and parking stalls, says nothing of a building. */
const ROLL: [RegExp, Use][] = [
  [/^(D|DD|DBM|DD5|DD15|PD|TH|THBM|DF|DA|DA5|DA15|DCON)$/, 'house'], [/^(FS|FS5|FS15|F2|AC|ACG|CM|OA|OA5|OA15)$/, 'mixed'], [/^(F|F5|FA|FA5|A|AG|A5|A15|TIC|TI15|TIA|CO|COS|Z|ZBM|ZEU|LZ|LZBM)$/, 'walkup'],
  [/^(C|C1|C1G|CD|CG|CZ|B|BZ)$/, 'shop'], [/^O(?!A(5|15)?$)/, 'office'], [/^(H|H1|H2|HC|HG|M|MG|RH|RHG|RH1)$/, 'hotel'], [/^(I|IW|IG|IX|IXG|IZ|IDC)$/, 'factory'], [/^(G|GG|PLG|GZ)$/, 'garage'], [/^W$/, 'church'], [/^(E|EG)$/, 'school'],
  [/^(FIRG|LIBG|POLG|N1|N1G|N2|N2G|T|EC|ECG|U|UG)$/, 'civic'],
]
export const useOfClass = (code = ''): Use | undefined => ROLL.find(([test]) => test.test(code))?.[1]

const KIND: [RegExp, Use][] = [
  [/^(house|detached|semidetached_house|terrace|bungalow|cabin)$/, 'house'], [/^(apartments|dormitory)$/, 'walkup'], [/^(retail|commercial|supermarket|shop|kiosk|electronic_shop|restaurant)$/, 'shop'], [/^office$/, 'office'], [/^mixed_use$/, 'mixed'],
  [/^(industrial|warehouse|manufacture|data_center)$/, 'factory'], [/^(garage|garages|parking|carport|shed)$/, 'garage'], [/^(hotel|motel)$/, 'hotel'], [/^(church|cathedral|chapel|mosque|synagogue|temple|convent)$/, 'church'], [/^(school|university|college|kindergarten)$/, 'school'],
  [/^(civic|public|government|hospital|train_station|transportation|theatre|theater|museum|library|fire_station|police|sports_centre|administrative|terminal)$/, 'civic'],
]
const kindOf = (t: Record<string, string>): Use | undefined => KIND.find(([test]) => test.test(t.building))?.[1] ?? (t.shop ? 'shop' : t.office ? 'office' : t.tourism === 'hotel' ? 'hotel' : t.amenity === 'place_of_worship' ? 'church' : t.amenity === 'school' || t.amenity === 'university' ? 'school' : undefined)

/** Words for a wall, in the map's tags and the city's reports. "Masonry" and "steel frame" say what holds a building up and not what one sees, so they say nothing here. */
const WALLS: [RegExp, Walls][] = [[/brick/, 'brick'], [/brownstone/, 'brownstone'], [/cast.iron|\biron\b/, 'iron'], [/glass|glazing/, 'glass'], [/stucco|plaster|parged/, 'plaster'], [/concrete|cement/, 'concrete'], [/(?<!brown)stone|marble|gr?ar?nite|schist|terra.?cotta/, 'stone'], [/wood|clapboard|timber/, 'wood'], [/metal|alumini?um|copper/, 'metal']]
export function wallsOf(words = ''): Walls | undefined {
  // "wood;stucco" is a wooden frame with stucco on it. A wall of metal and glass is a glass one. Otherwise the material named first counts.
  const w = words.toLowerCase().replace(/iron.spot|cement (?=stucco)/, '').replace(/^wood[;,] ?(full )?(?=.)/, ''), found = WALLS.map(([test, is]) => ({ is, at: w.search(test) })).filter((x) => x.at >= 0).sort((p, q) => p.at - q.at)
  return found[0]?.is === 'metal' && found.some((x) => x.is === 'glass') ? 'glass' : found[0]?.is
}
/** The colours the map names in words, near enough. Others are left out. */
const COLOURS: Record<string, string> = { white: '#f2f0ea', black: '#26262a', grey: '#8a8a88', gray: '#8a8a88', lightgrey: '#c4c4c0', lightgray: '#c4c4c0', darkgrey: '#55555a', red: '#9c3b2e', brown: '#6e4a33', beige: '#d8c9a6', tan: '#c8ad84', yellow: '#d9bf6a', green: '#5f7f5c', blue: '#5a7a9c', orange: '#c4763c', pink: '#d8a4a0', cream: '#ece2c4' }
const colour = (v = '') => { const w = v.trim().toLowerCase(), short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(w); return /^#[0-9a-f]{6}$/.test(w) ? w : short ? `#${short.slice(1).map((c) => c + c).join('')}` : COLOURS[w.replace(/[ _-]/g, '')] }
const SHAPE: Record<string, NonNullable<Facts['roofShape']>> = { flat: 'flat', gabled: 'gabled', hipped: 'hipped', 'half-hipped': 'hipped', pyramidal: 'hipped', mansard: 'mansard', gambrel: 'mansard' }
const year = (v?: string) => { const y = Number(/\b(1[6-9]\d\d|20[0-2]\d)\b/.exec(v ?? '')?.[1] ?? 0); return y || undefined }
const whole = (v?: string) => { const n = Math.round(Number(v)); return n >= 1 && n < 130 ? n : undefined }

/** One thing somebody wrote about what stands at a place. */
export interface Said { facts: Facts; ring: Vec[] }
/** Everything the map's own tags say of its buildings. */
export function fromMap(osm: Osm[], pt: Frame['pt']): Said[] {
  return osm.filter((o) => o.tags?.building && o.tags.building !== 'no').flatMap((o) => {
    const t = o.tags!, facts = tidy({ year: year(t.start_date), floors: whole(t['building:levels']), use: kindOf(t), walls: wallsOf(t['building:material'] ?? t['building:facade:material'] ?? t['building:cladding']), colour: colour(t['building:colour']), roof: colour(t['roof:colour']), roofShape: SHAPE[t['roof:shape']] })
    const rings = o.type === 'way' && o.geometry ? [o.geometry] : (o.members ?? []).filter((m) => m.role === 'outer' && m.geometry).map((m) => m.geometry!)
    return Object.keys(facts).length ? rings.filter((g) => g.length > 3).map((g) => ({ facts, ring: g.map((q) => pt([q.lon, q.lat])) })) : []
  })
}
const tidy = (f: Facts): Facts => Object.fromEntries(Object.entries(f).filter(([, v]) => v !== undefined)) as Facts

/** A point well inside an outline: the middle where that is inside, else the middle of the widest stretch across it. */
export function within(ring: Vec[]): Vec {
  const xs = ring.map((p) => p[0]), ys = ring.map((p) => p[1]), mid: Vec = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2]
  if (inside(mid, ring)) return mid
  let best: Vec = ring[0], most = 0
  for (const k of [0.5, 0.35, 0.65, 0.2, 0.8]) {
    const y = Math.min(...ys) + (Math.max(...ys) - Math.min(...ys)) * k + 0.001, cuts = ring.flatMap((a, i) => { const b = ring[(i + 1) % ring.length]; return a[1] > y !== b[1] > y ? [a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1])] : [] }).sort((a, b) => a - b)
    for (let i = 0; i + 1 < cuts.length; i += 2) if (cuts[i + 1] - cuts[i] > most) { most = cuts[i + 1] - cuts[i]; best = [(cuts[i] + cuts[i + 1]) / 2, y] }
  }
  return best
}
/** Finds what holds a place. Where outlines lie over each other, the smallest one counts. */
export function finder<T extends { ring: Vec[] }>(list: T[]): (p: Vec) => T | undefined {
  const grid = new Grid<T>(40)
  for (const o of list) { const xs = o.ring.map((p) => p[0]), ys = o.ring.map((p) => p[1]); grid.add(o, Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)) }
  return (p) => { let best: T | undefined, size = Infinity; for (const o of grid.near(...p, ...p)) { const a = Math.abs(area(o.ring)); if (a < size && inside(p, o.ring)) { best = o; size = a } } return best }
}

/** One storey is this high, metres, at least and at most, over the whole building. Where a lot's floors do not fit a building's measured height they are another building's, or wrong. */
const STOREY = [2.1, 8]
export const fits = (floors: number, h: number) => h / floors >= STOREY[0] && h / floors <= STOREY[1]
/** Flats this high are taken to have an elevator, metres. INFERRED: a sixth floor is about as far as people were made to walk. */
const LIFT = 20

/** What one source may say in a city: one source for each fact (docs/adr/0002-data-and-licences.md). */
export const only = (f: Facts | undefined, ...keys: (keyof Facts)[]): Facts | undefined => f && tidy(Object.fromEntries(keys.map((k) => [k, f[k]])))
/** Puts together what each source says of one building. `h`: the height of its highest roof. `flats`: this city's records do not part flats with an elevator from those without. */
export function settle(said: { from: string; facts: Facts | undefined }[], h: number, tally: Record<string, number>, flats = false): Facts | undefined {
  const out: Facts = {}, from: string[] = [], note = (what: string) => { tally[what] = (tally[what] ?? 0) + 1 }
  for (const { from: source, facts } of said) {
    const { floors, ...rest } = facts ?? {}, ok = floors !== undefined && fits(floors, h)
    if (floors !== undefined && !ok) note('floors that do not fit the height, left out')
    const more: Facts = { ...rest, ...(ok ? { floors } : {}) }
    if (Object.keys(more).length) { Object.assign(out, more); from.push(source) }
  }
  if (!from.length) return undefined
  if (flats && out.use === 'walkup' && h > LIFT) { out.use = 'elevator'; note('flats over 20 m, taken to have an elevator') }
  const { year, floors, use, walls, colour, roof, roofShape } = out
  return { ...tidy({ year, floors, use, walls, colour, roof, roofShape }), from: from.join(' ') }
}
/** A shed or a garage behind a house is on the same lot, and the record is about the house: only buildings at least a quarter as large as the largest on the lot take it. */
export function mainOnes<T extends { ring: Vec[] }>(list: T[], lot: (b: T) => string | undefined): Set<T> {
  const most = new Map<string, number>(), size = (b: T) => Math.abs(area(b.ring))
  for (const b of list) { const k = lot(b); if (k) most.set(k, Math.max(most.get(k) ?? 0, size(b))) }
  return new Set(list.filter((b) => { const k = lot(b); return k !== undefined && size(b) >= most.get(k)! / 4 }))
}
/** For cities where the map says everything. */
export function giveFromMap(buildings: Building[], osm: Osm[], pt: Frame['pt'], tally: Record<string, number>) {
  const at = finder(fromMap(osm, pt))
  for (const b of buildings) { const facts = settle([{ from: 'streets', facts: at(within(b.ring))?.facts }], heightOf(b), tally, true); if (facts) b.facts = facts }
}

/** San Francisco. Year, floors and use: the assessor's roll, by the parcel a building stands on. Walls: the city's list of tall buildings, and the map for all that is not on it. Colours and roofs: the map. */
export function giveSanFrancisco(buildings: Building[], pt: Frame['pt'], roll: RollRow[], parcels: { id: string; ring: Vec[] }[], tall: Said[], map: Said[], tally: Record<string, number>) {
  const parcelAt = finder(parcels), rows = new Map<string, RollRow[]>(), note = (what: string) => { tally[what] = (tally[what] ?? 0) + 1 }
  for (const r of roll) { const lot = r.the_geom && parcelAt(pt(r.the_geom.coordinates))?.id; if (lot) rows.set(lot, [...(rows.get(lot) ?? []), r]); else note('roll rows on no parcel') }
  const facts = new Map([...rows].map(([lot, list]): [string, Facts] => {
    const most = <T extends string | number>(v: (T | undefined)[]) => { const n = new Map<T, number>(); for (const x of v) if (x !== undefined) n.set(x, (n.get(x) ?? 0) + 1); return [...n].sort((p, q) => q[1] - p[1] || (p[0] < q[0] ? -1 : 1))[0]?.[0] }
    const uses = list.map((r) => useOfClass(r.property_class_code)), use = most(uses)
    // A flat has a row of its own, with its own floors and not the building's.
    return [lot, tidy({ year: most(list.map((r) => year(r.year_property_built))), floors: list.length === 1 ? whole(list[0].number_of_stories) : undefined, use: use === 'walkup' && uses.includes('shop') ? 'mixed' : use === 'house' && list.length > 3 ? 'walkup' : use })]
  }))
  const lots = new Map(buildings.map((b) => [b, parcelAt(within(b.ring))?.id])), main = mainOnes(buildings, (b) => lots.get(b)), tallAt = finder(tall), mapAt = finder(map)
  for (const b of buildings) {
    const p = within(b.ring), lot = lots.get(b), listed = heightOf(b) > 40 ? tallAt(p) : undefined, said = mapAt(p)?.facts
    if (!lot) note('buildings on no parcel')
    const f = settle([{ from: 'roll', facts: main.has(b) ? facts.get(lot!) : undefined }, { from: 'tall', facts: listed?.facts }, { from: 'streets', facts: listed ? only(said, 'colour', 'roof', 'roofShape') : only(said, 'walls', 'colour', 'roof', 'roofShape') }], heightOf(b), tally, true)
    if (f) b.facts = f
    if (f?.year === 1900) note('year 1900, which often only means old')
  }
}
export interface RollRow { property_class_code?: string; year_property_built?: string; number_of_stories?: string; the_geom?: { coordinates: number[] } }

/** New York. Year: the city's record of each building. Floors and use: its record of the lot (PLUTO). Walls: the Landmarks Preservation Commission's list, and the map for all that is not on it. Colours and roofs: the map. */
export function giveNewYork(buildings: (Building & { bin: string; garage: boolean })[], records: { footprints: { bin?: string; mappluto_bbl?: string; construction_year?: string }[]; lots: { bbl: string; bldgclass?: string; landuse?: string; numfloors?: string }[]; historic: { bin?: string; mat_prim?: string }[] }, map: Said[], tally: Record<string, number>): Building[] {
  // A round million stands for a building without a number.
  const real = (bin?: string) => !!bin && !/000000$/.test(bin)
  const own = new Map(records.footprints.filter((r) => real(r.bin)).map((r) => [r.bin!, r])), lots = new Map(records.lots.map((r) => [String(parseInt(r.bbl, 10)), r])), historic = new Map(records.historic.filter((r) => real(r.bin)).map((r) => [r.bin!, r])), mapAt = finder(map)
  const lotOf = (b: { bin: string }) => own.get(b.bin)?.mappluto_bbl, main = mainOnes(buildings, lotOf), note = (what: string) => { tally[what] = (tally[what] ?? 0) + 1 }
  return buildings.map((whose) => {
    const { bin, garage, ...b } = whose
    const row = own.get(bin), lot = lots.get(lotOf({ bin }) ?? ''), old = historic.get(bin), said = mapAt(within(b.ring))?.facts, first = main.has(whose)
    if (!lot) note('buildings on no lot of the record')
    if (old) note('buildings on the landmarks list')
    const use = garage ? 'garage' : first ? useOfLot(lot?.bldgclass, lot?.landuse) : undefined
    const facts = settle([{ from: 'footprints', facts: tidy({ year: year(row?.construction_year) }) }, { from: 'lots', facts: tidy({ use, floors: first && !garage ? whole(lot?.numfloors) : undefined }) }, { from: 'historic', facts: tidy({ walls: wallsOf(old?.mat_prim) }) }, { from: 'streets', facts: old ? only(said, 'colour', 'roof', 'roofShape') : only(said, 'walls', 'colour', 'roof', 'roofShape') }], heightOf(b), tally)
    return facts ? { ...b, facts } : b
  })
}
export const heightOf = (b: Building) => Math.max(b.h, ...(b.tiers ?? []).map((t) => t.h))

/** For the report: how many buildings have each fact. */
export function coverage(list: { facts?: Facts }[]): Report[string] {
  const has = (k: keyof Facts) => list.filter((b) => b.facts?.[k] !== undefined).length
  return { buildings: list.length, 'with any': list.filter((b) => b.facts).length, 'year built': has('year'), floors: has('floors'), use: has('use'), walls: has('walls'), 'wall colour': has('colour'), 'roof colour': has('roof'), 'roof shape': has('roofShape') }
}
