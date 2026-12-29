// Where something may stand without getting in anyone's way.
import type { Vec } from '../geo/coords.ts'
import { boxOf, Grid, inside, Line } from '../geo/polyline.ts'
import type { LaneGraph } from './graph.ts'
import type { PackStreets } from './pack.ts'

const cm = (v: number) => Math.round(v * 100) / 100
export type Standing = ReturnType<typeof standing>
/** Half the width a walk is drawn and kept clear. A road in a park is one the map gives no lanes for. */
export const halfWidth = (kind: PackStreets['walks'][number]['kind']) => (kind === 'road' ? 1.75 : 1.1)
/** Says whether something may stand at a place: not on a street, a path, a walk or a court, nor in a building or in water. `also` are more lines to keep clear, such as mapped sidewalks. `river`: says what is wet where the water is no area of its own. */
export function standing(graph: LaneGraph, streets: Pick<PackStreets, 'walks' | 'areas'>, buildings: { ring: Vec[] }[], also: Vec[][] = [], river?: (p: Vec) => boolean) {
  const walls = new Grid<Vec[]>(25), walks = new Grid<{ line: Line; half: number }>(25), courts = new Grid<Vec[]>(25)
  const add = <T>(g: Grid<T>, item: T, pts: Vec[]) => { const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]); g.add(item, Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)) }
  for (const b of buildings) add(walls, b.ring, b.ring)
  for (const w of streets.walks) add(walks, { line: new Line(w.pts), half: halfWidth(w.kind) }, w.pts)
  for (const pts of also) add(walks, { line: new Line(pts), half: 1.1 }, pts)
  for (const a of streets.areas) if (a.kind === 'pitch' || a.kind === 'playground') add(courts, a.ring, a.ring)
  // A river's outline is long, so remember which squares of 16 m its edge does not touch: those are all wet or all dry.
  // Water comes last in the list and its islands after it, so the last outline around a place says which it is.
  const first = streets.areas.findIndex((a) => a.kind === 'water'), water = (first < 0 ? [] : streets.areas.slice(first)).map((a) => ({ wet: a.kind === 'water', ring: a.ring, edge: new Line([...a.ring, a.ring[0]]), box: boxOf(a.ring) })), known = new Map<number, boolean | null>()
  const inWater = (p: Vec) => water.findLast((w) => p[0] >= w.box[0] && p[1] >= w.box[1] && p[0] <= w.box[2] && p[1] <= w.box[3] && inside(p, w.ring))?.wet ?? false
  const wet = (p: Vec) => {
    if (river?.(p)) return true
    if (!water.length) return false
    const i = Math.floor(p[0] / 16), j = Math.floor(p[1] / 16), key = (i + 5000) * 10007 + j + 5000, sure = known.get(key)
    if (typeof sure === 'boolean') return sure
    if (sure === undefined) { const m: Vec = [i * 16 + 8, j * 16 + 8]; known.set(key, water.some((w) => w.edge.nearest(m).d < 11.4) ? null : inWater(m)) }
    return inWater(p)
  }
  /** Clear of everything that moves, with `pad` metres to spare. */
  const clear = (p: Vec, pad: number) => ![...graph.near(p[0] - 16, p[1] - 16, p[0] + 16, p[1] + 16)].some((e) => e.src.kind !== 'freeway' && e.line.nearest(p).d < Math.max(e.section.left, e.section.right) + pad) && ![...walks.around(p, 3 + pad)].some((w) => w.line.nearest(p).d < w.half + pad)
  /** Off the sidewalks too, as wide as we take them to be. */
  const offWalk = (p: Vec, pad: number) => ![...graph.around(p, 20)].some((e) => { if (e.src.kind !== 'street') return false; const q = e.line.nearest(p), s = e.section; return q.d < Math.max(s.left, s.right) + Math.max(s.sidewalkL, s.sidewalkR) + pad * 0.3 })
  /** Off every way and sidewalk and out of buildings, though perhaps on a court. */
  const aside = (p: Vec, pad: number) => clear(p, pad) && offWalk(p, pad) && !wet(p) && ![...walls.around(p, 1)].some((ring) => inside(p, ring))
  const open = (p: Vec, pad: number) => aside(p, pad) && ![...courts.around(p, 1)].some((ring) => inside(p, ring))
  /** The nearest free place within reach, or null. To the centimetre, as the pack keeps it, so that rounding cannot put it inside a wall. */
  const nudge = (p: Vec, pad: number, reach: number, ok = open): Vec | null => {
    if (ok(p, pad)) return p
    for (let r = 0.5; r <= reach; r += 0.5) for (let k = 0; k < 16; k++) { const q: Vec = [cm(p[0] + r * Math.cos((k * Math.PI) / 8)), cm(p[1] + r * Math.sin((k * Math.PI) / 8))]; if (ok(q, pad)) return q }
    return null
  }
  return { clear, aside, open, nudge }
}
