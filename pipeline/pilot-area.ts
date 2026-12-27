// The playable area of each city. The id names its folder in data/raw and its pack in data/packs.
export interface Area { id: string; raw: string; name: string; south: number; west: number; north: number; east: number }
/** The Wiggle, the eastern Panhandle, Market Street and upper Valencia Street. */
export const PILOT: Area = { id: 'sf-wiggle', raw: 'sf', name: 'San Francisco: the Wiggle', south: 37.761, west: -122.448, north: 37.777, east: -122.418 }
/** Downtown, the riverbank paths, the three rideable bridges, Nutana and Broadway down to 8th Street. */
export const SASKATOON: Area = { id: 'saskatoon', raw: 'saskatoon', name: 'Saskatoon: the river and Broadway', south: 52.1135, west: -106.683, north: 52.1345, east: -106.64 }
export const AREAS = [PILOT, SASKATOON]
/** The cities a command is asked to work on: all of them, or the one named after --city. */
export function chosen(all: Area[]): Area[] {
  const i = process.argv.indexOf('--city')
  if (i < 0) return all
  const one = all.filter((a) => a.id === process.argv[i + 1] || a.raw === process.argv[i + 1])
  if (!one.length) { console.error(`--city takes one of: ${all.map((a) => a.id).join(', ')}`); process.exit(1) }
  return one
}
