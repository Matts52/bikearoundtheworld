// Park trees. Place, height and width are the laser survey's (USGS, 2023); the kind is assumed from what is written about each park, and the shapes are our own.
import * as THREE from 'three/webgpu'
import type { Vec } from '../geo/coords.ts'
import { rng } from '../geo/random.ts'
import type { City } from '../world/city.ts'
import type { ParkTree, TreeKind } from '../world/pack.ts'
import { PART } from './air.ts'
import type { AddPool, Item, Pool } from './pool.ts'
import { merge, paint, rod } from './shapes.ts'
import { pose } from './place.ts'

/** Drawn 10 m tall with a crown 3 m in radius, then stretched to fit. `base` is where the leaves begin, as a share of the height. */
interface Shape { base: number; build: (chance: () => number, fine: boolean) => THREE.BufferGeometry }
/** How much taller to build each lump, so that it is round again once a low, wide tree has been pressed into shape. */
let round = 1
type P3 = [number, number, number]
/** A lump of leaves: uneven, darker underneath. Fine ones have 80 faces and far ones 20. */
const leaves = (at: P3, r: number, squash: number, colour: string, chance: () => number, fine: boolean, rough = 0.34) => {
  squash *= round
  const g = new THREE.IcosahedronGeometry(1, fine ? 1 : 0), p = g.attributes.position, seen = new Map<string, number>()
  for (let i = 0; i < p.count; i++) { const k = `${p.getX(i).toFixed(2)},${p.getY(i).toFixed(2)},${p.getZ(i).toFixed(2)}`; if (!seen.has(k)) seen.set(k, 1 - rough / 2 + chance() * rough); const s = seen.get(k)!; p.setXYZ(i, p.getX(i) * s * r, p.getY(i) * s * r * squash, p.getZ(i) * s * r) }
  g.computeVertexNormals()
  const out = paint(g, colour, PART.leaf), c = out.attributes.color, q = out.attributes.position
  for (let i = 0; i < c.count; i++) { const light = 0.62 + 0.48 * Math.min(1, Math.max(0, q.getY(i) / (r * squash) / 2 + 0.5)); c.setXYZ(i, c.getX(i) * light, c.getY(i) * light, c.getZ(i) * light) }
  return out.translate(...at)
}
/** A stem that narrows from r0 to r1. */
const stem = (a: P3, b: P3, r0: number, r1: number, colour: string, sides = 6) => rod(a, b, r0, colour, sides, r1)
/** A broken lump, flat-faced like chert. */
export const boulder = (seed: number, colour: string) => {
  const c = rng(seed), g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position, seen = new Map<string, number>()
  for (let i = 0; i < p.count; i++) { const k = `${p.getX(i).toFixed(2)},${p.getY(i).toFixed(2)},${p.getZ(i).toFixed(2)}`; if (!seen.has(k)) seen.set(k, 0.72 + c() * 0.5); const s = seen.get(k)!; p.setXYZ(i, p.getX(i) * s, p.getY(i) * s, p.getZ(i) * s) }
  g.computeVertexNormals()
  const out = paint(g, colour), q = out.attributes.color
  for (let i = 0; i < q.count; i += 3) { const v = 0.75 + c() * 0.45; for (let j = i; j < i + 3; j++) q.setXYZ(j, q.getX(j) * v, q.getY(j) * v, q.getZ(j) * v) }
  return out
}

const pick = (list: string[], chance: () => number) => list[Math.floor(chance() * list.length)]
/** Lumps spread over a flattened disc, for crowns that grow in layers. */
const layer = (n: number, y: number, reach: number, r: number, squash: number, colours: string[], chance: () => number, fine: boolean) => Array.from({ length: n }, (_, i) => { const a = (i / n) * 6.283 + chance() * 0.9, d = reach * (0.45 + chance() * 0.55); return leaves([Math.cos(a) * d, y + (chance() - 0.5) * r * 0.7, Math.sin(a) * d], r * (0.8 + chance() * 0.4), squash, pick(colours, chance), chance, fine) })

