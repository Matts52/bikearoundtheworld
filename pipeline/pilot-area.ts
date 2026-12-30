// The playable area of each city: boxes that touch. The id names its folder in data/raw and its pack in data/packs.
export interface Box { south: number; west: number; north: number; east: number }
/** The box around them all is `south` to `east`. */
export interface Area extends Box { id: string; raw: string; name: string; boxes: Box[]; /** What the files of each box are called, in the order of `boxes`: `osm.json` and `osm-downtown.json`. */ parts: string[]; /** Where local metres are counted from. Left out: the middle of the area. A city that grows keeps the one it had, so nothing kept in metres moves. */ origin?: { lon: number; lat: number } }
const around = (boxes: Box[]): Box & { boxes: Box[] } => ({ south: Math.min(...boxes.map((b) => b.south)), west: Math.min(...boxes.map((b) => b.west)), north: Math.max(...boxes.map((b) => b.north)), east: Math.max(...boxes.map((b) => b.east)), boxes })
/** Where San Francisco's local metres are counted from. It stays put when the area grows. */
export const ORIGIN = { lon: -122.433, lat: 37.769 }
/** San Francisco grows in steps of whole neighbourhoods (docs/frq/frq-2-richer-san-francisco.md).
 * Step 1: the Wiggle. Step 2: the whole Mission, the Castro, Noe Valley, the Haight, the inner and outer Sunset down to Rivera Street, and Golden Gate Park to the ocean.
 * Its name and numbers are part of what was asked of the sources, so its downloads stay as they are for as long as these do. */
export const WEST = { name: 'San Francisco: the Mission to Ocean Beach', south: 37.747, west: -122.5145, north: 37.777, east: -122.4045 }
/** Step 3: from Van Ness Avenue to the bay, and from 17th Street in Mission Bay to Fisherman's Wharf (docs/frq/frq-50-downtown-and-the-embarcadero.md). Buildings here come from other sources than in the rest of the city. */
export const DOWNTOWN: Box = { south: 37.764, west: -122.4265, north: 37.8115, east: -122.384 }
export const PILOT: Area = { id: 'sf-wiggle', raw: 'sf', name: 'San Francisco: downtown and the Mission to Ocean Beach', parts: ['', '-downtown'], origin: ORIGIN, ...around([WEST, DOWNTOWN].map(({ south, west, north, east }) => ({ south, west, north, east }))) }
/** Step 1: downtown, the riverbank paths, the three rideable bridges, Nutana and Broadway down to 8th Street. Its numbers are part of what was asked of the sources, so they stay. */
export const RIVER: Box = { south: 52.1135, west: -106.683, north: 52.1345, east: -106.64 }
/** Step 2 (docs/frq/frq-71-southeast-saskatoon.md): the southeast, from Broadway to the last houses of Rosewood and Briarwood, and from both sides of 8th Street to those by Circle Drive. */
export const SOUTHEAST: Box = { south: 52.0855, west: -106.6585, north: 52.119, east: -106.536 }
/** Stonebridge, the pocket of houses south of Circle Drive. A box of its own, for the land beside it is fields. */
export const STONEBRIDGE: Box = { south: 52.0715, west: -106.641, north: 52.0856, east: -106.602 }
export const SASKATOON: Area = { id: 'saskatoon', raw: 'saskatoon', name: 'Saskatoon: the river, Broadway and the southeast', parts: ['', '-southeast', '-stonebridge'], origin: { lon: (RIVER.west + RIVER.east) / 2, lat: (RIVER.south + RIVER.north) / 2 }, ...around([RIVER, SOUTHEAST, STONEBRIDGE]) }
/** Three bridges and what lies at both ends of them: the Lower East Side, Chinatown and the East Village; Dumbo, the Navy Yard and Williamsburg (docs/cycles/cycle-3-new-york.md). */
export const NEW_YORK: Area = { id: 'new-york', raw: 'new-york', name: 'New York: three bridges over the East River', parts: [''], ...around([{ south: 40.6945, west: -74.0085, north: 40.7345, east: -73.955 }]) }
/** Chosen for docs/chores/chore-4-baku-in-the-data-audit.md: 28 May station, the Old City, the three Flame Towers, the funicular and the seafront between them. The reason for each edge is in docs/research/07-baku-data.md. */
export const BAKU: Area = { id: 'baku', raw: 'baku', name: 'Baku: the Old City, the seafront and the Flame Towers', parts: [''], ...around([{ south: 40.356, west: 49.823, north: 40.3816, east: 49.862 }]) }
export const AREAS = [PILOT, SASKATOON, NEW_YORK, BAKU]
/** What the files of San Francisco's second box are called: `osm.json` and `osm-downtown.json`. */
export const PART = '-downtown'
/** The cities a command is asked to work on: all of them, or the one named after --city. */
export function chosen(all: Area[]): Area[] {
  const i = process.argv.indexOf('--city')
  if (i < 0) return all
  const one = all.filter((a) => a.id === process.argv[i + 1] || a.raw === process.argv[i + 1])
  if (!one.length) { console.error(`--city takes one of: ${all.map((a) => a.id).join(', ')}`); process.exit(1) }
  return one
}

/** San Francisco's survey comes in pieces, because the service refuses one picture this large. They overlap a little, so heights read across a seam are whole. */
const PAD = 0.003, OVER = 0.0002
interface Piece extends Box { name: string }
const cut = (box: Box, columns: number, rows: number, name: string) => {
  const W = box.west - PAD, S = box.south - PAD, DX = (box.east + PAD - W) / columns, DY = (box.north + PAD - S) / rows, at = (v: number) => Number(v.toFixed(6))
  const pieces = Array.from({ length: columns * rows }, (_, k): Piece => { const i = k % columns, j = Math.floor(k / columns); return { name: `${name}-${i}-${j}.tif`, west: at(W + i * DX - OVER), south: at(S + j * DY - OVER), east: at(W + (i + 1) * DX + OVER), north: at(S + (j + 1) * DY + OVER) } })
  const which = (lon: number, lat: number) => { const i = Math.floor((lon - W) / DX), j = Math.floor((lat - S) / DY); return i < 0 || j < 0 || i >= columns || j >= rows ? -1 : j * columns + i }
  return { pieces, which }
}
const west = cut(WEST, 4, 2, 'ground'), downtown = cut(DOWNTOWN, 2, 3, `ground${PART}`)
export const SURVEY = [...west.pieces, ...downtown.pieces]
/** Which piece covers a place, or -1 where only the coarse survey does. */
export const pieceAt = (lon: number, lat: number) => { const w = west.which(lon, lat); if (w >= 0) return w; const d = downtown.which(lon, lat); return d < 0 ? -1 : west.pieces.length + d }
/** New York's survey, in four pieces that overlap a little. */
export const NEW_YORK_SURVEY = [0, 1, 2, 3].map((k) => {
  const { west, south, east, north } = NEW_YORK, lon = (west + east) / 2, lat = (south + north) / 2, i = k % 2, j = k >> 1
  return { name: `ground-${i}-${j}.tif`, west: i ? lon - OVER : west - PAD, south: j ? lat - OVER : south - PAD, east: i ? east + PAD : lon + OVER, north: j ? north + PAD : lat + OVER }
})
export const newYorkPieceAt = (lon: number, lat: number) => (lat > (NEW_YORK.south + NEW_YORK.north) / 2 ? 2 : 0) + (lon > (NEW_YORK.west + NEW_YORK.east) / 2 ? 1 : 0)
