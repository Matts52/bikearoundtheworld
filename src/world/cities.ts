// What differs from one city to the next and is not in its pack: the words, the law, the units, where to start.
// The id is the pack's folder. Everything saved before there was a second city belongs to HOME.
import { SEA } from './ground.ts'

/** What a fact can be about. `usual`: the limit where none is posted. `signs`: who must stop or yield. */
export type FactKind = 'ground' | 'bikeways' | 'speeds' | 'usual' | 'signals' | 'signs' | 'buildings' | 'trees'
/** What it means that a source says nothing about a place. `none`: it lists every place, so there is none. `unlisted`: none is listed, which is said and proves nothing. `unknown`: nobody knows, and the game says so. */
export type Silence = 'none' | 'unlisted' | 'unknown'
export interface FactSource {
  /** As the player reads it. */
  name: string
  kind: 'city record' | 'map' | 'survey' | 'law' | 'model'
  /** Left out where the pack knows it: ask `sourceOf` in evidence.ts. */
  date?: string
  silence: Silence
}
/** A rule of the traffic law that changes a route or its words. A city without the rule leaves it out, and the game does what it did before there were any.
 * `pushLeft`: no left turn and no U-turn from the saddle on a street with two or more lanes your way. `useBikeway`: where a bikeway runs beside a street, bikes may not use the street.
 * `againstByBikeway`: bikes go against a one-way street only on a bikeway that runs that way. `rightFirst`: where no sign stands, traffic from the right goes first. `busLanesClosed`: no bikes in bus lanes.
 * `bikewayYields`: where a bikeway crosses a road away from a junction and nothing directs the traffic, the rider gives way to everyone on it. */
