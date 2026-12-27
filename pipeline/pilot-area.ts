// The playable area. It grows in steps of whole neighbourhoods (docs/frq/frq-2-richer-san-francisco.md).
// Step 1: the Wiggle. Step 2, this one: the whole Mission, the Castro, Noe Valley, the Haight, the inner and outer Sunset down to Rivera Street, and Golden Gate Park to the ocean.
export const PILOT = { name: 'San Francisco: the Mission to Ocean Beach', south: 37.747, west: -122.5145, north: 37.777, east: -122.4045 }
/** Where local metres are counted from. It stays put when the area grows, so nothing kept in metres moves. */
export const ORIGIN = { lon: -122.433, lat: 37.769 }
/** The survey comes in pieces, because the service refuses one picture this large. They overlap a little, so heights read across a seam are whole. */
const COLUMNS = 4, ROWS = 2, PAD = 0.003, OVER = 0.0002
const W = PILOT.west - PAD, S = PILOT.south - PAD, DX = (PILOT.east + PAD - W) / COLUMNS, DY = (PILOT.north + PAD - S) / ROWS
export const SURVEY = Array.from({ length: COLUMNS * ROWS }, (_, k) => {
  const i = k % COLUMNS, j = Math.floor(k / COLUMNS), at = (v: number) => Number(v.toFixed(6))
  return { name: `ground-${i}-${j}.tif`, west: at(W + i * DX - OVER), south: at(S + j * DY - OVER), east: at(W + (i + 1) * DX + OVER), north: at(S + (j + 1) * DY + OVER) }
})
/** Which piece covers a place. */
export const pieceAt = (lon: number, lat: number) => { const on = (v: number, n: number) => Math.min(n - 1, Math.max(0, Math.floor(v))); return on((lat - S) / DY, ROWS) * COLUMNS + on((lon - W) / DX, COLUMNS) }