export const TREES: Record<TreeKind, Shape> = {
  // Monterey cypress: a stout leaning trunk that forks, under dark flat shelves of leaves.
  cypress: { base: 0.3, build: (c, f) => merge([stem([0, -1, 0], [0.25, 3.4, 0.1], 0.32, 0.2, '#6d5a4a', 7), stem([0.25, 3.3, 0.1], [1.5, 6.6, 0.4], 0.20, 0.14, '#6d5a4a', 5), stem([0.25, 3.3, 0.1], [-1.2, 7, -0.6], 0.20, 0.14, '#6d5a4a', 5),
    ...layer(5, 4.8, 2.1, 1.15, 0.55, ['#3a5436', '#435f3b'], c, f), ...layer(5, 6.9, 1.9, 1.2, 0.55, ['#435f3b', '#4c6a41'], c, f), ...layer(3, 8.7, 1, 1.25, 0.6, ['#4c6a41', '#557547'], c, f)]) },
  // Pine: a straight trunk and separate rounded tufts, open enough to see through.
  pine: { base: 0.38, build: (c, f) => merge([stem([0, -1, 0], [0.1, 8.6, 0], 0.24, 0.17, '#5e4a3c', 6), ...[0.5, 2.4, 4.4].map((a, i) => stem([0.05, 4.4 + i * 1.2, 0], [Math.cos(a) * 1.9, 5.3 + i * 1.2, Math.sin(a) * 1.9], 0.08, 0.06, '#5e4a3c', 4)),
    ...layer(4, 5.2, 2, 0.95, 0.75, ['#40602f', '#4a6b36'], c, f), ...layer(4, 7, 1.6, 1, 0.8, ['#4a6b36', '#557840'], c, f), ...layer(2, 8.7, 0.5, 1.1, 0.95, ['#557840'], c, f)]) },
  // Blue gum: a tall pale trunk, bare for half its height, and loose grey-green masses at the top.
  eucalyptus: { base: 0.45, build: (c, f) => merge([stem([0, -1, 0], [0.06, 1.2, 0], 0.27, 0.2, '#a08e76', 7), stem([0.06, 1.2, 0], [0.25, 5.4, 0.1], 0.2, 0.14, '#beb098', 7), stem([0.25, 5.3, 0.1], [1.1, 8.4, 0.5], 0.14, 0.10, '#cabfa9', 5), stem([0.25, 5, 0.1], [-1, 8, -0.4], 0.15, 0.10, '#bcae95', 5), stem([0.2, 4.4, 0], [-0.2, 7, 1.3], 0.10, 0.07, '#cabfa9', 4),
    ...layer(4, 5.9, 2, 1, 0.95, ['#6b8064', '#5e7459'], c, f), ...layer(5, 7.5, 1.7, 1.1, 1, ['#73886a', '#647a5e'], c, f), ...layer(2, 9, 0.6, 1, 0.95, ['#7f9474'], c, f)]) },
  // Coast live oak: low, wide and dark, on several bent stems.
  oak: { base: 0.24, build: (c, f) => merge([stem([0, -1, 0], [0.5, 4, 0.3], 0.26, 0.18, '#544a40', 6), stem([0, 0.2, 0], [-1.3, 4.4, 0.4], 0.20, 0.14, '#544a40', 5), stem([0.1, 0.8, 0], [0.3, 4.6, -1.3], 0.17, 0.12, '#5d5246', 5),
    ...layer(5, 4.4, 2.1, 1.3, 0.95, ['#3d5230', '#465c35'], c, f), ...layer(4, 6.6, 1.5, 1.5, 1, ['#4b6338', '#536d3d'], c, f), leaves([0.1, 8.3, 0], 1.5, 0.95, '#587342', c, f)]) },
  broadleaf: { base: 0.27, build: (c, f) => merge([stem([0, -1, 0], [0.05, 4.4, 0], 0.18, 0.13, '#66564a', 6), stem([0, 2.8, 0], [1.1, 5.2, 0.5], 0.09, 0.06, '#66564a', 4), stem([0, 3, 0], [-1, 5.4, -0.4], 0.09, 0.06, '#66564a', 4),
    ...layer(5, 4.8, 1.8, 1.25, 1, ['#5f8240', '#6b8f48'], c, f), ...layer(4, 7, 1.35, 1.35, 1, ['#6b8f48', '#779b52'], c, f), leaves([0, 8.6, 0], 1.3, 1, '#82a75b', c, f)]) },
  blossom: { base: 0.27, build: (c, f) => merge([stem([0, -1, 0], [0, 4.2, 0], 0.17, 0.12, '#594840', 6), ...layer(5, 5, 1.8, 1.25, 1, ['#7d5261', '#915f70'], c, f), ...layer(4, 7.2, 1.3, 1.4, 1, ['#a06d80', '#b9899a'], c, f)]) },
  bush: { base: 0, build: (c, f) => merge([...layer(4, 3.5, 1.6, 1.5, 0.95, ['#4c5f35', '#5a6d3c', '#66703f'], c, f), leaves([0, 6, 0], 1.9, 0.95, '#66794a', c, f)]) },
  // Chert lies in tilted beds: slabs that lean the same way, most of each one under the ground.
  boulder: { base: 0, build: (c) => { const n = Math.floor(c() * 99); return merge(['#a0694a', '#87533a', '#b3835e', '#94593d', '#a87350'].map((tint, i) => { const s = 1 - i * 0.12; return boulder(n + i, tint).scale(2.3 * s, 9 * s, 1.35).rotateX(0.22).translate((c() - 0.5) * 1.2, 1 - i * 0.6, (i - 2) * 0.95) })) } },
  // Canary Island date palm: a thick trunk and a round head of arching fronds.
  palm: { base: 0.55, build: (c, f) => merge([stem([0, -1, 0], [0, 7.4, 0], 0.40, 0.28, '#7d6b57', f ? 9 : 6), stem([0, 7, 0], [0, 7.9, 0], 0.62, 0.43, '#8a6f45', f ? 9 : 6),
    ...Array.from({ length: f ? 26 : 12 }, (_, i) => { const up = [0.95, 0.45, -0.1][i % 3], a = i * 2.4 + c() * 0.3, L = 3, half = f ? 0.24 : 0.42, colour = pick(['#5d7a3c', '#6b8944', '#4f6b36'], c)
      const at = (t: number, s: number): P3 => { const d = L * t, y = 7.7 + up * d - 0.32 * d * d; return [Math.cos(a) * d - Math.sin(a) * s, y, Math.sin(a) * d + Math.cos(a) * s] }, pts: number[] = []
      for (let k = 0; k < 3; k++) { const t0 = k / 3, t1 = (k + 1) / 3, w0 = half * Math.sin(Math.PI * (0.15 + t0 * 0.8)), w1 = half * Math.sin(Math.PI * (0.15 + t1 * 0.8)); for (const q of [at(t0, -w0), at(t1, -w1), at(t1, w1), at(t0, -w0), at(t1, w1), at(t0, w0)]) pts.push(...q) }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); g.computeVertexNormals(); return paint(g, colour) })]) },
}

