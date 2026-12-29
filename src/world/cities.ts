// What differs from one city to the next and is not in its pack: the words, the law, the units, where to start.
// The id is the pack's folder. Everything saved before there was a second city belongs to HOME.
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
  /** The limit the law sets in a zone of homes, mph, and only where the zone's sign stands. The map's living streets may be such zones, and it does not say whether the sign is there. Left out: nothing is said of them. */
  zone?: { speed: number; article: string; since: string }
}
export interface Suggested { name: string; button: string; detail: (length: string) => string; stops: [number, number][]; /** Said on arrival, where the place asks for a word. */ arrive?: string }
export interface CitySettings {
  id: string; name: string
  /** Not ready to show: absent from the title screen, open from the address bar with ?city= and its id. */
  hidden?: true
  /** Said on the title and wherever the game tells how it knows, in a city nobody could check against the street. Left out: it was checked. */
  unchecked?: string
  /** Who says what, one source for each kind of fact. */
  facts: Record<FactKind, FactSource>
  /** What the signs show, and what the player sees until they choose otherwise. */
  units: 'mph' | 'km/h'
  /** The language of the street names, as in `lang`: it decides their capitals. Left out: plain capitals. */
  language?: string
  /** The colour of the line between the two directions, on streets and on two-way bike paths. Left out: yellow, as in North America. */
  centreLine?: 'white'
  /** What house fronts are drawn as, all INVENTED. Left out: painted wood and stucco with garages, as in San Francisco. */
  walls?: 'stone'
  /** ASSUMED of streets no record describes: small buildings stand wall to wall with a front door and flat roofs, not garages, bays and gables, and wires run below ground. */
  walkUps?: true
  /** What ground the map says nothing about is drawn as. `bare`: plain and dusty, which claims neither grass nor paving. Left out: rough grass, as in San Francisco. */
  bare?: true
  /** Bikeways of their own carry white edge lines, bicycles and arrows, as in dated photos. Left out: a path without marks. */
  cycleMarks?: true
  /** Between a street and a bikeway of its own close beside it lies a strip on the level of the road, not a raised sidewalk, as in a photo of 2026-06-06 (strips.ts). Left out: a sidewalk wherever there is a metre for one. */
  flushStrips?: true
  /** Said once to a rider who comes near a place where something is not known that the drawing cannot show, by longitude and latitude. */
  words?: { at: [number, number]; text: string }[]
  /** What of the drawing no source gives, said where the game tells how it knows. Left out: nothing is said. */
  drawn?: string
  /** No wooden poles, overhead wires or hydrants are invented on the smaller streets. */
  wires?: false
  /** ASSUMED where the city has no record: what the law says where nothing is posted, mph. */
  speed: number
  /** What the traffic law asks of a cyclist here that the game must follow. Left out where nobody has put it in. */
  law?: CityLaw
  /** A bikeway of its own has no light of its own at a junction with lights: riders cross while the cars they cross are held. ASSUMED, by the safety critic's ruling: the map does not say. Left out: it takes the light of the street beside it. */
  crossHeld?: true
  /** The trees in the pack include those in parks, so none are invented there. */
  allTrees: boolean
  tagline: string
  /** Said when the rider leaves the road. */
  sidewalk: string
  doors: string
  /** Suggested rides: name, what it is, and the places it goes through, as longitude and latitude. */
  ride: Suggested
  /** More of them. The key is what the address calls it. */
  more?: Record<string, Suggested>
  /** The ride behind the title, where another one looks better than the suggested one. */
  scene?: [number, number][]
  /** A bank of fog waits to the west on a clear day. */
  fogBank: boolean
  wander: { at: [number, number]; look: number; detail: string }
  /** Where the suggested ride starts, what the map covers, and two streets that cross, as said on the map. */
  start: string; covers: string; crossing: string
}
export const HOME = 'sf-wiggle'
const datasf: FactSource = { name: 'DataSF', kind: 'city record', silence: 'unlisted' }, nyc: FactSource = { name: 'NYC Open Data', kind: 'city record', silence: 'unlisted' }, usgs: FactSource = { name: 'USGS', kind: 'survey', silence: 'unknown' }, yxe: FactSource = { name: 'City of Saskatoon', kind: 'city record', silence: 'none' }, canada: FactSource = { name: 'Natural Resources Canada', kind: 'survey', date: '2021', silence: 'unknown' }
/** A map lists what its mappers saw, so what it leaves out is not known. The dates are in the pack. */
const osm: FactSource = { name: 'OpenStreetMap', kind: 'map', silence: 'unknown' }
/** Read at its source in the state's joined-up text, docs/research/07-baku-data.md. A new law may start on 1 July 2027. */
const LAW_517 = { name: 'Law on Road Traffic, No. 517-IQ', asOf: '2026-10-26' }
export const CITIES: CitySettings[] = [
  {
    id: HOME, name: 'San Francisco', units: 'mph', speed: 25, allTrees: false,
    // Downtown the buildings are the map's outlines with heights from a laser survey: the pack's sources say so.
    // The city's speed record writes 0 for its usual 25 mph (docs/research/03-san-francisco-data.md).
    facts: { ground: usgs, bikeways: datasf, speeds: { ...datasf, silence: 'unknown' }, usual: { ...datasf, silence: 'unknown' }, signals: datasf, signs: datasf, buildings: datasf, trees: datasf },
    tagline: 'Ride the real streets of San Francisco. Find your own calmer way across town.',
    sidewalk: 'In San Francisco nobody over 12 may ride on the sidewalk.', doors: 'four to five feet',
    // Duboce path by Market; the signed Wiggle uses Haight between Pierce and Scott; the Panhandle path near Lyon.
    ride: { name: 'The Wiggle', button: 'Ride the Wiggle', detail: (l) => `Market Street to the Panhandle, ${l}`, stops: [[-122.42723, 37.76935], [-122.4344, 37.772], [-122.4425, 37.773]] },
    more: { embarcadero: { name: 'The Embarcadero', button: 'Ride the Embarcadero', detail: (l) => `The bay shore from the ballpark to Pier 39, mostly on a promenade shared with people walking, ${l}`, stops: [[-122.38775, 37.7788], [-122.41, 37.8086]] } },
    scene: [[-122.43215, 37.77085], [-122.4344, 37.772], [-122.4425, 37.773]], fogBank: true, // the middle of the Wiggle
    wander: { at: [-122.4331, 37.76935], look: 0, detail: 'Start by Duboce Park, go anywhere, find places' },
    start: 'where the Wiggle does, by Market Street', covers: 'downtown, and the Mission to Ocean Beach', crossing: 'haight scott',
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
    // 25 mph unless signed since 7 November 2014: the city's own note on its list of speed limits (NYC Open Data, 5mad-ntua).
    id: 'new-york', name: 'New York', units: 'mph', speed: 25, allTrees: true, walkUps: true,
    // The city lists no traffic lights: those are the map's. What neither has is said as not listed, which proves nothing.
    facts: { ground: usgs, bikeways: nyc, speeds: { ...nyc, silence: 'unknown' }, usual: { ...nyc, silence: 'unknown' }, signals: { ...osm, silence: 'unlisted' }, signs: nyc, buildings: nyc, trees: nyc },
    tagline: 'Ride the real streets of New York. Find your own calmer way over the East River.',
    // Administrative Code 19-176 and traffic rule 34 RCNY 4-07(c): not on sidewalks unless a sign allows it; riders of 12 and under on small wheels are exempt. From memory: both sites refused to be read, so somebody has to check it.
    sidewalk: 'In New York nobody over 12 may ride on the sidewalk, unless a sign allows it.', doors: 'four to five feet',
    // Chrystie Street by Sara D. Roosevelt Park; the foot of the Manhattan Bridge path at Jay and Sands; the water at Dumbo.
    ride: { name: 'Over the East River', button: 'Ride over the Manhattan Bridge', detail: (l) => `Chrystie Street to the water in Dumbo, ${l}`, stops: [[-73.99335, 40.71985], [-73.98665, 40.69965], [-73.9897, 40.70345]] },
    fogBank: false,
    wander: { at: [-73.99335, 40.71985], look: 250, detail: 'Start by Sara D. Roosevelt Park, go anywhere, find places' },
    start: 'on Chrystie Street, on the way to the Manhattan Bridge', covers: 'the Lower East Side, the East Village, Dumbo and Williamsburg, with the three bridges between them', crossing: 'bedford grand',
  },
  {
    // 60 km/h in a town where nothing is posted: Article 50, part II, point 1. A new law may make it 50.
    id: 'baku', name: 'Baku', language: 'az', units: 'km/h', speed: 60 / 1.609344, allTrees: true,
    // White on the two-way bikeway of Əziz Əliyev Street in a photo of 2025-03-14. ASSUMED for the line between cars going opposite ways: no photo seen, and the law's rule not read.
    // Stone fronts: docs/research/07-baku-photos.md, Buildings. No wires: none in the few photos looked at, which is no proof.
    centreLine: 'white', walls: 'stone', bare: true, cycleMarks: true, wires: false, crossHeld: true, flushStrips: true,
    words: [{ at: [49.835007, 40.368532], text: 'This gate of the Old City stands open here, but it may be shut: neither the map nor the photos say.' }],
    drawn: 'Building heights come mostly from floors or neighbours: the map gives few. The heights and thickness of the Old City walls, the low wall beside the Maiden Tower, lane arrows and centre lines are our own drawing, not a record. Most trees stand where a satellite saw green in July 2026: their exact places, kinds and sizes are ours. Green paint is drawn only where a photo shows it. The striped ground between a street and the bikeway beside it is seen in one photo and ours elsewhere. The small north gate of the Old City stands open here; a photo of 2026 does not show whether it is shut.',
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
      // Signs 5.51 and 5.52 mark the zone (Article 1, point 50). A street of homes without them has the town's limit.
      zone: { speed: 20 / 1.609344, article: 'Article 50, part II, point 1', since: '2010-07-02' },
    },
    tagline: 'Ride the real streets of Baku, as far as the map knows them. Find your own lower-stress way to the Caspian.',
    // Articles 1 (points 16 and 36) and 46. The room for doors is ASSUMED: the law gives none.
    sidewalk: 'In Baku the law gives no permission to ride on the sidewalk. Pushing the bike, you count as a person on foot.', doors: 'about a metre and a half',
    // The harbour by the ferry terminal, the cycleway of the seafront park, over Neftçilər Avenue at the lights, and the painted bikeway of Əziz Əliyev Street, which is closed to cars, to the Old City. It ends where that street does: above, cars turn in a loop. Not from the station: that way has Bülbül Avenue, which is Busy. docs/design/baku-safety-ruling.md, Amendment 3.
    // The water is within 40 m on the first 186 m only, and is a harbour basin there. After that it is 155 m off or more, beyond the lawns: no words here may promise the sea along the way.
    ride: { name: 'From the harbour to the Old City', button: 'Ride to the Old City', detail: (l) => `The water by the ferry terminal, the seafront park and the Old City, ${l}`, stops: [[49.85797, 40.3729], [49.84331, 40.36931], [49.83636, 40.36883]], arrive: 'The Old City. The map says no bikes on the lane through the wall: get off and push' },
    scene: [[49.8417, 40.36877], [49.83491, 40.36915]], fogBank: false,
    wander: { at: [49.84331, 40.36931], look: -149, detail: 'Start in the seafront park, go anywhere, find places' },
    start: 'by the water, at the ferry terminal', covers: 'the centre, from 28 May station to the Old City and the Flame Towers', crossing: 'nizami azerbaycan',
  },
]
/** The cities to offer: all but the hidden ones, and the one that is open. */
export const listed = (open?: string) => CITIES.filter((c) => !c.hidden || c.id === open)
export const cityOf = (id: string) => CITIES.find((c) => c.id === id) ?? CITIES[0]
const KM = 1.609344
/** A speed limit as its sign shows it. */
export const posted = (mph: number, units: CitySettings['units']) => (units === 'mph' ? `${mph} mph` : `${Math.round(mph * KM)} km/h`)
