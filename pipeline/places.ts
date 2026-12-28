// OpenStreetMap records of shops, sights and useful things, made into places a rider can search for, reach and find.
import type { Vec } from '../src/geo/coords.ts'
import { clamp, dist, inside, Line } from '../src/geo/polyline.ts'
import { type Bounds, onMap } from '../src/world/area.ts'
import type { Dir, Edge, LaneGraph } from '../src/world/graph.ts'
import type { Kind, Place } from '../src/world/places.ts'
import { NOT_WORTH_FINDING, STORIES, STORIES_BY_NAME } from './stories.ts'

type LonLat = { lat: number; lon: number }
export interface PlaceRecord { type: string; id: number; timestamp?: string; tags?: Record<string, string>; lat?: number; lon?: number; geometry?: (LonLat | null)[]; members?: { role: string; lat?: number; lon?: number; geometry?: (LonLat | null)[] }[] }

export const placesQuery = (area: string, also: string[] = []) => `[out:json][timeout:120];(
${['amenity', 'shop', 'craft', 'tourism', 'historic', 'leisure'].map((k) => `nwr[name][${k}]${area};`).join('\n')}
nwr[amenity~"^(bicycle_parking|bicycle_repair_station|bicycle_rental|drinking_water|toilets)$"]${area};
node[railway~"^(tram_stop|station)$"][name]${area};
${also.map((q) => `${q}${area};\n`).join('')});out meta geom;`

const NAMELESS: Record<string, string> = { bicycle_parking: 'Bike parking', bicycle_repair_station: 'Bike repair stand', bicycle_rental: 'Bike rental', drinking_water: 'Drinking water', toilets: 'Toilets' }
const AMENITY: [Kind, RegExp][] = [
  ['food', /^(restaurant|cafe|bar|pub|fast_food|ice_cream|biergarten|food_court|nightclub)$/], ['bike', /^bicycle_/], ['water', /^(drinking_water|toilets)$/],
  ['learn', /^(school|library|kindergarten|college|university|childcare|music_school|language_school|cooking_school|dancing_school|ski_school|training)$/],
  ['culture', /^(place_of_worship|theatre|cinema|arts_centre|community_centre|social_centre|events_venue|music_venue|public_bookcase|fountain|grave_yard)$/],
  ['shop', /^marketplace$/],
  ['service', /^(clinic|doctors|dentist|pharmacy|hospital|veterinary|bank|post_office|police|fire_station|social_facility|fuel|car_wash|car_rental|coworking_space|karaoke_box|dojo|animal_shelter|animal_boarding|bureau_de_change)$/],
]
const SAID: Record<string, string> = { yes: 'shop', books: 'bookshop', shoes: 'shoe shop', watches: 'watch shop', copyshop: 'copy shop', doityourself: 'hardware shop', alcohol: 'liquor store', convenience: 'corner shop', clothes: 'clothes shop', medical_supply: 'medical supplies', storage_rental: 'storage', car: 'car dealer', car_repair: 'car repair', motorcycle_repair: 'motorcycle repair', rental: 'rental', massage: 'massage', dry_cleaning: 'dry cleaner', second_hand: 'second-hand shop', tattoo: 'tattoo studio' }
/** A named building of 100 m or more is something people ride by. */
const TALL = (t: Record<string, string>) => !!t.building && !!t.name && parseFloat(t.height ?? '') >= 100
/** Which kind a record is, and its own word for itself. Null for what is no place to ride to, or is gone. */
export function kindOf(t: Record<string, string>, quarters = false, halls = 'town hall'): { kind: Kind; what: string } | null {
  const is = (kind: Kind, what: string) => ({ kind, what: what.replaceAll('_', ' ').replaceAll(';', ', ') })
  if (/^(vacant|no)$/.test(t.shop ?? '') || t.opening_hours === 'closed' || t.disused === 'yes' || t.abandoned === 'yes' || t.barrier) return null
  if (t.railway) return is('stop', t.railway)
  if (t.shop === 'bicycle') return is('bike', 'bike shop')
  const amenity = AMENITY.find(([, r]) => r.test(t.amenity ?? ''))?.[0]
  if (amenity === 'bike' && /^(private|no)$/.test(t.access ?? '')) return null
  if (amenity === 'water' && /^(private|no)$/.test(t.access ?? '')) return null
  // A sight first, unless it is somewhere to eat or shop that happens to be old.
  if (amenity === 'food') return is('food', t.amenity)
  if (t.leisure === 'park' || t.leisure === 'garden' || t.leisure === 'dog_park' || t.leisure === 'playground') return is('park', t.leisure)
  if (/^(attraction|museum|viewpoint|artwork|gallery)$/.test(t.tourism ?? '')) return is('sight', t.tourism)
  if (t.historic && t.historic !== 'district' && !t.shop) return is('sight', t.historic === 'yes' || t.historic === 'heritage' ? 'historic place' : `historic ${t.historic}`)
  if (t.shop) return is('shop', SAID[t.shop] ?? (/^(bakery|deli|supermarket|greengrocer|florist|laundry|hairdresser|optician|butcher|locksmith|pawnbroker|garden_centre|variety_store|kiosk)$/.test(t.shop) ? t.shop : `${t.shop.split(';')[0]} shop`))
  if (amenity) return is(amenity, t.amenity)
  if (t.craft) return is('service', t.craft)
  if (/^(fitness_centre|sports_centre|dance|sauna|amusement_arcade|escape_game|hackerspace|tanning_salon)$/.test(t.leisure ?? '')) return is('service', t.leisure)
  if (/^(hotel|hostel|motel|guest_house)$/.test(t.tourism ?? '')) return is('service', t.tourism)
  if (quarters && /^(neighbourhood|quarter|square)$/.test(t.place ?? '')) return is('sight', t.place)
  if (t.amenity === 'townhall' && t.building) return is('sight', halls)
  if (t.leisure === 'stadium' || TALL(t)) return is('sight', t.leisure === 'stadium' ? 'stadium' : 'tower')
  return null
}
const mean = (pts: Vec[]): Vec => pts.reduce((a, p) => [a[0] + p[0] / pts.length, a[1] + p[1] / pts.length], [0, 0] as Vec)
/** Worth finding: sights, named parks, and whatever has a story. Shops never are. */
const worthIt = (t: Record<string, string>, id: string) => !NOT_WORTH_FINDING.test(t.name) && !NOT_WORTH_FINDING.test(id) && (id in STORIES || t.name in STORIES_BY_NAME || (/^(attraction|museum|viewpoint|artwork)$/.test(t.tourism ?? '') || (!!t.historic && t.historic !== 'district') || /^(park|garden)$/.test(t.leisure ?? '') || t.amenity === 'grave_yard' || t.place === 'neighbourhood'))

