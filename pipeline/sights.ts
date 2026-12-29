// Sights with a model of their own (src/render/sights-*.ts): which building of the pack each one is. Outlines and heights are the records' own; only the names and the points that find them are written here.
import type { Vec } from '../src/geo/coords.ts'
import { area, inside } from '../src/geo/polyline.ts'
import type { Landmark } from '../src/world/pack.ts'
import type { Building } from './frame.ts'

/** `at`: a point inside it, longitude and latitude. */
interface Sight { id: string; name: string; at: [number, number]; /** A point in a part that the record keeps as a building beside it. */ leg?: [number, number]; /** Points in the other buildings that belong to it. */ parts?: [number, number][]; /** Cranes stood over it when it was surveyed, so its highest point is not a roof. */ cranes?: true }
const SIGHTS: Record<string, Sight[]> = {
  'sf-wiggle': [
    { id: 'transamerica', name: 'Transamerica Pyramid', at: [-122.40278, 37.79519] }, { id: 'coit', name: 'Coit Tower', at: [-122.40582, 37.80237] }, { id: 'salesforce', name: 'Salesforce Tower', at: [-122.39690, 37.78980] },
    { id: 'ferry', name: 'Ferry Building', at: [-122.39355, 37.79555] }, { id: 'city-hall', name: 'San Francisco City Hall', at: [-122.41924, 37.77926] }, { id: 'sutro', name: 'Sutro Tower', at: [-122.45283, 37.75524], leg: [-122.45263, 37.75505] },
    { id: 'st-mary', name: 'Cathedral of Saint Mary of the Assumption', at: [-122.42540, 37.78427] }, { id: 'conservatory', name: 'Conservatory of Flowers', at: [-122.46012, 37.77260] },
    { id: '710 Steiner', name: '710 Steiner', at: [-122.43269, 37.77607] }, { id: '712 Steiner', name: '712 Steiner', at: [-122.43274, 37.77614] }, { id: '714 Steiner', name: '714 Steiner', at: [-122.43274, 37.77620] }, { id: '716 Steiner', name: '716 Steiner', at: [-122.43275, 37.77626] },
    { id: '718 Steiner', name: '718 Steiner', at: [-122.43278, 37.77632] }, { id: '720 Steiner', name: '720 Steiner', at: [-122.43280, 37.77639] }, { id: '722 Steiner', name: '722 Steiner', at: [-122.43278, 37.77648] },
    { id: 'Castro Theatre', name: 'Castro Theatre', at: [-122.43482, 37.76202] }, { id: 'Old Mission Dolores', name: 'Old Mission Dolores', at: [-122.42670, 37.76420] }, { id: 'Mission Dolores Basilica', name: 'Mission Dolores Basilica', at: [-122.42670, 37.76439] },
  ],
  'new-york': [
    { id: 'woolworth', name: 'Woolworth Building', at: [-74.00805, 40.71245] }, { id: 'spruce', name: '8 Spruce Street', at: [-74.00555, 40.71085] }, { id: 'arch', name: 'Washington Square Arch', at: [-73.99710, 40.73125] }, { id: 'ny-city-hall', name: 'New York City Hall', at: [-74.00590, 40.71275] },
    { id: 'municipal', name: 'Manhattan Municipal Building', at: [-74.00356, 40.71292] }, { id: 'clocktower', name: 'Clocktower Building', at: [-73.99021, 40.70352] }, { id: 'empire-stores', name: 'Empire Stores', at: [-73.99165, 40.70362] },
    { id: 'domino', name: 'Domino Sugar Refinery', at: [-73.96737, 40.71432] }, { id: 'savings-bank-dome', name: 'Williamsburgh Savings Bank Building', at: [-73.96241, 40.71026] },
    { id: 'eldridge', name: 'Eldridge Street Synagogue', at: [-73.99350, 40.71475] }, { id: 'jarmulowsky', name: 'Jarmulowsky Bank Building', at: [-73.99219, 40.71477] }, { id: 'grace', name: 'Grace Church', at: [-73.99088, 40.73196] },
    { id: 'cooper', name: 'Cooper Union Foundation Building', at: [-73.99045, 40.72946] }, { id: 'condict', name: 'Bayard-Condict Building', at: [-73.99501, 40.72634] }, { id: 'police', name: 'Old Police Headquarters', at: [-73.99813, 40.71987] },
  ],
  saskatoon: [
    { id: 'bessborough', name: 'Delta Bessborough', at: [-106.65896, 52.12610] },
    { id: 'nutrien', name: 'Nutrien Tower', at: [-106.66558, 52.12362], cranes: true }, { id: 'river-landing-east', name: 'River Landing East Tower', at: [-106.66468, 52.12327], cranes: true },
  ],
  // Named as the map names them, so that the player's choice of names finds the English ones (streets.names).
  baku: [
    { id: 'government-house', name: 'Hökumət Evi', at: [49.85210, 40.37384] }, { id: 'carpet-museum', name: 'Azərbaycan Xalçası Muzeyi', at: [49.83505, 40.35991] },
    // The palace, the tomb of the family, the Shah mosque, the Divankhana with its court, and the tomb of Seyid Yahya Bakuvi.
    { id: 'shirvanshahs', name: 'Şirvanşahlar Sarayı Bakı', at: [49.83350, 40.36622], parts: [[49.83285, 40.36620], [49.83301, 40.36608], [49.83315, 40.36654], [49.83329, 40.36643], [49.83353, 40.36587]] },
    { id: 'juma', name: 'Cümə Məscidi', at: [49.83565, 40.36540] }, { id: 'ismailiyya', name: 'Ismailiyya Palace', at: [49.83378, 40.36849] }, { id: 'philharmonic', name: 'Azərbaycan Dövlət Filarmoniyası', at: [49.83168, 40.36406] },
    { id: 'taza-pir', name: 'Təzəpir Məscidi', at: [49.82868, 40.37211] }, { id: 'puppet', name: 'Azərbaycan Dövlət Kukla Teatrı', at: [49.83912, 40.36702] }, { id: 'four-seasons', name: 'Four Seasons', at: [49.83492, 40.36337] }, { id: 'hilton', name: 'Hilton', at: [49.84951, 40.37232] },
  ],
}
/** Beyond New York's riding area, seen from its streets and bridges. */
export const BEYOND: Sight[] = [
  { id: 'one-wtc', name: 'One World Trade Center', at: [-74.01335, 40.71295] }, { id: 'empire-state', name: 'Empire State Building', at: [-73.98566, 40.74844] }, { id: 'chrysler', name: 'Chrysler Building', at: [-73.97535, 40.75160] },
  { id: 'liberty', name: 'Statue of Liberty', at: [-74.04450, 40.68925] }, { id: 'savings-bank', name: 'Williamsburgh Savings Bank Tower', at: [-73.97760, 40.68550] },
  { id: 'vanderbilt', name: 'One Vanderbilt', at: [-73.97860, 40.75300] }, { id: 'park-432', name: '432 Park Avenue', at: [-73.97185, 40.76165] },
]
const half = (l: number[]) => Math.round(l.sort((a, b) => a - b)[l.length >> 1] * 100) / 100
/** The middle one of the middles, so that a lone mast at the edge does not count. */
const middle = (rings: Vec[][]): Vec => { const at = rings.map((r): Vec => [0, 1].map((k) => (Math.min(...r.map((p) => p[k])) + Math.max(...r.map((p) => p[k]))) / 2) as Vec); return [half(at.map((p) => p[0])), half(at.map((p) => p[1]))] }
/** `kept` are the buildings of the pack, in the order of their numbers. `peak`: how high the highest point inside an outline is, where a survey can say. */
export function sightsOf(city: string, kept: Omit<Building, 'holes'>[], pt: (p: number[]) => Vec, peak?: (ring: Vec[]) => number): Landmark[] {
  return (SIGHTS[city] ?? []).map(({ id, name, at, leg, parts = [], cranes }): Landmark => {
    // A record may hold one sight as several outlines, one inside the other: the largest is it, the rest are parts.
    const all = [at, ...(leg ? [leg] : []), ...parts].map(pt), found = kept.flatMap((b, building) => (all.some((p) => inside(p, b.ring)) ? [{ building, pts: b.ring }] : [])).sort((a, b) => Math.abs(area(b.pts)) - Math.abs(area(a.pts))); if (!found.length) throw new Error(`no building stands where ${name} should be`)
    const b = kept[found[0].building], top = (cranes ? undefined : peak?.(b.ring)) ?? Math.max(b.h, ...(b.tiers ?? []).map((t) => t.h)), also = found.slice(1)
    return { id, name, kind: 'building', ...found[0], h: b.h, ...(b.how ? { how: b.how } : {}), ...(top > b.h ? { top } : {}), ...(b.tiers?.length ? { hub: middle(b.tiers.map((t) => t.ring)) } : {}), ...(also.length ? { also } : {}) }
  })
}
/** Those beyond the riding area, from the city's list of footprints. */
export function beyond(rows: { height_roof: string; the_geom: { coordinates: number[][][][] } }[], pt: (p: number[]) => Vec): Landmark[] {
  return BEYOND.map(({ id, name, at }): Landmark => {
    const p = pt(at), hit = rows.flatMap((r) => r.the_geom.coordinates.map((poly) => ({ pts: poly[0].slice(0, -1).map(pt), h: Number(r.height_roof) * 0.3048 }))).filter((b) => inside(p, b.pts)).sort((a, b) => b.h - a.h)[0]
    if (!hit) throw new Error(`the footprints no longer have ${name}`)
    return { id, name, kind: 'building', pts: hit.pts.map(([x, y]): Vec => [Math.round(x * 100) / 100, Math.round(y * 100) / 100]), h: Math.round(hit.h * 100) / 100 }
  })
}
/** The arch and colonnade at the foot of the Manhattan Bridge are no building to the city, so their outline and height are the map's. */
export function onMap(things: { id: number; tags?: Record<string, string>; geometry?: { lon: number; lat: number }[] }[], pt: (p: number[]) => Vec): Landmark[] {
  const o = things.find((t) => t.id === 278241774); if (!o?.geometry || !Number(o.tags?.height)) throw new Error('the map no longer has the arch of the Manhattan Bridge')
  return [{ id: 'bridge-arch', name: o.tags!.name, kind: 'building', pts: o.geometry.slice(0, -1).map((p): Vec => pt([p.lon, p.lat]).map((v) => Math.round(v * 100) / 100) as Vec), h: Number(o.tags!.height), how: 'mapped' }]
}
