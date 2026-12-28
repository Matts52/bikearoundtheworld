import type { Vec } from '../geo/coords.ts'
import { dist, Line } from '../geo/polyline.ts'

/** The part of a line that a stretch between two places runs along: metres on the line, in the order of the two places, or null. Found by nearness, so it holds when the map cuts the line into other pieces. `bow`: how far the way may leave the straight line between the two, as a part of its length. */
export function shareOf(l: Line, from: Vec, to: Vec, bow = 0): [number, number] | null {
  const a = l.nearest(from).s, b = l.nearest(to).s
  return Math.abs(b - a) > 0.5 && new Line([from, to]).nearest(l.place((a + b) / 2).p).d < 3 + bow * dist(from, to) ? [a, b] : null
}
