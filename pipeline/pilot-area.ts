// The playable area of each city. The id names its folder in data/raw and its pack in data/packs.
export interface Area { id: string; raw: string; name: string; south: number; west: number; north: number; east: number }
/** San Francisco grows in steps of whole neighbourhoods (docs/frq/frq-2-richer-san-francisco.md).
 * Step 1: the Wiggle. Step 2, this one: the whole Mission, the Castro, Noe Valley, the Haight, the inner and outer Sunset down to Rivera Street, and Golden Gate Park to the ocean. */
export const PILOT: Area = { id: 'sf-wiggle', raw: 'sf', name: 'San Francisco: the Mission to Ocean Beach', south: 37.747, west: -122.5145, north: 37.777, east: -122.4045 }
/** Downtown, the riverbank paths, the three rideable bridges, Nutana and Broadway down to 8th Street. */
export const SASKATOON: Area = { id: 'saskatoon', raw: 'saskatoon', name: 'Saskatoon: the river and Broadway', south: 52.1135, west: -106.683, north: 52.1345, east: -106.64 }
/** Chosen for docs/chores/chore-4-baku-in-the-data-audit.md: 28 May station, the Old City, the three Flame Towers, the funicular and the seafront between them. The reason for each edge is in docs/research/07-baku-data.md. */
export const BAKU: Area = { id: 'baku', raw: 'baku', name: 'Baku: the Old City, the seafront and the Flame Towers', south: 40.356, west: 49.823, north: 40.3816, east: 49.862 }
export const AREAS = [PILOT, SASKATOON, BAKU]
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
const COLUMNS = 4, ROWS = 2, PAD = 0.003, OVER = 0.0002
const W = PILOT.west - PAD, S = PILOT.south - PAD, DX = (PILOT.east + PAD - W) / COLUMNS, DY = (PILOT.north + PAD - S) / ROWS
export const SURVEY = Array.from({ length: COLUMNS * ROWS }, (_, k) => {
  const i = k % COLUMNS, j = Math.floor(k / COLUMNS), at = (v: number) => Number(v.toFixed(6))
  return { name: `ground-${i}-${j}.tif`, west: at(W + i * DX - OVER), south: at(S + j * DY - OVER), east: at(W + (i + 1) * DX + OVER), north: at(S + (j + 1) * DY + OVER) }
})
/** Which piece covers a place. */
export const pieceAt = (lon: number, lat: number) => { const on = (v: number, n: number) => Math.min(n - 1, Math.max(0, Math.floor(v))); return on((lat - S) / DY, ROWS) * COLUMNS + on((lon - W) / DX, COLUMNS) }
