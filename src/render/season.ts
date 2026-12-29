// What time of year it is in each city, by kind of tree. INVENTED: no record says what colour a tree is today. Change a row here and every tree, billboard and fallen leaf follows.
import type { StreetKind } from '../world/street-trees.ts'

/** `green` before a leaf turns, `turned` after (one of them for each tree). `gone`: how far along the trees are, from the last to the first, 0 to 1. `bare`: how many of their leaves have dropped, the same way. */
export interface Turn { green: string; turned: string[]; gone: [number, number]; bare: [number, number] }
export interface Season { kinds: Partial<Record<StreetKind, Turn>>; rest: Turn; /** Fallen leaves on the ground, 0 to 1. */ litter: number; shrubs: Turn; grass: [string, string] }
const turn = (green: string, turned: string[], gone: [number, number], bare: [number, number] = [0, 0]): Turn => ({ green, turned, gone, bare }), still = (green: string, turned = '#a09a4a', gone: [number, number] = [0, 0.16]) => turn(green, [turned], gone)

/** Kinds that stay green under snow. */
export const EVERGREEN: ReadonlySet<StreetKind> = new Set<StreetKind>(['box', 'magnolia', 'fig', 'evergreen', 'olive', 'gum', 'strawberry', 'conifer', 'pine', 'spruce', 'feather', 'fan'])
/** Kinds whose colours hardly change, the same in every city. */
const EVER: Season['kinds'] = {
  box: still('#4f6b2c', '#8f8a3a'), magnolia: still('#3f5a28', '#8a7434'), fig: still('#37521f'), evergreen: still('#4c662c'), olive: still('#77805a', '#a3a583', [0.1, 0.5]), gum: still('#667350', '#a0895c', [0.05, 0.35]), strawberry: still('#45622a', '#9b5a34'), conifer: still('#35491f', '#6b6a34'), pine: still('#48602e', '#7d7a3e'), spruce: still('#48604a', '#5d7257', [0, 0.5]),
  feather: still('#5a6f35', '#a58f52', [0.05, 0.25]), fan: still('#627a38', '#a5925a', [0.05, 0.3]), red: turn('#4d5f3c', ['#a4252a'], [0.42, 0.5]), weeping: still('#66803a', '#a9a04a'), plum: turn('#4a2530', ['#6d3540'], [0.2, 0.7]),
}
export const SEASONS: Record<string, Season> = {
  // The last days of October and the first of November.
  'new-york': {
    kinds: { ...EVER,
      sycamore: turn('#717c34', ['#b98f34', '#a87a35', '#c7a03a'], [0.3, 0.95], [0, 0.42]), locust: turn('#93a03a', ['#e0b02c', '#d9a52e'], [0.55, 1], [0.05, 0.6]), oak: turn('#56702e', ['#a4512a', '#8f3b22', '#b0702f'], [0.25, 1], [0, 0.18]), maple: turn('#7d8a34', ['#c9461d', '#dd8322', '#e0a52a', '#b5301d'], [0.35, 1], [0, 0.5]),
      linden: turn('#6f8436', ['#cda42e', '#b98a30'], [0.4, 1], [0.05, 0.6]), pear: turn('#4a6a2e', ['#8f3422', '#b5522a', '#7a2a26'], [0.05, 0.8], [0, 0.1]), ginkgo: turn('#aeb03a', ['#f0c22a', '#eab824'], [0.6, 1], [0, 0.45]), elm: turn('#7c8434', ['#c98f2c', '#b46f2c', '#a8512a'], [0.35, 1], [0, 0.45]),
      ash: turn('#84903a', ['#d2ae38', '#a88430'], [0.5, 1], [0.1, 0.65]), cherry: turn('#75803a', ['#c9672a', '#b8452a'], [0.4, 1], [0.15, 0.7]), narrow: turn('#64803a', ['#c08a32'], [0.2, 0.9], [0, 0.3]), plain: turn('#6f8038', ['#c39030', '#b2642c'], [0.3, 1], [0, 0.5]), spruce: still('#3d5236', '#5a6b48', [0, 0.4]) },
    rest: turn('#6f8038', ['#c39030'], [0.3, 1], [0, 0.4]), litter: 1, shrubs: turn('#4a6230', ['#b5562c', '#c99a30'], [0, 0.55]), grass: ['#5f7332', '#9a8f4c'],
  },
  // A dry, mild autumn: most trees never lose their leaves.
  'sf-wiggle': {
    kinds: { ...EVER, sycamore: turn('#6d7d36', ['#a88a3c'], [0.15, 0.6], [0, 0.18]), ginkgo: turn('#93a03a', ['#d9b435'], [0.2, 0.9], [0, 0.1]), pear: turn('#55702f', ['#9a4a2a'], [0, 0.45]), maple: turn('#6f8036', ['#bf5a28'], [0.1, 0.6], [0, 0.1]), elm: turn('#66803a', ['#b09a3c'], [0.05, 0.4]), cherry: turn('#64783a', ['#b8702f'], [0.1, 0.6], [0, 0.3]), locust: still('#879a42', '#c9ae42', [0, 0.4]) },
    rest: turn('#5d7634', ['#a9983f'], [0, 0.35]), litter: 0.22, shrubs: turn('#5a6b3a', ['#a08a4a'], [0, 0.4]), grass: ['#7a7f3c', '#b5a562'],
  },
  // Late September: gold from the river up.
  saskatoon: {
    kinds: { ...EVER, elm: turn('#7f8f38', ['#d9b032', '#cfa22c'], [0.2, 0.9], [0, 0.15]), ash: turn('#9aa23c', ['#e6c038', '#d8ad30'], [0.45, 1], [0, 0.4]), maple: turn('#85923a', ['#dca92e', '#d07a28'], [0.3, 1], [0, 0.25]), linden: turn('#74883a', ['#cdaa36'], [0.1, 0.8]), narrow: turn('#93a03c', ['#ecc435', '#e2b32e'], [0.4, 1], [0, 0.3]) },
    rest: turn('#7f8f3a', ['#d8b036'], [0.2, 0.9], [0, 0.15]), litter: 0.6, shrubs: turn('#5a6e36', ['#b04a2c', '#d2a436'], [0.1, 0.8]), grass: ['#76803c', '#b8a45c'],
  },
  // Dark and dusty: what grows here is watered, and stands in full sun. By eye, after dated summer photos of the hill and the seafront.
  baku: { kinds: { ...EVER, sycamore: still('#4a6229', '#8b863e', [0, 0.25]), elm: still('#435a26'), pine: still('#364a24', '#5f6233'), conifer: still('#293a19', '#4c5229'), olive: still('#626c4a', '#8a8d6a', [0.1, 0.5]), feather: still('#4a5e2d', '#8c7b46', [0.05, 0.25]) }, rest: still('#475f28', '#7f7f3c'), litter: 0.08, shrubs: still('#40552a'), grass: ['#74803c', '#b3a25e'] },
}
export const seasonOf = (city: string): Season => SEASONS[city] ?? SEASONS['sf-wiggle']
