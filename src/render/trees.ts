// Park trees. Place, height and width are the laser survey's (USGS, 2023); the kind is assumed from what is written about each park, and the shapes are our own.
import * as THREE from 'three/webgpu'
import type { Vec } from '../geo/coords.ts'
import { rng } from '../geo/random.ts'
import type { City } from '../world/city.ts'
import type { ParkTree, TreeKind } from '../world/pack.ts'
import type { StreetKind } from '../world/street-trees.ts'
import type { FormName } from './grow.ts'
import { type Grove, type Planted, planted } from './grove.ts'
import { pose } from './place.ts'
import type { AddPool, Item, Pool } from './pool.ts'
import { EVERGREEN, seasonOf } from './season.ts'
import { merge, paint } from './shapes.ts'
import { dressed, looksOf, turnOf } from './street-trees.ts'

/** A broken lump, flat-faced like chert. */
export const boulder = (seed: number, colour: string) => {
  const c = rng(seed), g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position, seen = new Map<string, number>()
  for (let i = 0; i < p.count; i++) { const k = `${p.getX(i).toFixed(2)},${p.getY(i).toFixed(2)},${p.getZ(i).toFixed(2)}`; if (!seen.has(k)) seen.set(k, 0.72 + c() * 0.5); const s = seen.get(k)!; p.setXYZ(i, p.getX(i) * s, p.getY(i) * s, p.getZ(i) * s) }
  g.computeVertexNormals()
  const out = paint(g, colour), q = out.attributes.color
  for (let i = 0; i < q.count; i += 3) { const v = 0.75 + c() * 0.45; for (let j = i; j < i + 3; j++) q.setXYZ(j, q.getX(j) * v, q.getY(j) * v, q.getZ(j) * v) }
  return out
}


/** Chert lies in tilted beds: slabs that lean the same way, most of each one under the ground. Drawn 10 m tall with a radius of 3 m, then stretched to fit. */
const chert = (c: () => number) => { const n = Math.floor(c() * 99); return merge(['#a0694a', '#87533a', '#b3835e', '#94593d', '#a87350'].map((tint, i) => { const s = 1 - i * 0.12; return boulder(n + i, tint).scale(2.3 * s, 9 * s, 1.35).rotateX(0.22).translate((c() - 0.5) * 1.2, 1 - i * 0.6, (i - 2) * 0.95) })) }
/** The model for each kind, the kind whose season it shares, and where the leaves begin as a share of the height. */
const PARK: Record<Exclude<TreeKind, 'boulder'>, { form: FormName; as: StreetKind; base: number }> = {
  cypress: { form: 'cypress', as: 'conifer', base: 0.3 }, pine: { form: 'pine', as: 'pine', base: 0.38 }, eucalyptus: { form: 'gum', as: 'gum', base: 0.42 }, oak: { form: 'fig', as: 'fig', base: 0.22 },
  broadleaf: { form: 'round', as: 'plain', base: 0.27 }, blossom: { form: 'cherry', as: 'plum', base: 0.27 }, bush: { form: 'bush', as: 'evergreen', base: 0 }, palm: { form: 'feather', as: 'feather', base: 0.6 },
}
/** Park trees, tile by tile. */
export class ParkTrees {
  private city: City; private grove: Grove; private rocks: Pool[]
  constructor(city: City, pool: AddPool, grove: Grove, matt: THREE.Material) {
    this.city = city; this.grove = grove
    this.rocks = city.data.treeShapes.boulder ? [0, 1].map((look) => pool([{ geometry: chert(rng(look + 11)), material: matt, tinted: true }], { reach: 640, farShadow: false })) : []
  }
  /** The trees of one tile. They join those of the streets in `street`, since both stand in one grove; rocks are returned with the pool each belongs in. */
  *build(trees: ParkTree[], street: Planted[]): Generator<void, [Pool, Item[]][]> {
    const g = this.city.graph, list: Planted[] = [], rocks: Item[][] = this.rocks.map(() => []), season = seasonOf(this.city.info.id)
    for (const [n, tree] of trees.entries()) {
      if (n % 40 === 39) yield
      const [x, y, h, , kind] = tree, c = rng(Math.round(x * 100 + y * 7)), p: Vec = [x, y]; let r = tree[3]
      if (kind === 'boulder') { const v = 0.84 + c() * 0.22; rocks[c() < 0.5 ? 0 : 1]?.push({ p, m: pose(x, this.city.ground.height(x, y) - 0.1, y, 0.6 + c() * 0.5).clone().scale(new THREE.Vector3(r / 3, h / 10, r / 3)), c: new THREE.Color(v, v, v) }); continue }
      const { form, as, base } = PARK[kind]
      // Low branches never reach over a street or a path: a rider has to see, and to fit.
      if (base > 0 && h * base < 3.4) for (const e of g.around(p, r + 12)) if (e.src.kind !== 'freeway') r = Math.min(r, Math.max(0.9, e.line.nearest(p).d - Math.max(e.section.left, e.section.right) - 0.3))
      const v = 0.86 + c() * 0.22
      list.push(planted({ form, look: Math.floor(c() * looksOf(form)), p, foot: this.city.ground.height(x, y) - 0.08, wide: r * 2, high: h * (1 - base), clear: Math.max(0.06, h * base), r: Math.min(0.75, Math.max(0.05, h * 0.017)), turn: c() * 6.283, lean: [(c() - 0.5) * 0.08, (c() - 0.5) * 0.08], ever: EVERGREEN.has(as), ...dressed(turnOf(season, as), c, [v, 0.96 + c() * 0.08, 0.94 + c() * 0.08]) }))
    }
    yield* this.grove.ready(list); street.push(...list)
    return [...this.rocks.map((pool, i): [Pool, Item[]] => [pool, rocks[i]])]
  }
}
