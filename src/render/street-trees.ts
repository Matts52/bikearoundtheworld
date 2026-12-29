// Street trees: which model stands for each kind, how big, and in what colour of the season. What stands where, and how big, comes from src/world/street-trees.ts; the season is ours (season.ts).
import * as THREE from 'three/webgpu'
import { rng } from '../geo/random.ts'
import type { Ground } from '../world/ground.ts'
import { type StreetKind, type Tree } from '../world/street-trees.ts'
import type { FormName } from './grow.ts'
import { type Grove, type Planted, planted } from './grove.ts'
import { EVERGREEN, type Season, seasonOf, type Turn } from './season.ts'

/** The model of each kind. */
export const MODEL: Record<StreetKind, FormName> = { plain: 'round', sycamore: 'plane', box: 'box', magnolia: 'magnolia', fig: 'fig', evergreen: 'evergreen', plum: 'cherry', cherry: 'cherry', narrow: 'narrow', elm: 'elm', red: 'red', weeping: 'weeping', olive: 'olive', gum: 'gum', strawberry: 'strawberry', conifer: 'cypress', feather: 'feather', fan: 'fan', locust: 'locust', oak: 'pinOak', maple: 'maple', linden: 'linden', pear: 'pear', ginkgo: 'ginkgo', ash: 'ash', pine: 'pine', spruce: 'spruce' }
/** Kinds with a second model: the commonest. Each costs a few draws, so the others make do with one. */
const TWO = new Set<FormName>(['plane', 'locust', 'pinOak', 'elm', 'box', 'evergreen', 'ash', 'maple'])
export const looksOf = (form: FormName) => (TWO.has(form) ? 2 : 1)

/** The colours of one tree on the day the season table names. `chance` is its own. */
export function dressed(t: Turn, chance: () => number, tint: readonly [number, number, number] = [1, 1, 1]) {
  const gone = t.gone[0] + (t.gone[1] - t.gone[0]) * chance(), late = Math.max(0, chance() * 0.6 + ((gone - t.gone[0]) / Math.max(0.05, t.gone[1] - t.gone[0])) * 0.4), v = tint[0]
  // A tree drops its leaves after they have turned, so the barest are among the furthest gone.
  return { gone, bare: t.bare[0] + (t.bare[1] - t.bare[0]) * late ** 1.6, green: new THREE.Color(t.green).multiply(new THREE.Color(v * tint[1], v, v * tint[2])), turned: new THREE.Color(t.turned[Math.floor(chance() * t.turned.length)]).multiplyScalar(0.9 + chance() * 0.2) }
}
export const turnOf = (s: Season, kind: StreetKind): Turn => s.kinds[kind] ?? s.rest

/** Every street tree in the open tiles. */
export class StreetPools {
  private ground: Pick<Ground, 'height'>; private grove: Grove; private season: Season
  constructor(ground: Pick<Ground, 'height'>, grove: Grove, city: string) { this.ground = ground; this.grove = grove; this.season = seasonOf(city) }
  *items(trees: readonly Tree[]): Generator<void, Planted[]> {
    const list = trees.map((t) => {
      const chance = rng(Math.round(t.p[0] * 90 + t.p[1] * 17)), form = MODEL[t.kind], look = Math.floor(chance() * looksOf(form)), turn = turnOf(this.season, t.kind), dress = dressed(turn, chance, t.tint)
      // Not every red-flowered tree is in bloom, and never one beside a signal (src/world/street-trees.ts).
      if (t.kind === 'red' && t.look === 1) dress.gone = 0
      return planted({ form, look, p: t.p, foot: this.ground.height(t.p[0], t.p[1]), wide: t.w, high: t.h - t.clear, clear: t.clear, r: t.r, turn: t.turn, lean: [Math.sin(t.lean) * Math.cos(t.toward), -Math.sin(t.lean) * Math.sin(t.toward)], ever: EVERGREEN.has(t.kind), ...dress })
    })
    yield; yield* this.grove.ready(list); return list
  }
}