/** `more`: tags whose names are searched too, beside the alternative, old, short and English ones. `quarters`: this city's quarters and squares are places to ride to. `halls`: what a town hall of the map is called here. */
export function readPlaces(records: PlaceRecord[], pt: (c: number[]) => Vec, inArea: (p: Vec) => boolean, more: string[] = [], quarters = false, halls?: string) {
  const out: (Place & { ring: Vec[] })[] = [], left: Record<string, number> = { 'no position': 0, 'outside the area': 0, 'not a place to ride to': 0, 'the same place twice': 0 }
  for (const o of [...records].sort((a, b) => a.type.localeCompare(b.type) || a.id - b.id)) {
    const t = o.tags ?? {}, sort = kindOf(t, quarters, halls), name = (t.name ?? NAMELESS[t.amenity] ?? '').trim()
    if (!sort || !name) { left['not a place to ride to']++; continue }
    const line = (g?: (LonLat | null)[]) => (g ?? []).filter((q): q is LonLat => q !== null && Number.isFinite(q.lat) && Number.isFinite(q.lon)).map((q) => pt([q.lon, q.lat]))
    const ring = o.type === 'relation' ? (o.members ?? []).filter((m) => m.role !== 'inner').flatMap((m) => (m.geometry ? line(m.geometry) : line([m as LonLat]))) : line(o.geometry)
    const p = Number.isFinite(o.lat) && Number.isFinite(o.lon) ? pt([o.lon!, o.lat!]) : ring.length ? mean(ring) : null
    if (!p) { left['no position']++; continue }
    if (!inArea(p)) { left['outside the area']++; continue }
    const id = `${o.type[0]}${o.id}`
    // A shop mapped as a point and again as its building, or a park as an outline and again as a point.
    const twin = t.name ? out.find((x) => x.name === name && x.kind === sort.kind && (dist(x.p, p) < (worthIt(t, id) ? 80 : 25) || (x.ring.length > 2 && inside(p, x.ring)) || (ring.length > 2 && inside(x.p, ring)))) : undefined
    if (twin && sort.kind !== 'stop') { left['the same place twice']++; if (worthIt(t, id) && !['food', 'shop', 'service'].includes(sort.kind)) twin.find = true; continue }
    const checked = (t.check_date ?? '').match(/^\d{4}-\d{2}-\d{2}$/)?.[0] ?? '', date = [checked, (o.timestamp ?? '').slice(0, 10)].sort().at(-1)!, why = STORIES[id] ?? STORIES_BY_NAME[t.name]
    const alt = [name.replace(/^San Francisco (?=\S+ \S)/, ''), t.alt_name, t.old_name, t.short_name, t['name:en'], ...more.map((k) => t[k])].filter((x, i, all) => x && x !== name && (!more.length || all.indexOf(x) === i)).join(', ')
    out.push({ id, name, ...(alt ? { alt } : {}), ...sort, p: [Math.round(p[0] * 100) / 100, Math.round(p[1] * 100) / 100], door: null, street: '', ...(t['addr:housenumber'] && t['addr:street'] ? { address: `${t['addr:housenumber']} ${t['addr:street']}` } : {}), date, ...(worthIt(t, id) && t.name && (why || !['food', 'shop', 'service'].includes(sort.kind)) ? { find: true as const } : {}), ...(why ? { why } : {}), ring })
  }
  return { places: out, left }
}

