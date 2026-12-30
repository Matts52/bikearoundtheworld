// The cross-section of a street: what lies where between the kerbs. Everything that draws, drives or scores a street reads this.
// No source used here gives lane widths, so widths are INFERRED from the values below and squeezed to fit between buildings.
import type { PackBike, PackEdge } from './pack.ts'

export type StripKind = 'drive' | 'turn' | 'bike' | 'buffer' | 'park' | 'path' | 'bus'
/** from/to are metres left of the centre line, from < to. dir: 1 runs a to b, -1 b to a, 0 both or neither. */
export interface Strip { kind: StripKind; from: number; to: number; dir: 1 | -1 | 0; guard?: 'posts' | 'parking' }
export interface Section { strips: Strip[]; left: number; right: number; sidewalkL: number; sidewalkR: number; squeezed: boolean }

export const WIDTH = { drive: 3.1, turn: 3, park: 2.1, bike: 1.6, separated: 1.8, both: 1.5, buffer: 0.7, sidewalk: 3 }
const MIN_SIDEWALK = 1.8
/** A slip road or a turning lane of its own, by the map's class. */
export const isLink = (e: Pick<PackEdge, 'cls'>) => e.cls.endsWith('_link')

type Part = [StripKind, number, 1 | -1 | 0, Strip['guard']?]
/** What lies outside the travel lanes on one side, from the lanes outward to the kerb. `cars`: the way traffic beside that kerb goes, and so the way parked cars face. */
function edgeOf(bike: PackBike | null, dir: 1 | -1, parked: boolean, cars = dir): Part[] {
  const park: Part[] = parked ? [['park', WIDTH.park, cars]] : []
  switch (bike?.type) {
    case 'separated': return bike.parkingBarrier && parked
      ? [...park, ['buffer', WIDTH.buffer, 0, 'parking'], ['bike', WIDTH.separated, dir]]
      : [['buffer', WIDTH.buffer, 0, 'posts'], ['bike', WIDTH.separated, dir]] // Posts leave no way to park at the kerb.
    case 'path': return [['buffer', WIDTH.buffer, 0, 'posts'], ['bike', WIDTH.separated, dir]]
    case 'buffered': return [['buffer', WIDTH.buffer, 0], ['bike', WIDTH.bike, dir], ...park]
    case 'lane': return [['bike', WIDTH.bike, dir], ...park]
    default: return park
  }
}

const LANE = new Set(['path', 'separated', 'buffered', 'lane'])
/** Both directions beside one kerb, from the lanes outward. Everyone keeps right, so on the left side the riders nearest the cars go the way of the street, and on the right side against it. */
function pairOf(f: PackBike, b: PackBike, side: 'left' | 'right', cars: 1 | -1, parked: boolean): Part[] {
  const near = side === 'left' ? 1 : -1, lanes: Part[] = [['bike', WIDTH.both, near], ['bike', WIDTH.both, -near as 1 | -1]], park: Part[] = parked ? [['park', WIDTH.park, cars]] : []
  if (![f, b].some((x) => x.type === 'separated' || x.type === 'path')) return [...lanes, ...park]
  return [f, b].some((x) => x.parkingBarrier) && parked ? [...park, ['buffer', WIDTH.buffer, 0, 'parking'], ...lanes] : [['buffer', WIDTH.buffer, 0, 'posts'], ...lanes]
}