/** Park trees, tile by tile: a fine shape close by and a plain one far off. Two builds of each kind, one for slim trees and one for wide ones. */
export class ParkTrees {
  private city: City
  private pools: { pool: Pool; kind: TreeKind; look: number }[] = []
  constructor(city: City, pool: AddPool, leafy: THREE.Material, farLeafy: THREE.Material, matt: THREE.Material) {
    this.city = city
    for (const kind of Object.keys(TREES) as TreeKind[]) {
      const shape = city.data.treeShapes[kind], rock = kind === 'boulder'
      if (!shape) continue
      for (const look of [0, 1]) {
        round = kind === 'palm' ? 1 : Math.min(2.4, Math.max(0.8, 10 / 3 / shape[1 + look]))
        const make = (fine: boolean) => TREES[kind].build(rng(look + 11), fine)
        this.pools.push({ kind, look, pool: pool([{ geometry: make(true), material: rock ? matt : leafy, tinted: true }], { reach: 640, farShadow: false, far: rock ? undefined : [{ geometry: make(false), material: farLeafy, tinted: true }] }) })
      }
    }
  }
  /** The trees of one tile, by the pool each belongs in. */
  *build(trees: ParkTree[]): Generator<void, [Pool, Item[]][]> {
    const g = this.city.graph, out = this.pools.map((p): [Pool, Item[]] => [p.pool, []])
    for (const [n, tree] of trees.entries()) {
      if (n % 40 === 39) yield
      const [x, y, h, , kind] = tree, { base } = TREES[kind], look = h / tree[3] < this.city.data.treeShapes[kind]![0] ? 0 : 1, c = rng(Math.round(x * 100 + y * 7)), p: Vec = [x, y]
      let r = tree[3]
      // Low branches never reach over a street or a path: a rider has to see, and to fit.
      if (base > 0 && h * base < 3.4) for (const e of g.around(p, r + 12)) if (e.src.kind !== 'freeway') r = Math.min(r, Math.max(0.9, e.line.nearest(p).d - Math.max(e.section.left, e.section.right) - 0.3))
      const m = pose(x, this.city.ground.height(x, y) - 0.1, y, kind === 'boulder' ? 0.6 + c() * 0.5 : c() * 6.283).clone().scale(new THREE.Vector3(r / 3, h / 10, r / 3)), v = 0.84 + c() * 0.22
      out[this.pools.findIndex((q) => q.kind === kind && q.look === look)][1].push({ p, m, c: new THREE.Color(v * (0.96 + c() * 0.08), v, v * (0.94 + c() * 0.08)) })
    }
    return out
  }
}
