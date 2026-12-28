// What stands in the parks: trees from the laser survey (USGS), and benches, fences, rock and the like from OpenStreetMap.
import type { Vec } from '../src/geo/coords.ts'
import { boxOf, clamp, dist, Grid, inside, Line, simplify } from '../src/geo/polyline.ts'
import { hash, rng } from '../src/geo/random.ts'
import type { Area, AreaKind, Barrier, ParkThing, ParkTree, Thing, TreeKind, PackTile } from '../src/world/pack.ts'
import type { Standing } from '../src/world/standing.ts'
import type { Canopy } from './canopy.ts'
import { ELSEWHERE, type Mix, PLANTING } from './planting.ts'

type LonLat = { lat: number; lon: number }
export interface ParkRecord { type: string; id: number; tags?: Record<string, string>; lat?: number; lon?: number; geometry?: (LonLat | null)[] }

/** Trees are asked for only to check ours against: see tests/parks.test.ts. */
export const parksQuery = (area: string) => `[out:json][timeout:120];(
nwr[amenity~"^(bench|waste_basket|drinking_water)$"]${area};
nwr[leisure=picnic_table]${area};
nwr[playground]${area};
nwr[historic~"^(memorial|monument)$"]${area};
node[man_made~"^(mast|flagpole)$"]${area};
node[highway=street_lamp]${area};
node[natural=tree]${area};
way[natural~"^(bare_rock|cliff|shrubbery)$"]${area};
way[barrier~"^(fence|wall|retaining_wall|hedge)$"]${area};
);out body geom;`

export function areaKind(t: Record<string, string>): AreaKind | null {
  if (t.natural === 'water') return 'water'
  if (t.natural === 'beach' || t.natural === 'sand') return 'beach'
  if (t.leisure === 'pitch') return 'pitch'
  if (t.leisure === 'playground') return 'playground'
  if (t.natural === 'wood') return 'wood'
  if (t.natural === 'scrub') return 'scrub'
  if (t.natural === 'bare_rock') return 'rock'
  if (t.natural === 'shrubbery') return 'shrubs'
  if (t.leisure === 'garden') return 'garden'
  if (t.leisure === 'dog_park') return 'dog'
  if (t.landuse === 'cemetery') return 'cemetery'
  if (t.leisure === 'park') return 'park'
  return t.landuse === 'grass' || t.natural === 'grassland' ? 'grass' : null
}
function thingOf(t: Record<string, string>): Thing | null {
  if (t.location === 'roof') return null
  if (t.amenity === 'bench') return 'bench'
  if (t.leisure === 'picnic_table') return 'table'
  if (t.amenity === 'waste_basket') return 'bin'
  if (t.amenity === 'drinking_water') return 'water'
  if (t.highway === 'street_lamp') return 'lamp'
  if (t.man_made === 'mast') return t['tower:type'] === 'lighting' ? 'mast' : null
  if (t.man_made === 'flagpole') return 'flagpole'
  if (t.playground) return t.playground === 'swing' ? 'swing' : t.playground === 'slide' ? 'slide' : t.playground === 'structure' ? 'climb' : null
  if (t.memorial === 'stele') return 'stone'
  if (t.memorial === 'obelisk') return 'monument'
  return t.memorial === 'statue' ? 'statue' : null
}
const GREEN = new Set<AreaKind>(['park', 'wood', 'scrub', 'garden', 'dog', 'cemetery'])
const PADDED = 2
/** How far each thing reaches from its middle towards a walk, in metres. Climbing frames and slides are turned away from it. */
export const REACH: Record<Thing, number> = { bench: 0.35, table: 0.95, bin: 0.35, water: 0.3, lamp: 0.3, mast: 0.2, flagpole: 0.15, climb: 1.7, swing: 1.9, slide: 1.4, stone: 0.3, statue: 3, monument: 1.7 }