/** Streets that can be both reached and left by bike without leaving the map: the largest group joined both ways. */
export function openStreets(g: LaneGraph, boxes: Bounds[], inset = 6): Set<number> {
  const within = (p: Vec) => onMap({ boxes }, p, inset)
  const use = g.edges.filter((e) => { if (!e.src.bikeOk) return false; for (let s = 0; s < e.line.length + 4; s += 4) for (const d of [1, -1] as Dir[]) if (!within(e.line.place(Math.min(s, e.line.length), g.rideSide(e, d)).p)) return false; return true })
  // Riding along a street one way is one state, so forbidden turns count. Turning round in the street does not.
  const ok = new Set(use.map((e) => e.id)), key = (id: number, d: Dir) => id * 2 + (d === 1 ? 0 : 1), next = new Map<number, number[]>(), back = new Map<number, number[]>(), put = (m: Map<number, number[]>, a: number, b: number) => { const l = m.get(a); if (l) l.push(b); else m.set(a, [b]) }
  for (const e of use) for (const d of [1, -1] as Dir[]) if (g.bikeMay(e, d)) {
    const n = g.end(e, d)
    for (const id of g.at[n]) { const o = g.edges[id], way: Dir = o.a === n ? 1 : -1; if (id !== e.id && ok.has(id) && g.bikeMay(o, way) && !g.banned(n, e.id, id, true)) { put(next, key(e.id, d), key(id, way)); put(back, key(id, way), key(e.id, d)) } }
  }
  const reach = (m: Map<number, number[]>, from: number) => { const seen = new Set([from]), todo = [from]; while (todo.length) for (const n of m.get(todo.pop()!) ?? []) if (!seen.has(n)) { seen.add(n); todo.push(n) } return seen }
  let best = { size: 0, to: new Set<number>(), from: new Set<number>() }
  const done = new Set<number>()
  for (const n of next.keys()) { if (done.has(n)) continue; const to = reach(next, n), from = reach(back, n), both = [...from].filter((x) => to.has(x)); for (const x of both) done.add(x); if (both.length > best.size) best = { size: both.length, to, from } }
  const either = (set: Set<number>, id: number) => set.has(key(id, 1)) || set.has(key(id, -1))
  return new Set(use.filter((e) => either(best.to, e.id) && either(best.from, e.id)).map((e) => e.id))
}
/** Gives a place the nearest spot on an open street. A park is reached at its edge, not its middle. */
export function giveDoors(places: (Place & { ring: Vec[] })[], g: LaneGraph, open: Set<number>, far = 80) {
  for (const place of places) {
    const edge = place.ring.length > 2 ? new Line([...place.ring, place.ring[0]]) : null, from = [place.p]
    if (edge) for (let s = 0; s < edge.length; s += 12) from.push(edge.place(s).p)
    const want = plainStreet(place.address?.replace(/^\S+ /, '') ?? '')
    let best: { e: Edge; s: number; d: number } | null = null
    for (const q of from) for (const e of g.near(q[0] - far, q[1] - far, q[0] + far, q[1] + far)) {
      if (!open.has(e.id) || e.inner || e.line.length - e.trimA - e.trimB < 4) continue
      // The street in the address wins over a nearer alley or side street.
      const h = e.line.nearest(q), named = want !== '' && plainStreet(e.src.name) === want, d = h.d + (q === place.p ? 0 : 5) - (named && h.d < 45 ? 30 : 0) + (!named && (place.kind === 'park' || place.kind === 'sight') && /^(trunk|primary)/.test(e.src.cls) ? 60 : 0)
      if (h.d < far && (!best || d < best.d)) best = { e, s: clamp(h.s, e.trimA + 1.5, e.line.length - e.trimB - 1.5), d }
    }
    if (!best) continue
    const q = best.e.line.place(best.s).p
    place.door = [Math.round(q[0] * 100) / 100, Math.round(q[1] * 100) / 100]; place.street = best.e.src.name
  }
}
const plainStreet = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')
