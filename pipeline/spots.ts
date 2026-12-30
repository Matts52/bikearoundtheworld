// Neighbourhoods and famous places to fly to. Chosen by hand; where each one is, is asked of the map: a street, and the street it crosses there or a place it passes.
// A name that the map does not have at that place stops nothing: it is left out, and the report says so.
import { angleDiff, dist } from '../src/geo/polyline.ts'
import type { Vec } from '../src/geo/coords.ts'
import type { Dir, Edge, LaneGraph } from '../src/world/graph.ts'
import type { PackStreets } from '../src/world/pack.ts'

type Spot = NonNullable<PackStreets['spots']>[number]
/** Name; how far off its name can be read, 1 the farthest; the street one lands on, empty where the map gives it no name; the street it crosses there, or a longitude and latitude it passes; and which way to look, degrees from north, as on a compass. */
type Wanted = [name: string, rank: 1 | 2 | 3, on: string, at: string | [number, number], look: number]
const UP = 29, DOWN = 209, EAST = 119 // the streets of Manhattan
export const SPOTS: Record<string, Wanted[]> = {
  'new-york': [
    ['East Village', 1, '2nd Avenue', 'Saint Marks Place', DOWN], ['Lower East Side', 1, 'Orchard Street', 'Broome Street', UP], ['Chinatown', 1, 'Mott Street', 'Canal Street', DOWN], ['SoHo', 1, 'Greene Street', 'Spring Street', UP],
    ['Washington Square', 2, '5th Avenue', 'Washington Mews', DOWN], ['Tompkins Square', 3, 'Avenue A', 'Saint Marks Place', DOWN], ['Alphabet City', 3, 'Avenue C', 'East 7th Street', UP], ['Little Italy', 2, 'Mulberry Street', 'Grand Street', UP],
    ['Nolita', 3, 'Elizabeth Street', 'Prince Street', UP], ['NoHo', 3, 'Bond Street', 'Lafayette Street', EAST], ['TriBeCa', 2, 'Franklin Street', 'Church Street', EAST], ['City Hall', 2, 'Centre Street', 'Chambers Street', DOWN],
    ['Brooklyn Bridge', 1, 'Brooklyn Bridge Bicycle Path', [-73.9955, 40.7050], 315], ['Manhattan Bridge', 2, 'Manhattan Bridge', [-73.9905, 40.7075], 330], ['Williamsburg Bridge', 2, 'Williamsburg Bridge', [-73.9725, 40.7137], 290],
    ['Dumbo', 1, 'Washington Street', 'Water Street', 345], ['Brooklyn Heights', 2, 'Hicks Street', 'Cranberry Street', 25], ['Vinegar Hill', 3, 'Water Street', 'Hudson Avenue', 270],
    ['Williamsburg', 1, 'Bedford Avenue', 'North 7th Street', 39], ['South Williamsburg', 3, 'Lee Avenue', 'Ross Street', 140], ['Domino Park', 3, 'Kent Avenue', 'South 2nd Street', 200],
  ],
  'sf-wiggle': [
    ['The Mission', 1, 'Valencia Street', '18th Street', 355], ['Mission Dolores', 2, 'Dolores Street', '18th Street', 175], ['The Castro', 1, 'Castro Street', [-122.4352, 37.7618], 175], ['Noe Valley', 2, '24th Street', 'Noe Street', 265],
    ['Haight-Ashbury', 1, 'Haight Street', 'Ashbury Street', 265], ['The Wiggle', 2, 'Steiner Street', 'Waller Street', 355], ['Alamo Square', 2, 'Steiner Street', 'Hayes Street', 175], ['Hayes Valley', 3, 'Octavia Boulevard', 'Fell Street', 175],
    ['Golden Gate Park', 1, 'John F. Kennedy Promenade', [-122.4600, 37.7715], 281], ['Inner Sunset', 2, 'Irving Street', '9th Avenue', 265], ['Outer Sunset', 2, 'Judah Street', '45th Avenue', 265], ['Ocean Beach', 1, 'Great Highway', [-122.5102, 37.7680], 350], ['Twin Peaks', 2, 'Twin Peaks Boulevard', [-122.4470, 37.7545], 45],
    ['Civic Center', 2, 'Grove Street', 'Polk Street', 265], ['Union Square', 1, 'Geary Street', 'Stockton Street', 265], ['Chinatown', 1, 'Grant Avenue', 'Sacramento Street', 350], ['North Beach', 1, 'Columbus Avenue', 'Green Street', 140], ['Nob Hill', 2, 'California Street', 'Mason Street', 80], ['Lombard Street', 2, 'Lombard Street', [-122.4193, 37.8021], 80],
    ["Fisherman's Wharf", 1, 'Jefferson Street', 'Taylor Street', 265], ['Ferry Building', 1, 'Market Street', 'Drumm Street', 45], ['Financial District', 2, 'Montgomery Street', 'California Street', 170], ['The ballpark', 2, '2nd Street', 'Townsend Street', 135], ['Mission Bay', 3, '4th Street', 'Mission Rock Street', 350],
  ],
  saskatoon: [
    ['Broadway', 1, 'Broadway Avenue', 'Main Street', 340], ['Five Corners', 3, 'Broadway Avenue', '12th Street East', 160], ['Nutana', 2, 'Temperance Street', [-106.6506, 52.1232], 206], ['Downtown', 1, '21st Street East', '2nd Avenue South', 130], ['The Bessborough', 2, 'Spadina Crescent East', '21st Street East', 40],
    ['Riversdale', 1, '20th Street West', 'Avenue C South', 95], ['Caswell Hill', 2, '25th Street West', 'Avenue E North', 90], ['Broadway Bridge', 2, 'Broadway Avenue', [-106.6593, 52.1219], 323], ['University Bridge', 2, 'University Bridge', [-106.6494, 52.1304], 311], ['Traffic Bridge', 3, 'Traffic Bridge', [-106.6625, 52.1215], 330],
    ['Meewasin Trail', 1, 'Meewasin Trail', [-106.6573, 52.1263], 9], ['River Landing', 2, 'Trans Canada Trail', [-106.6686, 52.1215], 2], ['College Drive', 3, 'College Drive', 'Clarence Avenue North', 119], ['Saskatchewan Crescent', 3, 'Saskatchewan Crescent East', [-106.6553, 52.1221], 44], ['King George', 3, 'Avenue H South', '17th Street West', 0], ['City Park', 2, '5th Avenue North', '25th Street East', 20], ['Buena Vista', 3, 'Lansdowne Avenue', '8th Street East', 0],
    // The southeast (docs/frq/frq-71-southeast-saskatoon.md)
    ['Stonebridge', 1, 'Gordon Road', 'Stonebridge Common', 90], ['Rosewood', 1, 'Rosewood Boulevard West', 'Rosewood Gate North', 270], ['Briarwood', 1, 'Briarwood Road', 'Boychuk Drive', 90], ['Lakeview', 1, 'Kingsmere Boulevard', 'Lakeshore Crescent', 0], ['Eastview', 2, 'Arlington Avenue', 'East Drive', 180], ['8th Street East', 1, '8th Street East', 'Preston Avenue S', 90],
    ['Lakeridge', 2, 'Kingsmere Boulevard', 'Waterbury Road', 90], ['Nutana Park', 2, 'Cumberland Avenue', 'Ruth Street East', 180], ['Adelaide', 3, 'Adelaide Street East', 'Cumberland Avenue', 270], ['Haultain', 2, 'Taylor Street', 'Clarence Avenue South', 270], ['Avalon', 2, 'Broadway Avenue', 'Glasgow Street', 0], ['Queen Elizabeth', 3, 'Broadway Avenue', 'Taylor Street', 180], ['Brevoort Park', 2, 'Arlington Avenue', 'Taylor Street', 0], ['Wildwood', 2, 'McKercher Drive', '8th Street East', 180], ['Heritage', 3, 'Heritage Crescent', 'Heritage Green', 270],
  ],
  baku: [
    ['İçəri Şəhər (Old City)', 1, 'Böyük Qala küçəsi', [49.8361, 40.3663], 55], ['Qız Qalası (Maiden Tower)', 2, 'Asəf Zeynallı küçəsi', [49.8366, 40.3659], 38], ['Fəvvarələr meydanı (Fountain Square)', 2, 'Zeynalabdin Tağıyev küçəsi', [49.8380, 40.3710], 320], ['Nizami küçəsi', 1, 'Nizami küçəsi', 'Rəşid Behbudov küçəsi', 66], ['28 May', 1, '28 May küçəsi', 'Rəşid Behbudov küçəsi', 244],
    ['Bulvar (the seafront)', 1, '', [49.8433, 40.3693], 247], ['Hökumət Evi (Government House)', 2, 'Neftçilər prospekti', [49.8534, 40.3727], 67], ['Alov Qüllələri (Flame Towers)', 1, 'Mehdi Hüseyn küçəsi', [49.8274, 40.3587], 349], ['Şəhidlər Xiyabanı', 3, 'Gülüstan küçəsi', [49.8299, 40.3587], 315],
    ['Azneft meydanı', 3, 'Azneft dairəsi', [49.8353, 40.3624], 320], ['İstiqlaliyyət küçəsi', 2, 'İstiqlaliyyət küçəsi', [49.8335, 40.3685], 244], ['Sahil', 3, 'Bülbül prospekti', 'Üzeyir Hacıbəyli küçəsi', 150], ['Qoşa Qala Qapısı', 3, 'Kiçik Qala küçəsi', [49.8363, 40.3686], 261], ['Füzuli küçəsi', 3, 'Füzuli küçəsi', [49.8422, 40.3784], 251],
    ['Səməd Vurğun bağı', 3, 'Səməd Vurğun küçəsi', 'Üzeyir Hacıbəyli küçəsi', 163], ['Murtuza Muxtarov küçəsi', 3, 'Murtuza Muxtarov küçəsi', [49.8303, 40.3740], 166],
  ],
}