const cm = (v: number) => Math.round(v * 100) / 100
const metres = (v?: string) => { const x = parseFloat(v ?? ''); return !Number.isFinite(x) || x <= 0 ? null : /'|ft/.test(v!) ? x * 0.3048 : x }

export function readParks(records: ParkRecord[], pt: (c: number[]) => Vec, inArea: (p: Vec) => boolean, areas: Area[], stand: Standing) {
  const things: ParkThing[] = [], barriers: Barrier[] = [], left = { 'no position': 0, 'not in a park': 0, 'no room to stand': 0 }
  const parks = areas.filter((a) => a.kind !== 'grass' && a.kind !== 'water').map((a) => ({ a, edge: new Line([...a.ring, a.ring[0]]), box: boxOf(a.ring) })), inPark = (p: Vec, pad: number) => parks.some(({ a, edge, box: [w, s, e, n] }) => p[0] > w - pad && p[1] > s - pad && p[0] < e + pad && p[1] < n + pad && (inside(p, a.ring) || edge.nearest(p).d < pad))
  for (const o of [...records].sort((a, b) => a.type.localeCompare(b.type) || a.id - b.id)) {
    const t = o.tags ?? {}, line = (o.geometry ?? []).filter((q): q is LonLat => q !== null && Number.isFinite(q.lat) && Number.isFinite(q.lon)).map((q) => pt([q.lon, q.lat]))
    if (t.barrier || t.natural === 'cliff') {
      if (line.length < 2 || !line.every(inArea)) { left['no position']++; continue }
      const whole = new Line(line), kind = t.natural === 'cliff' ? 'cliff' : t.barrier === 'fence' ? 'fence' : t.barrier === 'hedge' ? 'hedge' : 'wall'
      if (!inPark(whole.place(whole.length / 2).p, 3)) { left['not in a park']++; continue }
      const high = clamp(metres(t.height) ?? (kind === 'cliff' ? 3 : kind === 'fence' && /tennis|basketball|baseball|polo/.test(t.sport ?? '') ? 3 : kind === 'wall' ? 0.7 : 1.2), 0.3, 6)
      // Cut wherever a street, path or walk goes through: the map often leaves the gate to the imagination.
      let run: Vec[] = []
      const flush = () => { if (run.length > 1) barriers.push({ kind, pts: simplify(run, 0.05).map(([x, y]): Vec => [cm(x), cm(y)]), high }); run = [] }
      for (const p of whole.offset(0, 0, whole.length, 0.5)) if (stand.clear(p, 0.3) && stand.aside(p, 0.1)) run.push(p); else flush()
      flush(); continue
    }
    const kind = thingOf(t)
    if (!kind) continue
    const p = Number.isFinite(o.lat) && Number.isFinite(o.lon) ? pt([o.lon!, o.lat!]) : line.length ? line.reduce((a, q): Vec => [a[0] + q[0] / line.length, a[1] + q[1] / line.length], [0, 0] as Vec) : null
    if (!p || !inArea(p)) { left['no position']++; continue }
    if (!inPark(p, PADDED)) { left['not in a park']++; continue }
    const play = ['climb', 'swing', 'slide', 'bench', 'mast', 'bin'].includes(kind), q = stand.nudge(p, REACH[kind], 4, kind === 'stone' ? stand.clear : play ? stand.aside : stand.open)
    if (!q) { left['no room to stand']++; continue }
    const turn = parseFloat(t.direction ?? '')
    things.push({ kind, p: [cm(q[0]), cm(q[1])], ...(Number.isFinite(turn) ? { h: cm(((90 - turn) * Math.PI) / 180) } : {}) })
  }
  return { things, barriers, left }
}

/** One tree for each separate top in the canopy, as wide as the canopy that falls away from it. */
export function findTrees(canopy: Canopy, ground: (x: number, y: number) => number, areas: Area[], buildings: { ring: Vec[] }[]): { p: Vec; h: number; r: number }[] {
  const { x: X, y: Y, nx, ny } = canopy, up = new Float32Array(nx * ny), smooth = new Float32Array(nx * ny), green = new Uint8Array(nx * ny), known = (k: number) => canopy.z[k] !== -32768
  const over = (ring: Vec[], pad: number, visit: (k: number, p: Vec, within: boolean) => void) => {
    const xs = ring.map((p) => p[0]), ys = ring.map((p) => p[1])
    for (let j = Math.max(1, Math.floor(Math.min(...ys) - pad - Y)); j < Math.min(ny - 1, Math.max(...ys) + pad - Y); j++) {
      // Where the outline crosses this row: a place is inside if an odd number of crossings lie beyond it. The same answer as inside(), without walking the outline for every square.
      const y = Y + j + 0.5, cross: number[] = []
      for (let a = 0, b = ring.length - 1; a < ring.length; b = a++) { const [ax, ay] = ring[a], [bx, by] = ring[b]; if (ay > y !== by > y) cross.push(((bx - ax) * (y - ay)) / (by - ay) + ax) }
      for (let i = Math.max(1, Math.floor(Math.min(...xs) - pad - X)); i < Math.min(nx - 1, Math.max(...xs) + pad - X); i++) { let odd = false; for (const c of cross) if (X + i + 0.5 < c) odd = !odd; visit(j * nx + i, [X + i + 0.5, y], odd) }
    }
  }
  for (const a of areas) if (GREEN.has(a.kind)) over(a.ring, 6, (k, p, within) => {
    if (within) green[k] = 1
    if (!up[k] && known(k)) up[k] = clamp(canopy.z[k] / 100 - ground(p[0], p[1]), 0, 60)
  })
  for (const b of buildings) if (b.ring.length > 2) { const edge = new Line([...b.ring, b.ring[0]]); over(b.ring, 1.5, (k, p, within) => { if (up[k] && (within || edge.nearest(p).d < 1.5)) up[k] = 0 }) }
  for (let k = nx + 1; k < nx * ny - nx - 1; k++) if (up[k]) {
    // Squares the survey missed are left out of the average, not counted as bare ground.
    let sum = 0, weight = 0
    for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const q = k + v * nx + u, w = u && v ? 1 : u || v ? 2 : 4; if (known(q)) { sum += w * up[q]; weight += w } }
    smooth[k] = sum / weight
  }
  const tops: { p: Vec; h: number; n: number }[] = [], near = new Grid<(typeof tops)[number]>(12)
  for (let j = 6; j < ny - 6; j++) for (let i = 6; i < nx - 6; i++) {
    const k = j * nx + i, z = smooth[k], reach = Math.min(5, 1.5 + z * 0.13)
    if (z < 1.2 || !green[k]) continue
    // One tall square with next to nothing round it is a pole.
    if (up[k] > 2.5 && [k - 1, k + 1, k - nx, k + nx, k - nx - 1, k - nx + 1, k + nx - 1, k + nx + 1].filter((q) => up[q] > up[k] * 0.3).length < 3) continue
    let top = true
    for (let v = -5; v <= 5 && top; v++) for (let u = -5; u <= 5; u++) { const q = smooth[k + v * nx + u]; if ((u || v) && u * u + v * v <= reach * reach && (q > z || (q === z && (v < 0 || (v === 0 && u < 0))))) { top = false; break } }
    if (!top) continue
    const t = { p: [X + i + 0.5, Y + j + 0.5] as Vec, h: Math.max(up[k], z), n: 0 }
    tops.push(t); near.add(t, t.p[0] - 12, t.p[1] - 12, t.p[0] + 12, t.p[1] + 12)
  }
  for (let k = 0; k < nx * ny; k++) if (up[k] > 0.8) {
    const p: Vec = [X + (k % nx) + 0.5, Y + Math.floor(k / nx) + 0.5]
    let best: (typeof tops)[number] | null = null, score = 1
    for (const t of near.near(p[0], p[1], p[0], p[1])) { const s = dist(t.p, p) / Math.min(12, 2 + t.h * 0.35); if (up[k] > t.h * 0.35 && s < score) { score = s; best = t } }
    if (best) best.n++
  }
  // Under 2.5 m it is a bush. Fewer than five square metres is a lamp, a flagpole or a net post, not a tree.
  return tops.filter((t) => t.n >= 5).map((t) => ({ p: t.p, h: t.h, r: clamp(Math.sqrt(t.n / Math.PI), 1.2, 9) }))
}
const draw = (mix: Mix, chance: number): TreeKind => {
  const all = Object.entries(mix) as [TreeKind, number][]
  let at = chance * all.reduce((s, [, n]) => s + n, 0)
  for (const [kind, n] of all) if ((at -= n) < 0) return kind
  return all[0][0]
}
/** Gives each tree a kind and a place for its trunk. `city` are the city's own trees, which stay the source for the streets. */
export function plant(found: ReturnType<typeof findTrees>, areas: Area[], city: PackTile['trees'], stand: Standing, poles: Vec[] = [], broad: Vec[] = []) {
  const known = areas.filter((a) => a.name in PLANTING), rock = areas.filter((a) => a.kind === 'rock').map((a) => ({ a, edge: new Line([...a.ring, a.ring[0]]) })), streets = new Grid<Vec>(10), left = { 'on the city\'s list': 0, 'a mapped lamp, mast or flagpole': 0, 'no room for a trunk': 0, 'trunk moved off a path or court': 0 }, trees: ParkTree[] = []
  for (const t of city) streets.add([t[0], t[1]], t[0], t[1])
  for (const { p, h, r } of found) {
    const rocky = h < 4 && rock.some(({ a, edge }) => inside(p, a.ring) || edge.nearest(p).d < 30)
    if ([...streets.around(p, 3.5)].some((q) => dist(p, q) < 3.5)) { left['on the city\'s list']++; continue }
    if (r < 2.5 && poles.some((q) => dist(p, q) < 2)) { left['a mapped lamp, mast or flagpole']++; continue }
    const at = stand.nudge(p, rocky ? Math.max(0.9, r) : 0.9, 5)
    if (!at) { left['no room for a trunk']++; continue }
    if (at !== p) left['trunk moved off a path or court']++
    const mix = PLANTING[known.find((a) => inside(p, a.ring))?.name ?? ''] ?? ELSEWHERE
    const kind = rocky ? 'boulder' : h < 2.5 ? 'bush' : draw(h > 16 ? mix.tall : h > 8 ? mix.middle : mix.low, rng(hash(`${p[0]},${p[1]}`))())
    // No palm is as wide as that: it is some other tree.
    trees.push([cm(at[0]), cm(at[1]), Math.round(h * 10) / 10, Math.round(r * 10) / 10, kind === 'palm' && (r > 4.5 || broad.some((q) => dist(p, q) < 4)) ? 'broadleaf' : kind])
  }
  return { trees, left }
}
/** Where each kind of tree divides into slim and wide, so that the game can shape a tree without knowing all the others. */
export function treeShapes(trees: ParkTree[]) {
  const out: Partial<Record<TreeKind, [number, number, number]>> = {}
  for (const kind of [...new Set(trees.map((t) => t[4]))].sort()) {
    const slim = trees.filter((t) => t[4] === kind).map((t) => t[2] / t[3]).sort((a, b) => a - b), cut = slim.length >> 1, two = (v: number) => Math.round(v * 100) / 100
    out[kind] = [two(slim[cut]), two(slim[cut >> 1]), two(slim[cut + ((slim.length - cut) >> 1)])]
  }
  return out
}