/** `median`: the left kerb is the middle of a divided street. Nobody is assumed to park there; what the map or a bikeway record says of parking still counts. */
export function sectionOf(e: PackEdge, f: PackBike | null, b: PackBike | null, median = false): Section {
  const roomL = e.roomL, roomR = e.roomR
  if (e.kind === 'path') {
    const h = e.oneway ? 1.1 : 1.6
    return { strips: [{ kind: 'path', from: -h, to: h, dir: e.oneway ? 1 : 0 }], left: h, right: h, sidewalkL: 0, sidewalkR: 0, squeezed: false }
  }
  if (e.kind === 'busway' || e.kind === 'freeway') {
    const h = Math.max(1, e.fwd + e.back) * 1.75
    return { strips: [{ kind: 'bus', from: -h, to: h, dir: e.oneway ? 1 : 0 }], left: h, right: h, sidewalkL: 0, sidewalkR: 0, squeezed: false }
  }
  const alley = e.cls === 'service'
  const quiet = !e.bridge && !e.noCars && !isLink(e), middle = median && !(e.bikeLeft && f?.parkingBarrier), parkL = alley ? false : e.parkL ?? (quiet && !e.tightL && !e.bareL && !middle), parkR = alley ? false : e.parkR ?? (quiet && !e.tightR && !e.bareR) // nobody is assumed to park on a bridge, in a turning lane, on a main road past open land, or where cars may not go
  // Beside a bus lane against the traffic, a car can only have come the way of the buses.
  const leftWay = e.oneway && !e.busB ? 1 : -1
  const attempt = (keepL: boolean, keepR: boolean, drive: number): Part[] => {
    const lanes = (n: number, dir: 1 | -1): Part[] => Array.from({ length: n }, () => ['drive', drive, dir])
    const bus = (n: number, dir: 1 | -1): Part[] => Array.from({ length: n }, () => ['bus', drive, dir])
    if (e.bikeBoth && f && b && LANE.has(f.type) && LANE.has(b.type) && (!e.oneway || e.bikeBack)) {
      const L = keepL && parkL, R = keepR && parkR, onLeft = e.bikeBoth === 'left'
      return [...(onLeft ? pairOf(f, b, 'left', leftWay, L) : edgeOf(null, -1, L, leftWay)).reverse(), ...bus(e.busB, -1), ...lanes(e.back, -1), ...(e.mid ? [['turn', WIDTH.turn, 0] as Part] : []), ...lanes(e.fwd, 1), ...bus(e.busF, 1), ...(onLeft ? edgeOf(null, 1, R) : pairOf(f, b, 'right', 1, R))]
    }
    if (e.oneway) {
      const own = edgeOf(f, 1, e.bikeLeft ? keepL && parkL : keepR && parkR, e.bikeLeft ? leftWay : 1), other = edgeOf(e.bikeBack ? b : null, -1, e.bikeLeft ? keepR && parkR : keepL && parkL, e.bikeLeft ? 1 : leftWay)
      const [left, right] = e.bikeLeft ? [own, other] : [other, own]
      return [...left.slice().reverse(), ...bus(e.busB, -1), ...lanes(e.fwd, 1), ...bus(e.busF, 1), ...right]
    }
    return [...edgeOf(b, -1, keepL && parkL).reverse(), ...bus(e.busB, -1), ...lanes(e.back, -1), ...(e.mid ? [['turn', WIDTH.turn, 0] as Part] : []), ...lanes(e.fwd, 1), ...bus(e.busF, 1), ...edgeOf(f, 1, keepR && parkR)]
  }
  const width = (parts: Part[]) => parts.reduce((sum, p) => sum + p[1], 0)
  const room = Math.min(2 * Math.min(roomL, roomR) - 2 * MIN_SIDEWALK, e.fits ?? Infinity), base = alley ? 2.6 : WIDTH.drive
  // Wide streets first; give up lane width, then parking on one side, then on both, until it fits between the buildings.
  const tries: [boolean, boolean, number][] = [[true, true, base], [true, true, 2.8], [false, true, 2.8], [false, false, 2.8]]
  let parts = attempt(...tries[0]), squeezed = false
  for (const t of tries) { parts = attempt(...t); if (width(parts) <= room) break; squeezed = true }
  const total = width(parts), strips: Strip[] = []
  let at = total / 2
  for (const [kind, w, dir, guard] of parts) { strips.push({ kind, from: at - w, to: at, dir, ...(guard ? { guard } : {}) }); at -= w }
  const walk = (r: number) => Math.min(6.5, Math.max(alley ? 0.6 : 1.5, r >= 30 ? WIDTH.sidewalk : r - total / 2))
  return { strips, left: total / 2, right: total / 2, sidewalkL: walk(roomL), sidewalkR: walk(roomR), squeezed }
}
