// The playable area of each city: boxes that touch. The id names its folder in data/raw and its pack in data/packs.
export interface Box { south: number; west: number; north: number; east: number }
/** The box around them all is `south` to `east`. */
export interface Area extends Box { id: string; raw: string; name: string; boxes: Box[] }
const around = (boxes: Box[]): Box & { boxes: Box[] } => ({ south: Math.min(...boxes.map((b) => b.south)), west: Math.min(...boxes.map((b) => b.west)), north: Math.max(...boxes.map((b) => b.north)), east: Math.max(...boxes.map((b) => b.east)), boxes })
/** San Francisco grows in steps of whole neighbourhoods (docs/frq/frq-2-richer-san-francisco.md).
 * Step 1: the Wiggle. Step 2: the whole Mission, the Castro, Noe Valley, the Haight, the inner and outer Sunset down to Rivera Street, and Golden Gate Park to the ocean.
 * Its name and numbers are part of what was asked of the sources, so its downloads stay as they are for as long as these do. */
export const WEST = { name: 'San Francisco: the Mission to Ocean Beach', south: 37.747, west: -122.5145, north: 37.777, east: -122.4045 }
/** Step 3: from Van Ness Avenue to the bay, and from 17th Street in Mission Bay to Fisherman's Wharf (docs/frq/frq-30-downtown-and-the-embarcadero.md). Buildings here come from other sources than in the rest of the city. */
export const DOWNTOWN: Box = { south: 37.764, west: -122.4265, north: 37.8115, east: -122.384 }
export const PILOT: Area = { id: 'sf-wiggle', raw: 'sf', name: 'San Francisco: downtown and the Mission to Ocean Beach', ...around([WEST, DOWNTOWN].map(({ south, west, north, east }) => ({ south, west, north, east }))) }
/** Downtown, the riverbank paths, the three rideable bridges, Nutana and Broadway down to 8th Street. */
export const SASKATOON: Area = { id: 'saskatoon', raw: 'saskatoon', name: 'Saskatoon: the river and Broadway', ...around([{ south: 52.1135, west: -106.683, north: 52.1345, east: -106.64 }]) }
export const AREAS = [PILOT, SASKATOON]
/** What a second box's files are called: `osm.json` and `osm-downtown.json`. */
export const PART = '-downtown'
/** The cities a command is asked to work on: all of them, or the one named after --city. */
export function chosen(all: Area[]): Area[] {
  const i = process.argv.indexOf('--city')
  if (i < 0) return all
  const one = all.filter((a) => a.id === process.argv[i + 1] || a.raw === process.argv[i + 1])
  if (!one.length) { console.error(`--city takes one of: ${all.map((a) => a.id).join(', ')}`); process.exit(1) }
  return one
}

/** Where San Francisco's local metres are counted from. It stays put when the area grows, so nothing kept in metres moves. Other cities count from their middle. */
export const ORIGIN = { lon: -122.433, lat: 37.769 }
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
