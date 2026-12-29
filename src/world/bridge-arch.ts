// The arch and colonnade at the Manhattan end of the Manhattan Bridge, as a ground plan: src/render draws these stones and src/world/masonry.ts stops the rider at them, never at the roadway under the arch or at the gaps between the columns.
// WHERE it stands and its outline are the map's (way 278241774, streets.landmarks 'bridge-arch'). The plan below was read from that outline, whose two arms mirror each other to within half a metre.
// The opening is 36 feet wide by 40 high, a published figure. JUDGED BY EYE from photos on Wikimedia Commons of 2011-04-27, 2011-12-28 and 2017-03-13: how many columns stand in an arm and how thick they are. INVENTED: that nothing stands between the columns; in the photos they share a low plinth.
import type { Vec } from '../geo/coords.ts'
import { Line } from '../geo/polyline.ts'

/** Metres from the middle of its bridge side: x along the arch, y towards the Bowery. */
export const ARCH = { half: 11.8, deep: 8.2, open: 5.5, crown: 12.2, /** Where an arm starts and how far its end block reaches. */ arm: 16.5, end: [24, 27.2, 32, 37.2] as const, thick: 2.9 }
/** The middle of the arm on the side of the greater x. */
const ARM: Vec[] = [[16.5, 8.2], [17.1, 10.9], [18.9, 13.6], [20.5, 16.5], [22, 19.5], [23.4, 23.5], [24, 25.8], [24.7, 29], [25.1, 32.5]]
const COLUMNS = 6
const rect = (x0: number, x1: number, y0: number, y1: number): Vec[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]
/** `solid`: outlines of what stands on the ground. `arms`: for each side its middle line, and the places of its columns with the way along the arm. `put` turns a place of the plan into one of the world. */
export interface Arch { origin: Vec; turn: number; solid: Vec[][]; arms: { line: Line; side: 1 | -1; at: { p: Vec; u: Vec }[] }[]; put: (p: Vec) => Vec }
export function archOf(pts: Vec[]): Arch {
  // It is square to its smallest box, and the arch itself is at the side where the outline crosses the middle.
  let best = Infinity, turn = 0, origin: Vec = [0, 0]
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length], t0 = Math.atan2(b[1] - a[1], b[0] - a[0])
    for (const t of [t0, t0 + Math.PI / 2, t0 + Math.PI, t0 - Math.PI / 2]) {
      const c = Math.cos(t), s = Math.sin(t), q = pts.map(([x, y]): Vec => [x * c + y * s, y * c - x * s]), xs = q.map((p) => p[0]), ys = q.map((p) => p[1]), x = (Math.min(...xs) + Math.max(...xs)) / 2, y = Math.min(...ys), size = (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - y)
      const middle = q.filter((p) => Math.abs(p[0] - x) < 8); if (size > best - 0.01 || !middle.length || middle.some((p) => p[1] - y > 10)) continue
      best = size; turn = t; origin = [x * c - y * s, x * s + y * c]
    }
  })
  const { half, deep, open, arm, end, thick } = ARCH, c = Math.cos(turn), s = Math.sin(turn), put = ([x, y]: Vec): Vec => [origin[0] + x * c - y * s, origin[1] + x * s + y * c]
  const arms = ([1, -1] as const).map((side) => { const line = new Line(ARM.map(([x, y]): Vec => [x * side, y])); return { line, side, at: Array.from({ length: COLUMNS }, (_, i) => { const q = line.place(((i + 0.5) / COLUMNS) * line.length); return { p: q.p, u: [Math.cos(q.heading), Math.sin(q.heading)] as Vec } }) } })
  const solid = arms.flatMap(({ side, at }) => [
    side > 0 ? rect(open, half, 0, deep) : rect(-half, -open, 0, deep), side > 0 ? rect(half, arm, 4, deep) : rect(-arm, -half, 4, deep), side > 0 ? rect(end[0], end[1], end[2], end[3]) : rect(-end[1], -end[0], end[2], end[3]),
    ...at.map(({ p, u }) => ([[-0.65, -thick / 2], [0.65, -thick / 2], [0.65, thick / 2], [-0.65, thick / 2]] as Vec[]).map(([a, b]): Vec => [p[0] + u[0] * a - u[1] * b, p[1] + u[1] * a + u[0] * b])),
  ])
  return { origin, turn, solid, arms, put }
}