export type LawRule = 'pushLeft' | 'useBikeway' | 'againstByBikeway' | 'rightFirst' | 'busLanesClosed' | 'bikewayYields'
export interface CityLaw {
  /** As the player reads it. */
  name: string
  /** The text was read as it stood on this day, like 2026-10-26. The game has no clock for this: a new law is a new day here, and rules added, changed or taken out below. */
  asOf: string
  /** Each rule with its article, and since when it holds in these words. */
  rules: Partial<Record<LawRule, { article: string; since: string }>>
}
export interface CitySettings {
  id: string; name: string
  /** Not ready to show: absent from the title screen, open from the address bar with ?city= and its id. */
  hidden?: true
  /** Said on the title and wherever the game tells how it knows, in a city nobody could check against the street. Left out: it was checked. */
  unchecked?: string
  /** Who says what, one source for each kind of fact. */
  facts: Record<FactKind, FactSource>
  /** Where no source draws the shore: ground lower than this, metres, is the sea. A mapped shore is in the pack and goes first. */
  sea?: { below: number }
  /** What the signs show, and what the player sees until they choose otherwise. */
  units: 'mph' | 'km/h'
  /** The language of the street names, as in `lang`: it decides their capitals. Left out: plain capitals. */
  language?: string
  /** The colour of the line between the two directions, on streets and on two-way bike paths. Left out: yellow, as in North America. */
  centreLine?: 'white'
  /** What house fronts are drawn as, all INVENTED. Left out: painted wood and stucco with garages, as in San Francisco. */
  walls?: 'stone'
  /** What ground the map says nothing about is drawn as. `bare`: plain and dusty, which claims neither grass nor paving. Left out: rough grass, as in San Francisco. */
  bare?: true
  /** Bikeways of their own carry white edge lines, bicycles and arrows, as in dated photos. Left out: a path without marks. */
  cycleMarks?: true
  /** What of the drawing no source gives, said where the game tells how it knows. Left out: nothing is said. */
  drawn?: string
  /** No wooden poles or overhead wires are invented on the smaller streets. */
  wires?: false
  /** ASSUMED where the city has no record: what the law says where nothing is posted, mph. */
  speed: number
  /** What the traffic law asks of a cyclist here that the game must follow. Left out where nobody has put it in. */
  law?: CityLaw
  /** The trees in the pack include those in parks, so none are invented there. */
  allTrees: boolean
  tagline: string
  /** Said when the rider leaves the road. */
  sidewalk: string
  doors: string
  /** Suggested rides: name, what it is, and the places it goes through, as longitude and latitude. */
  ride: { name: string; button: string; detail: (length: string) => string; stops: [number, number][]; /** Said on arrival, where the place asks for a word. */ arrive?: string }
  /** The ride behind the title, where another one looks better than the suggested one. */
  scene?: [number, number][]
  /** A bank of fog waits to the west on a clear day. */
  fogBank: boolean
  wander: { at: [number, number]; look: number; detail: string }
  /** Where the suggested ride starts, what the map covers, and two streets that cross, as said on the map. */
  start: string; covers: string; crossing: string
}
export const HOME = 'sf-wiggle'
const datasf: FactSource = { name: 'DataSF', kind: 'city record', silence: 'unlisted' }, yxe: FactSource = { name: 'City of Saskatoon', kind: 'city record', silence: 'none' }, canada: FactSource = { name: 'Natural Resources Canada', kind: 'survey', date: '2021', silence: 'unknown' }
/** A map lists what its mappers saw, so what it leaves out is not known. The dates are in the pack. */
const osm: FactSource = { name: 'OpenStreetMap', kind: 'map', silence: 'unknown' }
/** Read at its source in the state's joined-up text, docs/research/07-baku-data.md. A new law may start on 1 July 2027. */
const LAW_517 = { name: 'Law on Road Traffic, No. 517-IQ', asOf: '2026-10-26' }
export const CITIES: CitySettings[] = [
  {
    id: HOME, name: 'San Francisco', units: 'mph', speed: 25, allTrees: false, sea: { below: SEA },
    // The city's speed record writes 0 for its usual 25 mph (docs/research/03-san-francisco-data.md).
    facts: { ground: { name: 'USGS', kind: 'survey', silence: 'unknown' }, bikeways: datasf, speeds: { ...datasf, silence: 'unknown' }, usual: { ...datasf, silence: 'unknown' }, signals: datasf, signs: datasf, buildings: datasf, trees: datasf },
    tagline: 'Ride the real streets of San Francisco. Find your own calmer way across town.',
    sidewalk: 'In San Francisco nobody over 12 may ride on the sidewalk.', doors: 'four to five feet',
    // Duboce path by Market; the signed Wiggle uses Haight between Pierce and Scott; the Panhandle path near Lyon.
    ride: { name: 'The Wiggle', button: 'Ride the Wiggle', detail: (l) => `Market Street to the Panhandle, ${l}`, stops: [[-122.42723, 37.76935], [-122.4344, 37.772], [-122.4425, 37.773]] },
    scene: [[-122.43215, 37.77085], [-122.4344, 37.772], [-122.4425, 37.773]], fogBank: true, // the middle of the Wiggle
    wander: { at: [-122.4331, 37.76935], look: 0, detail: 'Start by Duboce Park, go anywhere, find places' },
    start: 'where the Wiggle does, by Market Street', covers: 'the Mission to Ocean Beach, and leaves out downtown', crossing: 'haight scott',
  },
  {
    // 50 km/h where nothing else is posted: City of Saskatoon, residential speed limit review, June 2021. No record needs it today, except where the map and the city differ.
    id: 'saskatoon', name: 'Saskatoon', units: 'km/h', speed: 50 / 1.609344, allTrees: true,
    // A building neither survey has a height for is drawn one storey high: the pack does not say which ones.
    facts: { ground: canada, bikeways: { name: 'OpenStreetMap', kind: 'map', silence: 'unlisted' }, speeds: { ...yxe, silence: 'unknown' }, usual: { name: 'City of Saskatoon, residential speed limit review', kind: 'city record', date: '2021-06', silence: 'unknown' }, signals: yxe, signs: yxe, buildings: { ...canada, date: '2021, towers 2019' }, trees: { ...canada, silence: 'unlisted' } },
    tagline: 'Ride the real streets of Saskatoon. Find your own calmer way across the river.',
    // Bicycle Bylaw 9705 (2020), sections on sidewalks and bridges.
    sidewalk: 'In Saskatoon nobody over 13 may ride on the sidewalk, unless it is signed as a shared path or crosses a bridge.', doors: 'about a metre and a half',
    // The Meewasin Trail below the Bessborough; Five Corners, where Broadway starts.
    ride: { name: 'Over the river', button: 'Ride over the river', detail: (l) => `The riverbank trail and the Broadway Bridge to Five Corners, ${l}`, stops: [[-106.65737, 52.12594], [-106.6564, 52.1199]] },
    fogBank: false,
    wander: { at: [-106.65737, 52.12594], look: 50, detail: 'Start by the river downtown, go anywhere, find places' },
    start: 'by the river, below the Bessborough', covers: 'downtown, the river and the streets around Broadway', crossing: 'broadway main',
  },
  {
    // 60 km/h in a town where nothing is posted: Article 50, part II, point 1. A new law may make it 50.
    id: 'baku', name: 'Baku', hidden: true, language: 'az', units: 'km/h', speed: 60 / 1.609344, allTrees: true,
    // White on the two-way bikeway of Əziz Əliyev Street in a photo of 2025-03-14. ASSUMED for the line between cars going opposite ways: no photo seen, and the law's rule not read.
    // Stone fronts: docs/research/07-baku-photos.md, Buildings. No wires: none in the few photos looked at, which is no proof.
    centreLine: 'white', walls: 'stone', bare: true, cycleMarks: true, wires: false,
    drawn: 'Building heights come mostly from floors or neighbours: the map gives few. The heights and thickness of the Old City walls, the low wall beside the Maiden Tower, lane arrows, centre lines and green paint are our own drawing, not a record.',
    unchecked: 'Not checked on the street. Baku here is what the map says; almost none of it could be compared with recent photos. Do not plan a real ride on it alone.',
    // No record of the city's may be used, and there is no survey of the ground (docs/adr/0004-cities-without-official-records.md).
    facts: { ground: { name: 'Copernicus GLO-30', kind: 'model', date: '2011 to 2015', silence: 'unknown' }, bikeways: osm, speeds: osm, usual: { name: LAW_517.name, kind: 'law', date: LAW_517.asOf, silence: 'unknown' }, signals: osm, signs: osm, buildings: osm, trees: osm },
    law: {
      ...LAW_517, rules: {
        pushLeft: { article: 'Article 46, part II, point 4', since: '1998' },
        useBikeway: { article: 'Article 46, part II, point 3', since: '2024-07-24' },
        // Our reading: the law has no sentence about it, but its "no entry" sign spares only public transport.
        againstByBikeway: { article: 'Article 64, part V, point 1', since: '1998' },
        rightFirst: { article: 'Article 77, part III', since: '1998' },
        busLanesClosed: { article: 'Article 48, part IV', since: '1998' },
        // Law 307-VIIQD of 2025-12-09 took mopeds out of it. Nothing marks a later change for bicycles, so 1998 is our reading, as for `pushLeft`.
        bikewayYields: { article: 'Article 46, part III', since: '1998' },
      },
    },
    tagline: 'Ride the real streets of Baku, as far as the map knows them. Find your own lower-stress way to the Caspian.',
    // Articles 1 (points 16 and 36) and 46. The room for doors is ASSUMED: the law gives none.
    sidewalk: 'In Baku the law gives no permission to ride on the sidewalk. Pushing the bike, you count as a person on foot.', doors: 'about a metre and a half',
    // The seafront from near Azadlıq Avenue, over Neftçilər Avenue at the lights, and the painted bikeway of Əziz Əliyev Street, which is closed to cars, to the Old City. It ends where that street does: above, cars turn in a loop. Not from the station: that way has Bülbül Avenue, which is Busy. docs/design/baku-safety-ruling.md, Amendment 3.
    ride: { name: 'The sea and the Old City', button: 'Ride to the Old City', detail: (l) => `The seafront from near Azadlıq Avenue to the Old City, ${l}`, stops: [[49.85062, 40.37161], [49.84331, 40.36931], [49.83636, 40.36883]], arrive: 'The Old City. The map says no bikes on the lane through the wall: get off and push' },
    scene: [[49.8417, 40.36877], [49.83491, 40.36915]], fogBank: false,
    wander: { at: [49.84331, 40.36931], look: -149, detail: 'Start by the Caspian, go anywhere, find places' },
    start: 'on the seafront, near Azadlıq Avenue', covers: 'the centre, from 28 May station to the Old City and the Flame Towers', crossing: 'nizami azerbaycan',
  },
]
/** The cities to offer: all but the hidden ones, and the one that is open. */
export const listed = (open?: string) => CITIES.filter((c) => !c.hidden || c.id === open)
export const cityOf = (id: string) => CITIES.find((c) => c.id === id) ?? CITIES[0]
const KM = 1.609344
/** A speed limit as its sign shows it. */
export const posted = (mph: number, units: CitySettings['units']) => (units === 'mph' ? `${mph} mph` : `${Math.round(mph * KM)} km/h`)
