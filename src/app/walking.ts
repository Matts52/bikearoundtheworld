// Streets, squares and paths for walking: where they are, what the map says about bikes there, and when a route goes round one. Only in a city whose pack keeps the reason.
import type { Vec } from '../geo/coords.ts'
import { dist, Grid, inside, Line } from '../geo/polyline.ts'
import type { Route } from '../route/router.ts'
import type { City } from '../world/city.ts'
import type { Edge } from '../world/graph.ts'
import type { Walk } from '../world/pack.ts'

export interface OnFoot { walk: Walk; line: Line; kind: 'street' | 'square' | 'path' | 'steps' }
export interface Walking { all: OnFoot[]; grid: Grid<OnFoot> }
const known = new WeakMap<City, Walking | null>()
/** Null where the pack does not say why no bike goes there. */
export function walkingOf(city: City): Walking | null {
  let out = known.get(city)
  if (out !== undefined) return out
  const all = city.streets.walks.filter((w) => w.bikes && w.kind !== 'road' && w.pts.length > 1).map((walk): OnFoot => ({ walk, line: new Line(walk.pts), kind: walk.shape ?? (walk.kind === 'steps' ? 'steps' : 'path') }))
  if (all.length) {
    const grid = new Grid<OnFoot>(60)
    for (const w of all) { const xs = w.walk.pts.map((p) => p[0]), ys = w.walk.pts.map((p) => p[1]); grid.add(w, Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)) }
    out = { all, grid }
  } else out = null
  known.set(city, out)
  return out
}
/** The nearest of them to a point, within `reach` metres. Inside a square is on it. */
export function walkAt(city: City, p: Vec, reach: number, ok: (w: OnFoot) => boolean = () => true): { on: OnFoot; d: number } | null {
  let best: { on: OnFoot; d: number } | null = null
  for (const on of walkingOf(city)?.grid.near(p[0] - reach, p[1] - reach, p[0] + reach, p[1] + reach) ?? []) {
    if (!ok(on)) continue
    const d = on.kind === 'square' && inside(p, on.walk.pts) ? 0 : on.line.nearest(p).d
    if (d <= reach && (!best || d < best.d)) best = { on, d }
  }
  return best
}
/** Does a bike path of its own run beside it, for most of its length? */
export function pathBeside(city: City, { line }: OnFoot): boolean {
  const n = Math.max(1, Math.round(line.length / 5))
  let hits = 0
  for (let i = 0; i < n; i++) { const p = line.place(((i + 0.5) / n) * line.length).p; if ([...city.graph.around(p, 15)].some((e) => e.src.kind === 'path' && e.src.cls === 'cycleway' && e.src.bikeOk && e.line.nearest(p).d < 15)) hits++ }
  return hits > n / 2
}

// When is a street "gone round"? Three guesses, to be tuned by riding: metres to either end, times the length, and metres more.
const NEAR = 25, TIMES = 1.3, MORE = 40, MOST = 2
/** Pieces of one name joined end to end. */
function joined(pieces: Vec[][]): Vec[][] {
  const left = pieces.map((p) => p.slice()), out: Vec[][] = [], same = (a: Vec, b: Vec) => dist(a, b) < 0.5
  while (left.length) {
    let line = left.shift()!
    for (let again = true; again;) {
      again = false
      for (let i = 0; i < left.length; i++) {
        const g = left[i], back = g.slice().reverse(), a = line[0], b = line[line.length - 1]
        const next = same(g[0], b) ? [...line, ...g.slice(1)] : same(back[0], b) ? [...line, ...back.slice(1)] : same(g[g.length - 1], a) ? [...g, ...line.slice(1)] : same(back[back.length - 1], a) ? [...back, ...line.slice(1)] : null
        if (next) { line = next; left.splice(i, 1); again = true; break }
      }
    }
    out.push(line)
  }
  return out
}
const lines = new WeakMap<City, { name: string; no: boolean; line: Line }[]>()
export interface Round { name: string; metres: number; /** The map forbids bikes on all of it. Else it does not say. */ no: boolean }
/** Streets for walking that a route goes round: both their ends are by the route, and the way between them along it is much longer. The longest way round first, each name once. */
export function goesRound(city: City, route: Pick<Route, 'pts'>): Round[] {
  let all = lines.get(city)
  if (!all) {
    const by = new Map<string, OnFoot[]>()
    for (const w of walkingOf(city)?.all ?? []) if (w.kind === 'street' && w.walk.name) by.set(w.walk.name, [...(by.get(w.walk.name) ?? []), w])
    lines.set(city, (all = [...by].flatMap(([name, list]) => joined(list.map((w) => w.walk.pts)).map((pts) => ({ name, no: list.every((w) => w.walk.bikes === 'no'), line: new Line(pts) })))))
  }
  const along = new Line(route.pts), most = new Map<string, Round>()
  for (const { name, no, line } of all) {
    const a = along.nearest(line.pts[0]), b = along.nearest(line.pts[line.pts.length - 1]), way = Math.abs(a.s - b.s)
    if (a.d > NEAR || b.d > NEAR || way <= TIMES * line.length + MORE) continue
    if (way - line.length > (most.get(name)?.metres ?? 0)) most.set(name, { name, no, metres: way - line.length })
  }
  return [...most.values()].sort((a, b) => b.metres - a.metres || (a.name < b.name ? -1 : 1)).slice(0, MOST)
}
/** Where this street or path stops because the map leaves out the underpass it goes on through, and how to say so. Nothing in a city that leaves none out. */
export function goesUnder({ streets }: City, e: Edge): { ends: Vec[]; text: string } | null {
  const own = [e.line.place(0).p, e.line.place(e.line.length).p], ends = own.filter((p) => streets.underpasses?.some((u) => u.kind === e.src.kind && u.name === e.src.name && u.ends.some((q) => dist(p, q) < 3)))
  return ends.length ? { ends, text: `The ${e.src.kind === 'path' ? 'path' : 'street'} goes on through an underpass that this map leaves out.` } : null
}
