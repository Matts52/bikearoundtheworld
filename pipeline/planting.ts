// What grows in each park, in our own words from what has been written about it. The laser survey gives place, height and width; it cannot name a tree.
// So the kind of every single tree is ASSUMED: drawn by chance from the mix of its park, by height. Shares need not add up to one.
import type { TreeKind } from '../src/world/pack.ts'

export type Mix = Partial<Record<TreeKind, number>>
/** Tall is over 16 m, middle 8 to 16 m, low under 8 m. `says` is all that the source supports; the shares, and any kind it does not name, are our guess. */
export interface Planting { tall: Mix; middle: Mix; low: Mix; source: string; says: string }
const wiki = (page: string) => `https://en.wikipedia.org/wiki/${page}`, photos = (of: string) => `https://commons.wikimedia.org/wiki/Category:${of}`

export const PLANTING: Record<string, Planting> = {
  Panhandle: { tall: { eucalyptus: 5, cypress: 3, pine: 3, broadleaf: 2 }, middle: { cypress: 3, pine: 3, broadleaf: 4 }, low: { broadleaf: 3, oak: 1 }, source: wiki('Panhandle_(San_Francisco)'), says: 'planted in the 1870s with pine, cypress and eucalyptus, then hundreds of other kinds' },
  'Golden Gate Park': { tall: { eucalyptus: 3, pine: 3, cypress: 3 }, middle: { pine: 3, cypress: 3, eucalyptus: 1, broadleaf: 2 }, low: { broadleaf: 3, oak: 1 }, source: wiki('Golden_Gate_Park'), says: 'blue gum eucalyptus, Monterey pine and Monterey cypress were the most planted in the late 1800s' },
  'Buena Vista Park': { tall: { eucalyptus: 3, cypress: 3, pine: 3 }, middle: { oak: 6, cypress: 1, pine: 1 }, low: { oak: 1 }, source: 'https://michael-sullivan-5sbn.squarespace.com/blog/2021/3/1/buena-vista-social-distancing-tree-tour-2-28-21', says: 'a grove of coast live oak. Tall conifers and pale trunks are from photos of January 2024 on Wikimedia Commons' },
  'Alamo Square': { tall: { cypress: 7, pine: 2 }, middle: { cypress: 5, pine: 2, broadleaf: 2 }, low: { cypress: 2, oak: 2, broadleaf: 3 }, source: photos('Alamo_Square,_San_Francisco'), says: 'photos show large dark conifers on the hill, which we take for Monterey cypress' },
  'Duboce Park': { tall: { cypress: 1 }, middle: { cypress: 2, broadleaf: 5 }, low: { broadleaf: 5, blossom: 3 }, source: 'https://friendsofdubocepark.org/archive/the-trees-of-duboce-park/', says: 'plums on the Scott Street side, and cypress' },
  'Mission Dolores Park': { tall: { palm: 1 }, middle: { palm: 5, broadleaf: 1 }, low: { broadleaf: 2, palm: 1 }, source: 'https://burritojustice.com/2009/07/31/know-your-trees', says: 'palms, in the park and along Dolores Street' },
  'Corona Heights Park': { tall: { cypress: 2, pine: 2, eucalyptus: 1 }, middle: { oak: 3, broadleaf: 2, cypress: 1, pine: 1 }, low: { oak: 3, broadleaf: 1 }, source: wiki('Corona_Heights_Park'), says: 'mostly bare red chert, with native plants and others from elsewhere. It names no tree' },
}
/** Parks we have read nothing about. */
export const ELSEWHERE: Planting = { tall: { cypress: 2, pine: 2, eucalyptus: 1 }, middle: { broadleaf: 3, cypress: 1, oak: 1 }, low: { broadleaf: 3, oak: 1 }, source: '', says: '' }
