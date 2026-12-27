// Where the map ends. An area is a few boxes that touch, not always one: everything that asks "is this on the map?" asks here.
import type { Vec } from '../geo/coords.ts'
import { clamp } from '../geo/polyline.ts'
import type { PackInfo } from './pack.ts'

/** West, south, east, north, in local metres. */
export type Bounds = [number, number, number, number]
type Has = Pick<PackInfo, 'boxes'>
const inBox = ([w, s, e, n]: Bounds, p: Vec, inset = 0) => p[0] >= w + inset && p[0] <= e - inset && p[1] >= s + inset && p[1] <= n - inset
/** Is a place on the map, at least `inset` metres from its edge? A negative inset reaches beyond it. */
export const onMap = (info: Has, p: Vec, inset = 0) => info.boxes.some((b) => inBox(b, p, inset))
/** The nearest place on the map that is `inset` metres from its edge: the same place if it is there already. */
export function pullIn(info: Has, p: Vec, inset = 0): Vec {
  if (onMap(info, p, inset)) return p
  let best = p, near = Infinity
  for (const [w, s, e, n] of info.boxes) {
    const q: Vec = [clamp(p[0], w + inset, e - inset), clamp(p[1], s + inset, n - inset)], d = Math.hypot(q[0] - p[0], q[1] - p[1])
    if (d < near) { near = d; best = q }
  }
  return best
}
/** Does a box touch the map? */
export const touchesMap = (info: Has, [w, s, e, n]: Bounds) => info.boxes.some((b) => w <= b[2] && e >= b[0] && s <= b[3] && n >= b[1])
/** Is a place in the part of the city with tall buildings, which has building records of its own and paving between them? */
export const inCore = (info: Pick<PackInfo, 'core'>, p: Vec) => !!info.core && inBox(info.core, p)