/** A place is on its street when the street comes this near to it, metres. */
const NEAR = 60
/** Where a rider lands: on a street or path that may be ridden, looking along it. `open`: streets from which the rest of the city can be reached. */
export function findSpots(id: string, g: LaneGraph, open: Set<number>, toLocal: (lon: number, lat: number) => [number, number]): { spots: Spot[]; lost: string[]; against: string[] } {
  const spots: Spot[] = [], lost: string[] = [], against: string[] = []
  for (const [name, rank, on, at, compass] of SPOTS[id] ?? []) {
    const want = ((90 - compass) * Math.PI) / 180, along: { e: Edge; s: number; d: Dir; off: number; far: number }[] = []
    const take = (e: Edge, s: number, far: number) => { for (const d of [1, -1] as Dir[]) { const q = e.line.place(s), off = Math.abs(angleDiff(q.heading + (d === 1 ? 0 : Math.PI), want)); if (off < 1.3) along.push({ e, s, d, off, far }) } }
    for (const e of g.edges) {
      if (e.src.name !== on || !e.src.bikeOk || !(open.has(e.id) || e.src.bridge)) continue
      if (typeof at === 'string') { for (const [n, s] of [[e.src.a, Math.min(14, e.line.length / 2)], [e.src.b, e.line.length - Math.min(14, e.line.length / 2)]] as const) if (g.at[n].some((o) => g.edges[o].src.name === at)) take(e, s, dist(e.line.place(s).p, g.nodes[n])) } else { const h = e.line.nearest(toLocal(...at)); if (h.d < NEAR) take(e, h.s, h.d) }
    }
    // Just past the crossing rather than before it, on the side one looks to; then the piece nearest to the way one wants to look; then a street one may ride that way.
    const past = (c: (typeof along)[number]) => (typeof at !== 'string' ? 0 : (c.d === 1 ? c.s <= 14 && g.at[c.e.src.a].some((o) => g.edges[o].src.name === at) : c.e.line.length - c.s <= 14.01 && g.at[c.e.src.b].some((o) => g.edges[o].src.name === at)) ? 0 : 1)
    const best = along.sort((a, b) => past(a) - past(b) || Number(!g.bikeMay(a.e, a.d)) - Number(!g.bikeMay(b.e, b.d)) || (typeof at === 'string' ? 0 : Math.round((a.far - b.far) / 10)) || a.off - b.off || a.e.id - b.e.id)[0]
    if (!best) { lost.push(name); continue }
    if (!g.bikeMay(best.e, best.d)) against.push(name)
    const q = best.e.line.place(best.s), x = g.rideSide(best.e, best.d), side = best.e.line.place(best.s, x).p, look = q.heading + (best.d === 1 ? 0 : Math.PI)
    const round = (v: number, k: number) => Math.round(v * k) / k, p: Vec = [round(side[0], 100), round(side[1], 100)]
    spots.push({ name, p, rank, look: round(Math.atan2(Math.sin(look), Math.cos(look)), 1000) })
  }
  return { spots, lost, against }
}
