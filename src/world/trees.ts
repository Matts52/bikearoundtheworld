// Which kind each street tree is, and how big. The species, place and trunk are the city's records; the size is
// ESTIMATED from the trunk, with a seeded spread, and then pruned to leave the street in view. Park trees are INVENTED.
// The numbers come from docs/cycles/cycle-3-trees.md, where every size is marked as a guess.
import type { Vec } from '../geo/coords.ts'
import { area, clamp, Grid, inside } from '../geo/polyline.ts'
import { hash, rng, type Rng } from '../geo/random.ts'
import type { City } from './city.ts'
import type { PackCity } from './pack.ts'

export const TREE_KINDS = ['plain', 'sycamore', 'box', 'magnolia', 'fig', 'evergreen', 'plum', 'cherry', 'narrow', 'elm', 'red', 'weeping', 'olive', 'gum', 'strawberry', 'conifer', 'feather', 'fan'] as const
export type TreeKind = (typeof TREE_KINDS)[number]

/** First match wins. Trees are grouped by look, not by family. */
const NAMES: [TreeKind | 'none' | 'unnamed', RegExp][] = [
  ['none', /^(stump|planting site|potential site|paved?\b|basin|shrub|landscape plants|ornamental not tree|bambusa)/],
  ['unnamed', /^(\(none\)|other|tree(\(s\))?)?$/],
  ['feather', /^(phoenix|syagrus|howea|archontophoenix|jubaea|dypsis)/],
  ['fan', /^(washingtonia|trachycarpus|brahea|chamaerops|cordyline|yucca|palm)/],
  ['plum', /^(prunus (cerasifera|blireiana)|cercis canadensis 'forest|cotinus)|purpurea|after dark/],
  ['narrow', /^(ginkgo|populus|cupressus sempervirens|juniperus|thuja|carpinus|liquidambar|liriodendron|metasequoia)/],
  ['cherry', /^(prunus(?! (caroliniana|lyonii))|pyrus|malus|crat|cercis|lagerstroemia|cornus|chitalpa|chionanthus)/],
  ['sycamore', /^(platanus|patanus)/], // the second is the city's own spelling
  ['box', /^(lophostemon|acacia melanoxylon|brachychiton|lagunaria|hymenosporum|lyonothamnus|elaeocarpus)/],
  ['magnolia', /^(magnolia|persea)/],
  ['fig', /^(ficus(?! carica)|quercus (agrifolia|tomentella|ilex|suber|wislizenii)|ceratonia|cinnamomum)/],
  ['red', /^(metrosideros|corymbia ficifolia|callistemon)/],
  ['weeping', /^(maytenus|schinus molle|agonis|geijera|acacia (stenophylla|cognata)|salix)/],
  ['gum', /^(eucalyptus|corymbia|grevillea)/],
  ['strawberry', /^arbutus/],
  ['olive', /^(olea|melaleuca|leptospermum|acacia|ceanothus)/],
  ['conifer', /^(pinus|cupressus|cedrus|sequoia|araucaria|picea|calocedrus|pseudotsuga|cryptomeria|taxus)/],
  ['elm', /^(ulmus|zelkova|celtis|fraxinus|acer|jacaranda|pistacia|tilia|betula|quercus|robinia|gleditsia|albizia|aesculus|alnus|morus|parrotia|nyssa|koelreuteria|cassia|cedrela)/],
  ['evergreen', /^(tristaniopsis|pittosporum|ligustrum|eriobotrya|laurus|myoporum|schinus|podocarpus|afrocarpus|photinia|rhaphiolepis|rhamnus|syzygium|ilex|dodonaea|prunus|citrus|cupaniopsis|azara|quillaja)/],
]
/** The city writes `Latin name :: Common name`. */
const latin = (species: string) => species.split('::')[0].trim().toLowerCase()
/** 'none' is a stump or an empty site, 'unnamed' a tree nobody named. A name we do not know is a plain tree. */
export function treeKind(species: string): TreeKind | 'none' | 'unnamed' {
  const name = latin(species)
  return NAMES.find(([, pattern]) => pattern.test(name))?.[0] ?? 'plain'
}
/** Species that stay smaller, or grow taller, than their kind: factors on height and width. */
const FACTORS: [RegExp, number, number][] = [
  [/^tristaniopsis/, 0.75, 0.75], [/^callistemon/, 0.65, 0.65], [/'little gem'/, 0.6, 0.6], [/^rhaphiolepis/, 0.6, 0.6], [/^acer palmatum/, 0.6, 0.6], [/^laurus/, 0.85, 0.85],
  [/^acacia melanoxylon/, 1.2, 1.2], [/^pittosporum undulatum/, 1.1, 1.1], [/^syagrus/, 0.7, 0.7], [/^(cordyline|trachycarpus)/, 0.45, 0.45], [/^populus/, 1.4, 0.7],
]
const factorOf = (species: string): [number, number] => { const f = FACTORS.find(([p]) => p.test(latin(species))); return f ? [f[1], f[2]] : [1, 1] }

/** Metres at a 2 inch trunk and at a `full` one, the bare trunk's share of the height, and the seeded spread of height and width. */
interface Growth { h: [number, number]; w: [number, number]; full: number; clear: number; spread: [number, number]; lean: number; /** How far the trunk shows into the crown. */ into: number; stems?: boolean }
const grows = (h: [number, number], w: [number, number], full: number, clear: number, spread: [number, number], more: Partial<Growth> = {}): Growth => ({ h, w, full, clear, spread, lean: 3, into: 0.35, ...more })
const GROWTH: Record<Exclude<TreeKind, 'feather' | 'fan'>, Growth> = {
  plain: grows([3.5, 9], [1.8, 6.5], 18, 0.32, [0.15, 0.15]),
  sycamore: grows([4.5, 15], [2, 9], 20, 0.32, [0.15, 0.18]),
  box: grows([4, 12], [1.6, 6], 18, 0.3, [0.12, 0.15]),
  magnolia: grows([3.5, 10], [1.8, 6.5], 18, 0.28, [0.15, 0.15]),
  fig: grows([3.5, 10], [2.2, 9], 20, 0.3, [0.12, 0.18]),
  evergreen: grows([3, 8.5], [1.8, 6.5], 16, 0.32, [0.18, 0.18]),
  plum: grows([3, 6.5], [1.8, 5.5], 12, 0.36, [0.12, 0.18]),
  cherry: grows([3, 7.5], [1.6, 5.5], 14, 0.34, [0.15, 0.2], { into: 0.12 }),
  narrow: grows([3.5, 12], [1.2, 4.5], 16, 0.25, [0.18, 0.15]),
  elm: grows([3.5, 11], [2, 8.5], 18, 0.32, [0.15, 0.2], { into: 0.2 }),
  red: grows([3, 8.5], [1.8, 7.5], 20, 0.3, [0.15, 0.18], { lean: 6, stems: true }),
  weeping: grows([3, 8.5], [2, 7], 16, 0.33, [0.15, 0.15], { lean: 6, into: 0.6 }),
  olive: grows([2.8, 7], [1.8, 5.5], 14, 0.34, [0.15, 0.2], { lean: 6, stems: true }),
  gum: grows([5, 20], [2, 9], 28, 0.38, [0.2, 0.18], { into: 0.75 }),
  strawberry: grows([3, 7.5], [1.8, 5.5], 14, 0.32, [0.12, 0.15], { stems: true }),
  conifer: grows([4, 16], [2, 9], 30, 0.25, [0.2, 0.18], { lean: 8, into: 0.8 }),
}
/** Larger trunks than this are taken for a slip in the records, except on palms. Inches. */
const BIGGEST = 45
export const isPalm = (kind: TreeKind) => kind === 'feather' || kind === 'fan'

export interface Tree {
  p: Vec; kind: TreeKind
  /** Metres: top, crown width, lowest leaves, top of the trunk, trunk radius. */
  h: number; w: number; clear: number; trunk: number; r: number
  stems: boolean
  /** Radians: how far it leans and which way (0 east), and how the crown is turned. */
  lean: number; toward: number; turn: number
  /** Brightness, then red and blue against green. */
  tint: [number, number, number]
  /** Picks between the models of a kind; for red-flowered trees 0 is in bloom. */
  look: 0 | 1
  /** The trunk was missing from the records, or not to be believed. */
  assumed: boolean
  park: boolean
}
const between = (r: Rng, a: number, b: number) => a + r() * (b - a)

/** Height and width are drawn apart, so two trees with the same trunk still differ in both. */
function grown(p: Vec, kind: TreeKind, inches: number, assumed: boolean, [fh, fw]: [number, number], park: boolean): Tree {
  const r = rng(hash(`${p[0]},${p[1]}`)), a = r(), b = r(), turn = r() * Math.PI * 2, toward = r() * Math.PI * 2, tilt = r()
  const tint: Tree['tint'] = [between(r, 0.88, 1.06), between(r, 0.97, 1.03), between(r, 0.97, 1.03)], look = r() < 0.45 ? 0 : 1
  const base = { p, kind, turn, toward, tint, look, assumed, park, r: clamp(inches * 0.0127, 0.04, 0.45) } as const
  if (kind === 'feather' || kind === 'fan') {
    // The trunk does not tell a palm's height.
    const young = inches < 6, [h0, h1, w0, w1] = kind === 'feather' ? (young ? [3, 5, 3, 4] : [6, 13, 6, 8]) : young ? [3, 6, 2.6, 3.4] : [8, 20, 2.6, 3.4]
    const h = (h0 + a * (h1 - h0)) * fh, head = Math.min(kind === 'feather' ? 3.2 : 2.7, h * 0.5), clear = h - head
    return { ...base, h, w: Math.max(1.2, (w0 + b * (w1 - w0)) * fw), clear, trunk: clear + head * (kind === 'feather' ? 0.46 : 0.42), stems: false, lean: (tilt * 2 * Math.PI) / 180 }
  }
  const g = GROWTH[kind], t = clamp((inches - 2) / (g.full - 2), 0, 1)
  const h = (g.h[0] + (g.h[1] - g.h[0]) * t ** 0.65) * fh * (1 + (a * 2 - 1) * g.spread[0]), w = (g.w[0] + (g.w[1] - g.w[0]) * t ** 0.9) * fw * (1 + (b * 2 - 1) * g.spread[1])
  const tree: Tree = { ...base, h, w: Math.max(1.2, w), clear: clamp(g.clear * h, Math.min(2.5, 0.55 * h), 5.5), trunk: 0, stems: g.stems ?? false, lean: (tilt * g.lean * Math.PI) / 180 }
  // The west wind pushes conifers east; the crown model points that way too.
  if (kind === 'conifer') { tree.toward = (toward - Math.PI) * 0.2; tree.turn = (turn - Math.PI) * 0.2 }
  return tree
}

export interface Kerb { /** From the trunk to the kerb line, metres. */ gap: number; /** A bike or traffic lane runs along the kerb, with no parked cars between. */ lane: boolean; /** Just before a stop line. */ stop: boolean; /** Where a rider looks out for a signal or a stop sign. */ watch: boolean }
/** How far a crown may reach past the kerb, metres, by its lowest leaves. */
export function reachOver(t: Tree, k: Kerb): number {
  if (k.stop) return 0.6
  if (t.clear < 2.4) return k.lane ? 0 : 0.3 // young trees with low leaves
  if (k.lane) return t.clear >= 4.3 && t.h >= 5.5 ? 3.5 : t.h >= 5.5 ? 1.5 : 0.6
  return t.clear >= 4.3 ? 3.5 : t.clear >= 3.5 ? 2.4 : 1.8
}
/** What the street asks of a tree at `p`. */
export function kerbsBy(city: City, p: Vec): { kerbs: Kerb[]; road: Vec | null } {
  const kerbs: Kerb[] = [], graph = city.graph
  let road: Vec | null = null, best = Infinity
  for (const e of graph.around(p, 4)) {
    if (e.src.kind !== 'street') continue
    const h = e.line.nearest(p), left = h.side > 0, gap = h.d - (left ? e.section.left : e.section.right)
    if (gap > 8) continue
    const outer = e.section.strips.find((s) => (left ? Math.abs(s.to - e.section.left) < 0.01 : Math.abs(s.from + e.section.right) < 0.01))
    const dir = left ? -1 : 1, ahead = dir === 1 ? e.line.length - e.trimB - h.s : h.s - e.trimA, control = graph.approachOf(e.id, dir)
    const ruled = Boolean(control && (graph.junctions[control.junction].signal || control.control === 'stop'))
    kerbs.push({ gap, lane: outer !== undefined && outer.kind !== 'park', stop: ahead < 15 && ruled, watch: ahead < 40 && ruled })
    if (h.d < best) { best = h.d; road = h.p }
  }
  return { kerbs, road }
}
const SLIM = new Set<TreeKind>(['narrow', 'gum', 'conifer', 'box', 'sycamore'])
/** Lifts and narrows a street tree so that signs, signals and riders stay in view. The trunk never moves. */
function prune(t: Tree, kerbs: Kerb[], road: Vec | null, wall: number) {
  // Red flowers beside a red light could be taken for one.
  if (t.kind === 'red' && kerbs.some((k) => k.watch)) t.look = 1
  if (!isPalm(t.kind)) {
    if (kerbs.some((k) => k.stop)) { t.h = Math.max(t.h, 5); t.clear = Math.max(t.clear, 3.2) }
    if (kerbs.some((k) => k.lane) && t.h >= 5.5) t.clear = Math.max(t.clear, 3.5)
    t.w = Math.min(t.w, 2 * (wall + 0.8))
  }
  // A crown cut narrow is cut lower too, or it would look stretched. A lower tree may reach less far, so look twice.
  for (let pass = 0; pass < 2; pass++) {
    for (const k of kerbs) t.w = Math.min(t.w, 2 * (k.gap + reachOver(t, k)))
    t.w = Math.max(1.2, t.w)
    if (!isPalm(t.kind)) t.h = Math.min(t.h, t.clear + t.w * (SLIM.has(t.kind) ? 2.6 : 1.15))
  }
  if (road && Math.cos(t.toward) * (road[0] - t.p[0]) + Math.sin(t.toward) * (road[1] - t.p[1]) > 0) t.lean = Math.min(t.lean, (2 * Math.PI) / 180)
}

const toEdge = (p: Vec, a: Vec, b: Vec) => { const ex = b[0] - a[0], ey = b[1] - a[1], t = clamp(((p[0] - a[0]) * ex + (p[1] - a[1]) * ey) / (ex * ex + ey * ey || 1), 0, 1); return Math.hypot(p[0] - a[0] - ex * t, p[1] - a[1] - ey * t) }

/** Trunks we believe, in inches, or 0. */
const believed = (inches: number, kind: TreeKind) => (inches > BIGGEST && !isPalm(kind) ? 0 : inches)
export function streetTrees(city: City): Tree[] {
  const { trees, species } = city.data, kinds = species.map((s) => { const k = treeKind(s); return k === 'none' || k === 'unnamed' ? 'plain' : k }), factors = species.map(factorOf)
  const known = new Map<TreeKind, number[]>(), walls = new Grid<PackCity['buildings'][number]>(20)
  for (const [, , inches, s] of trees) { const d = believed(inches, kinds[s]); if (d) (known.get(kinds[s]) ?? known.set(kinds[s], []).get(kinds[s])!).push(d) }
  const middle = new Map([...known].map(([k, l]) => [k, l.sort((a, b) => a - b)[l.length >> 1]]))
  for (const b of city.data.buildings) { const xs = b.ring.map((p) => p[0]), ys = b.ring.map((p) => p[1]); walls.add(b, Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)) }
  return trees.map(([x, y, inches, s]) => {
    const p: Vec = [x, y], kind = kinds[s], d = believed(inches, kind), guess = d || (middle.get(kind) ?? 6) * between(rng(hash(`trunk ${x},${y}`)), 0.7, 1.4)
    const tree = grown(p, kind, guess, !d, factors[s], false), { kerbs, road } = kerbsBy(city, p)
    let wall = 99
    for (const b of walls.around(p, 6)) if (b.h > tree.clear) b.ring.forEach((q, i) => { wall = Math.min(wall, toEdge(p, q, b.ring[(i + 1) % b.ring.length])) })
    prune(tree, kerbs, road, wall)
    return finished(tree)
  })
}
const finished = (t: Tree) => { if (!isPalm(t.kind)) t.trunk = t.clear + (t.h - t.clear) * GROWTH[t.kind as keyof typeof GROWTH].into; return t }

/** What grows in the city's parks, by share. No palms, plums or cherries: a player would take those for something real. */
const PARK: Record<'park' | 'wood', [TreeKind, number][]> = {
  park: [['conifer', 0.25], ['gum', 0.2], ['plain', 0.2], ['fig', 0.15], ['evergreen', 0.1], ['elm', 0.05], ['red', 0.05]],
  wood: [['gum', 0.4], ['conifer', 0.35], ['plain', 0.1], ['fig', 0.1], ['evergreen', 0.05]],
}
/** Trees SCATTERED over parks: no source here maps them one by one. */
export function parkTrees(city: City): Tree[] {
  const out: Tree[] = [], chance = rng(5), { areas, walks } = city.streets, open = areas.filter((o) => o.kind === 'pitch' || o.kind === 'playground'), paths = new Grid<[Vec, Vec]>(20)
  for (const l of walks) l.forEach((q, i) => { if (i) { const o = l[i - 1]; paths.add([o, q], Math.min(o[0], q[0]), Math.min(o[1], q[1]), Math.max(o[0], q[0]), Math.max(o[1], q[1])) } })
  for (const a of areas) {
    if ((a.kind !== 'park' && a.kind !== 'wood') || Math.abs(area(a.ring)) < 900) continue
    const xs = a.ring.map((p) => p[0]), ys = a.ring.map((p) => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0, gap = a.kind === 'wood' ? 9 : 17
    for (let i = 0; i < (w * h) / (gap * gap); i++) {
      const p: Vec = [x0 + chance() * w, y0 + chance() * h], inches = 8 + chance() * 28
      let pick = chance()
      if (!inside(p, a.ring) || [...city.graph.around(p, 6)].some((e) => e.line.nearest(p).d < e.section.left + 3)) continue
      if ([...paths.around(p, 2)].some(([a, b]) => toEdge(p, a, b) < 2) || open.some((o) => inside(p, o.ring))) continue
      const kind = PARK[a.kind].find(([, share]) => (pick -= share) < 0)?.[0] ?? 'plain', t = grown(p, kind, inches, true, [1, 1], true)
      t.h = Math.max(t.h, 5); t.clear = Math.max(t.clear, 3)
      out.push(finished(t))
    }
  }
  return out
}
/** One tree on its own, away from any street: for pictures and tests. */
export const sampleTree = (p: Vec, kind: TreeKind, inches: number): Tree => finished(grown(p, kind, inches, false, [1, 1], false))
