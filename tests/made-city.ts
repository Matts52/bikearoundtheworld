// Small made-up cities for tests: a list of streets becomes a city whose facts come from a map with gaps.
import type { Vec } from '../src/geo/coords.ts'
import { CITIES, type CityLaw, type CitySettings, type FactSource } from '../src/world/cities.ts'
import type { City } from '../src/world/city.ts'
import { LaneGraph } from '../src/world/graph.ts'
import { Ground } from '../src/world/ground.ts'
import type { Bikeway, PackBike, PackCity, PackEdge, PackStreets } from '../src/world/pack.ts'

export const KM = 1.609344, DEFAULT = 60
const map: FactSource = { name: 'OpenStreetMap', kind: 'map', silence: 'unknown' }
/** A city read from a map. The limit assumed where none is posted, km/h, is one number. */
const settings = (kmh: number, law?: CityLaw): CitySettings => ({ ...CITIES[1], ...(law ? { law } : {}), id: 'made-up', speed: kmh / KM, facts: { ...CITIES[1].facts, bikeways: map, speeds: map, signals: map, signs: map, ground: { name: 'made up', kind: 'model', silence: 'unknown' } } })
const type = (t: Bikeway): PackBike => ({ type: t, parkingBarrier: false, barrier: '', year: 0, disputed: false, date: '' })
export type Street = Partial<PackEdge> & { pts: Vec[]; kmh?: number; bike?: [Bikeway | null, Bikeway | null]; band?: number }
/** A city from a list of streets, joined where their ends meet. */
export function made(list: Street[], { kmh = DEFAULT, stops = [], signals = [], z = () => 0, law, more }: { law?: CityLaw; more?: Partial<CitySettings>; signals?: Vec[]; kmh?: number; stops?: [edge: number, at: Vec][]; z?: (x: number, y: number) => number } = {}): City {
  const nodes: Vec[] = [], node = (p: Vec) => { const i = nodes.findIndex((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.5); return i < 0 ? nodes.push(p) - 1 : i }, data: PackCity = { bike: {}, speed: {}, signals, stops: [], bans: [], crosswalks: [], treeShapes: {}, species: [], dates: { parkTrees: '', bikeways: '', speeds: '', stops: '', signals: '', buildings: '' } }
  const edges = list.map(({ kmh: limit, bike, band, ...s }, i): PackEdge => {
    if (limit) data.speed[i] = { mph: limit / KM, assumedDefault: false, date: '2026-12-27' }
    if (bike) data.bike[i] = { f: bike[0] && type(bike[0]), b: bike[1] && type(bike[1]) }
    if (band !== undefined) (data.grades ??= {})[i] = band
    return { a: node(s.pts[0]), b: node(s.pts.at(-1)!), way: i, name: `S${i}`, kind: 'street', cls: 'residential', fwd: 1, back: s.oneway ? 0 : 1, mid: 0, busF: 0, busB: 0, lanesKnown: true, oneway: false, bikeBack: false, bikeOk: true, bikeLeft: false, parkL: false, parkR: false, roomL: 30, roomR: 30, bridge: false, crossF: false, crossB: false, ...s }
  })
  data.stops = stops.map(([edge, at]) => ({ edge, node: node(at) }))
  const xs = nodes.map((p) => p[0]), ys = nodes.map((p) => p[1]), [w, s, e, n] = [Math.min(...xs) - 100, Math.min(...ys) - 100, Math.max(...xs) + 100, Math.max(...ys) + 100], step = Math.max(5, (e - w) / 400), nx = Math.ceil((e - w) / step) + 2, ny = Math.ceil((n - s) / step) + 2
  const heights = new Int16Array(nx * ny).map((_, k) => Math.round(z(w + (k % nx) * step, s + Math.floor(k / nx) * step) * 100)), own = { ...settings(kmh, law), ...more }, streets: PackStreets = { nodes, edges, tracks: [], areas: [], walks: [], places: [] }
  return { settings: own, info: { bounds: [w, s, e, n], boxes: [[w, s, e, n]] }, streets, data, ground: new Ground([{ z: heights, g: { x: w, y: s, step, nx, ny } }]), graph: new LaneGraph(streets, data, own) } as unknown as City
}
