// Reads bikeways from OpenStreetMap: which way each one runs and on which side of the street it lies. Every city whose bikeways come from the map uses this.
// "Left" and "right" on the map are as the way is drawn. Here they are as its cars go on a one-way street, so `oneway=-1` turns them round.
import type { Vec } from '../src/geo/coords.ts'
import { Line } from '../src/geo/polyline.ts'
import type { PackBike, PackEdge } from '../src/world/pack.ts'
import type { Osm } from './frame.ts'

type Tags = Record<string, string>
export interface MapBikeways {
  /** For riders who go with the cars of a one-way street, or the way a two-way street is drawn. Then for those who go the other way. */
  along: PackBike | null; against: PackBike | null
  /** One-way streets only, as `bikeLeft`, `bikeTogether` and `bikeBack` in the pack. */
  left: boolean; together: boolean; back: boolean
  /** The map says which way they run. Otherwise that is INFERRED from the side and the kind, by the rules in `runs`. */
  said: boolean
}
export const isOneway = (t: Tags) => ['yes', '1', 'true', '-1'].includes(t.oneway) || t.junction === 'roundabout'

export function readBikeways(t: Tags, date: string): MapBikeways {
  const oneway = isOneway(t), turned = t.oneway === '-1', bothWays = oneway && t['oneway:bicycle'] === 'no'
  const on = (side: 'left' | 'right') => {
    const drawn = turned ? { left: 'right', right: 'left' }[side] : side, own = t[`cycleway:${drawn}`] ?? t['cycleway:both'], value = own ?? t.cycleway ?? ''
    // The old way to map a lane against the cars. It says nothing about a lane with them.
    const opposite = /^opposite_/.test(value)
    if (opposite && own === undefined && side === 'right') return null
    const v = value.replace(/^opposite_/, ''), buffer = t[`cycleway:${drawn}:buffer`] ?? t['cycleway:both:buffer'] ?? t['cycleway:buffer']
    // Anything else is no bikeway on this street: a shoulder is the edge of the road, and `separate` is drawn as a path of its own.
    const type = v === 'track' ? 'separated' : v === 'lane' ? (buffer && buffer !== 'no' ? 'buffered' : 'lane') : v === 'shared_lane' || t.bicycle_road === 'yes' || t.cyclestreet === 'yes' ? 'shared' : null
    if (!type) return null
    const bike: PackBike = { type, parkingBarrier: false, barrier: '', year: 0, disputed: false, date }
    return { side, bike, opposite, way: t[`cycleway:${drawn}:oneway`] ?? (t['cycleway:both:oneway'] === 'no' || t['cycleway:oneway'] === 'no' ? 'no' : undefined) }
  }
  type Side = NonNullable<ReturnType<typeof on>>
  const right = on('right'), left = on('left')
  /** Whom the bikeway on one side serves. */
  const runs = ({ side, bike, opposite, way }: Side): { along: boolean; against: boolean } => {
    const one = (along: boolean) => ({ along, against: !along }), both = { along: true, against: true }
    if (way !== undefined) return way === 'no' ? both : one((way === '-1') === turned)
    if (opposite) return one(false)
    // Nothing said. On a one-way street it runs with the cars. Where bikes may go both ways, a track alone serves both, and lanes serve the riders who keep to the right.
    if (oneway && !bothWays) return one(true)
    return bothWays && bike.type === 'separated' && !(left && right) ? both : one(side === 'right')
  }
  const along = [right, left].find((s) => s && runs(s).along) ?? null, against = [left, right].find((s) => s && runs(s).against) ?? null
  return {
    along: along?.bike ?? null, against: against?.bike ?? null,
    left: oneway && (along ? along === left : against !== null && against === right),
    together: oneway && along !== null && along === against,
    back: bothWays || (oneway && (against !== null || [t.cycleway, t['cycleway:left'], t['cycleway:right']].some((v) => /^opposite/.test(v ?? '')))),
    said: [along, against].every((s) => !s || s.way !== undefined || s.opposite),
  }
}

/** The bikeways of a city's streets, by the number of their way on the map. */
export function mapBikeways(osm: Osm[], pt: (lonLat: number[]) => Vec, date: string) {
  const ways = new Map(osm.filter((o) => o.type === 'way' && o.tags?.highway).map((o) => [o.id, o]))
  const read = (t: Tags) => readBikeways(t, date)
  /** Does this piece of street run the way its record is drawn? */
  const straight = (e: PackEdge) => { const line = new Line(e.pts), q = line.place(line.length / 2); return Math.cos(new Line(ways.get(e.way)!.geometry!.map((g) => pt([g.lon, g.lat]))).nearest(q.p).heading - q.heading) > 0 }
  return {
    read,
    /** What the build must not lose by joining two pieces: the bikeways, and which way round they are where the two sides differ. */
    tell: (e: PackEdge): string => {
      const t = ways.get(e.way)?.tags ?? {}, { along, against, left, together } = read(t)
      return JSON.stringify([along, against, left, together, isOneway(t) || JSON.stringify(along) === JSON.stringify(against) || straight(e)])
    },
    /** The bikeways of a piece of street, from its start to its end and back. */
    of: (e: PackEdge): { f: PackBike | null; b: PackBike | null } | null => {
      const t = ways.get(e.way)!.tags!, { along, against } = read(t)
      if (!along && !against) return null
      if (isOneway(t)) return { f: along, b: against } // a one-way street always runs with its cars
      const [f, b] = straight(e) ? [along, against] : [against, along]
      if (!e.oneway) return { f, b }
      return f && { f, b: null } // two-way on the map, but only buses go back: nobody may ride there
    },
  }
}
