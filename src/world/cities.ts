// What differs from one city to the next and is not in its pack: the words, the law, the units, where to start.
// The id is the pack's folder. Everything saved before there was a second city belongs to HOME.
export interface Suggested { name: string; button: string; detail: (length: string) => string; stops: [number, number][] }
export interface CitySettings {
  id: string; name: string
  /** What the signs show, and what the player sees until they choose otherwise. */
  units: 'mph' | 'km/h'
  /** ASSUMED where the city has no record: what the law says where nothing is posted, mph. */
  speed: number
  /** Whose records these are, as named beside each fact. */
  records: string; ground: string
  /** Who maps the bikeways: the city's own record, or the map. */
  bikeways: 'city' | 'map'
  /** Who lists the traffic lights, where it is not the city. */
  signals?: 'map'
  /** ASSUMED of streets no record describes: small buildings stand wall to wall with a front door and flat roofs, not garages, bays and gables, and wires run below ground. */
  walkUps?: true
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
export const CITIES: CitySettings[] = [
  {
    id: HOME, name: 'San Francisco', units: 'mph', speed: 25, records: 'DataSF', ground: 'USGS', bikeways: 'city', allTrees: false,
    tagline: 'Ride the real streets of San Francisco. Find your own calmer way across town.',
    sidewalk: 'In San Francisco nobody over 12 may ride on the sidewalk.', doors: 'four to five feet',
    // Duboce path by Market; the signed Wiggle uses Haight between Pierce and Scott; the Panhandle path near Lyon.
    ride: { name: 'The Wiggle', button: 'Ride the Wiggle', detail: (l) => `Market Street to the Panhandle, ${l}`, stops: [[-122.42723, 37.76935], [-122.4344, 37.772], [-122.4425, 37.773]] },
    more: { embarcadero: { name: 'The Embarcadero', button: 'Ride the Embarcadero', detail: (l) => `The bay shore from the ballpark to Fisherman's Wharf, mostly on a promenade shared with people walking, ${l}`, stops: [[-122.38775, 37.7788], [-122.4078, 37.8077], [-122.4147, 37.8083]] } },
    scene: [[-122.43215, 37.77085], [-122.4344, 37.772], [-122.4425, 37.773]], fogBank: true, // the middle of the Wiggle
    wander: { at: [-122.4331, 37.76935], look: 0, detail: 'Start by Duboce Park, go anywhere, find places' },
    start: 'where the Wiggle does, by Market Street', covers: 'downtown, and the Mission to Ocean Beach', crossing: 'haight scott',
  },
  {
    // 50 km/h where nothing else is posted: City of Saskatoon, residential speed limit review, June 2021. No record needs it today, except where the map and the city differ.
    id: 'saskatoon', name: 'Saskatoon', units: 'km/h', speed: 50 / 1.609344, records: 'City of Saskatoon', ground: 'Natural Resources Canada', bikeways: 'map', allTrees: true,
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
    id: 'new-york', name: 'New York', units: 'mph', speed: 25, records: 'NYC Open Data', ground: 'USGS', bikeways: 'city', signals: 'map', walkUps: true, allTrees: true,
    tagline: 'Ride the real streets of New York. Find your own calmer way over the East River.',
    // Administrative Code 19-176 and traffic rule 34 RCNY 4-07(c): not on sidewalks unless a sign allows it; riders of 12 and under on small wheels are exempt. From memory: both sites refused to be read, so somebody has to check it.
    sidewalk: 'In New York nobody over 12 may ride on the sidewalk, unless a sign allows it.', doors: 'four to five feet',
    // Chrystie Street by Sara D. Roosevelt Park; the foot of the Manhattan Bridge path at Jay and Sands; the water at Dumbo.
    ride: { name: 'Over the East River', button: 'Ride over the Manhattan Bridge', detail: (l) => `Chrystie Street to the water in Dumbo, ${l}`, stops: [[-73.99335, 40.71985], [-73.98665, 40.69965], [-73.9897, 40.70345]] },
    fogBank: false,
    wander: { at: [-73.99335, 40.71985], look: 250, detail: 'Start by Sara D. Roosevelt Park, go anywhere, find places' },
    start: 'on Chrystie Street, on the way to the Manhattan Bridge', covers: 'the Lower East Side, the East Village, Dumbo and Williamsburg, with the three bridges between them', crossing: 'bedford grand',
  },
]
export const cityOf = (id: string) => CITIES.find((c) => c.id === id) ?? CITIES[0]
const KM = 1.609344
/** A speed limit as its sign shows it. */
export const posted = (mph: number, units: CitySettings['units']) => (units === 'mph' ? `${mph} mph` : `${Math.round(mph * KM)} km/h`)
