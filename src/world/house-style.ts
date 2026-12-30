// The style sheet: what the buildings of each city look like, as kinds with weights. A kind is picked from what records say of a building (`Facts`: year, floors, use, walls, colour) and, where they say nothing, from its size, height, street and number.
// Every kind is an ordinary one of its city, never a copy of one house: which house has which is INVENTED unless a record says it.
import type { Facts } from './pack.ts'

/** The photographed walls there are (src/render/stock.ts), and the surfaces beyond them. */
export type WallName = 'brickRed' | 'brickOld' | 'brickDark' | 'brickTan' | 'brickPainted' | 'stone' | 'brownstone' | 'plaster' | 'stucco' | 'concrete' | 'siding' | 'wood' | 'shingles' | 'metal' | 'marble'
/** What fills an opening, how a window is divided, and what is round it: see src/render/facade.ts. */
export type Fill = 'sash' | 'shop' | 'door' | 'garage' | 'curtain' | 'shutter'
export type Panes_ = 'one' | 'two' | 'six' | 'leaves' | 'steel' | 'three' | 'single' | 'tall'
export type Round = 'none' | 'stone' | 'arch' | 'boards'

export interface About {
  facts: Facts; high: number; floors: number; /** Square metres. */ size: number; /** Metres of its longest wall on a street. */ front: number
  /** The class of that street, or null. */ street: string | null; shop: boolean; /** In the part with towers. */ core: boolean; /** Of New York: across the East River. */ across: boolean; /** Of Saskatoon: when most homes around it were built. INFERRED from where it stands (house.ts). Left out: not known, or before the war. */ belt?: 'sixties' | 'eighties' | 'new'
}
export interface Style {
  name: string; /** Made of, by the words records use. */ of: NonNullable<Facts['walls']>
  wall: WallName; tints: string[]; trims: string[]; /** Numbers in FRAMES. */ frames: number[]
  /** Metres from window to window and floor to floor; the opening's width, height and height over the floor. */
  pitch: number; tall: number; win: [number, number, number]; rise?: number; panes: Panes_[]; round: Round; curtain?: true
  top: 'bracket' | 'plain' | 'parapet' | 'eaves' | 'none'
  /** What the ground floor of its main front has: a door up some steps, a door on the level, a wide entrance, garages and a door, a workshop's gates. */
  base: 'stoop' | 'door' | 'lobby' | 'garage' | 'gates'
  /** Another stuff for the ground floor. */ foot?: [WallName, string[]]
  /** How little the weather shows, 0 to 1: pale limestone is washed and cleaned, old brick is not. */ clean?: number; /** The ground floor of the front is cut into deep courses. */ rustic?: true; /** Share of windows in the walls no street looks at, for kinds with windows on every side. */ behind?: number
  /** Walls no street looks at. Left out: the same as the front, with windows on every side. */ flank?: [WallName, string[]]
  doors: string[]
  /** Shares of houses that have them. */ escape?: number; cool?: number; bay?: number; tank?: number; balcony?: number; gable?: number; hip?: number; roofs?: string[]
  weight: (a: About) => number
}
const between = (v: number, a: number, b: number) => (v >= a && v <= b ? 1 : 0), old = (a: About, from: number, to: number) => (a.facts.year ? between(a.facts.year, from, to) * 4 + 0.01 : 1), used = (a: About, ...k: NonNullable<Facts['use']>[]) => (a.facts.use ? (k.includes(a.facts.use) ? 3 : 0.25) : 1)
const COMMON: [WallName, string[]] = ['brickOld', ['#7a4a3c', '#8a5a48', '#6b4a40', '#95705a', '#a08a76', '#8d8378']]
const DOORS = ['#1d2a24', '#2a1c17', '#4b2a1d', '#16191d', '#5a1f1c', '#22324a', '#3a3a38'], STONE = ['#c4b08c', '#b8a486', '#a9927a', '#cfc2a8', '#8a6a55'], TAR = ['#4a4845', '#5b5853', '#6c6963', '#8f8c86', '#a9a7a1', '#3f3d3c']

export const NEW_YORK: Style[] = [
  { name: 'tenement', of: 'brick', wall: 'brickRed', tints: ['#8a5340', '#7b4a3a', '#99644a', '#6b4336', '#8d5a49', '#a47256', '#9b7f68', '#84604f'], trims: STONE, frames: [1, 1, 0, 2], pitch: 2.05, tall: 3.05, win: [1.0, 1.85, 0.72], panes: ['one', 'one', 'two'], round: 'stone', top: 'bracket', base: 'door', foot: ['brownstone', ['#8a7058', '#9c8468', '#6f5a4b']], flank: COMMON, doors: DOORS, escape: 0.72, cool: 0.2, roofs: TAR,
    weight: (a) => 5 * between(a.floors, 4, 7) * (a.front < 26 ? 1 : 0.2) * old(a, 1870, 1915) * used(a, 'walkup', 'mixed') },
  { name: 'old-law tenement with arches', of: 'brick', wall: 'brickOld', tints: ['#805041', '#8f6350', '#6f4639', '#9b6d53', '#ab8463', '#8a7466'], trims: ['#b59a7c', '#c9b898', '#8b5b48'], frames: [1, 0, 5], pitch: 2.0, tall: 3.1, win: [0.98, 1.95, 0.68], rise: 0.16, panes: ['two', 'one'], round: 'arch', top: 'bracket', base: 'door', foot: ['stone', ['#a48e70', '#8f7a62']], flank: COMMON, doors: DOORS, escape: 0.6, cool: 0.18, roofs: TAR,
    weight: (a) => 3 * between(a.floors, 4, 7) * (a.front < 26 ? 1 : 0.2) * old(a, 1865, 1905) * used(a, 'walkup', 'mixed') },
  { name: 'tan brick apartment house', of: 'brick', wall: 'brickTan', tints: ['#b0926a', '#a8845f', '#bca27c', '#c2ad8a', '#9c7a58'], trims: ['#cfc0a2', '#d8cdb4', '#b3a084'], frames: [2, 1, 0], pitch: 2.35, tall: 3.15, win: [1.25, 1.75, 0.8], panes: ['six', 'one'], round: 'stone', top: 'plain', base: 'lobby', foot: ['stone', ['#bfae8f', '#cbbd9f', '#a8977c']], flank: ['brickTan', ['#a18a6c', '#8f7a62', '#b09a7c']], doors: DOORS, escape: 0.25, cool: 0.22, tank: 0.6, roofs: TAR,
    weight: (a) => (a.floors >= 5 ? 2.2 : 0.5) * (a.front > 14 ? 1.5 : 0.7) * old(a, 1900, 1940) * used(a, 'elevator', 'walkup', 'hotel') },
  { name: 'limestone front', of: 'stone', wall: 'stone', tints: ['#c9b996', '#bfae8c', '#d2c6aa', '#b8a78a'], trims: ['#d9cdb2', '#c9ba9a'], frames: [1, 2], pitch: 2.4, tall: 3.4, win: [1.25, 2.05, 0.7], panes: ['one', 'tall'], round: 'stone', top: 'bracket', base: 'lobby', flank: COMMON, doors: DOORS, cool: 0.08, tank: 0.35, roofs: TAR,
    weight: (a) => 0.7 * (a.floors >= 4 ? 1 : 0.4) * old(a, 1890, 1935) * used(a, 'civic', 'office', 'elevator', 'hotel', 'other') },
  { name: 'cast-iron loft', of: 'iron', wall: 'plaster', tints: ['#d6cfbf', '#c2bdb0', '#a9aca6', '#e0dbce', '#8d9490', '#c9b9a0'], trims: ['#d6cfbf', '#c2bdb0', '#b4b3aa'], frames: [0, 1, 7], pitch: 1.95, tall: 3.95, win: [1.48, 2.75, 0.55], rise: 0.18, panes: ['two', 'one'], round: 'stone', top: 'bracket', base: 'door', flank: COMMON, doors: DOORS, escape: 0.55, tank: 0.5, roofs: TAR,
    weight: (a) => (a.across ? 0.15 : 0.8) * between(a.floors, 4, 8) * (a.front < 32 ? 1 : 0.3) * old(a, 1855, 1895) * used(a, 'office', 'factory', 'mixed') },
  { name: 'brick loft', of: 'brick', wall: 'brickDark', tints: ['#8c5c4a', '#7c5142', '#a07258', '#6e4c3e', '#93806c'], trims: ['#b9a88c', '#a89a86'], frames: [2, 1, 4], pitch: 3.1, tall: 3.9, win: [2.3, 2.35, 0.85], rise: 0.14, panes: ['steel'], round: 'arch', top: 'plain', base: 'gates', flank: COMMON, doors: DOORS, escape: 0.45, tank: 0.55, roofs: TAR,
    weight: (a) => (a.size > 450 ? 1.7 : 0.5) * (a.across ? 1.6 : 1) * between(a.floors, 2, 9) * old(a, 1880, 1930) * used(a, 'factory', 'office', 'other') },
  { name: 'brownstone', of: 'brownstone', wall: 'brownstone', tints: ['#7a5341', '#6d4a3c', '#84604c', '#6a4a40'], trims: ['#7a5341', '#8c6852', '#6d4a3c'], frames: [1, 5, 2], pitch: 2.0, tall: 3.25, win: [1.05, 2.1, 0.6], panes: ['one', 'two'], round: 'stone', top: 'bracket', base: 'stoop', flank: COMMON, doors: DOORS, cool: 0.1, roofs: TAR,
    weight: (a) => 4 * between(a.floors, 3, 5) * (a.front < 9 ? 1 : 0) * (a.shop ? 0.1 : 1) * old(a, 1845, 1900) * used(a, 'house', 'walkup') },
  { name: 'brick row house', of: 'brick', wall: 'brickRed', tints: ['#8f5946', '#7e4c3c', '#9a6650', '#a57560', '#86695a'], trims: ['#d6ccb8', '#b9a58a', '#8a6552', '#e2dccd'], frames: [0, 0, 2, 1], pitch: 2.1, tall: 3.0, win: [1.0, 1.75, 0.75], panes: ['six', 'one'], round: 'stone', top: 'plain', base: 'stoop', flank: COMMON, doors: DOORS, cool: 0.14, roofs: TAR,
    weight: (a) => 3.2 * between(a.floors, 2, 4) * (a.front < 10 ? 1 : 0.1) * (a.shop ? 0.3 : 1) * old(a, 1820, 1905) * used(a, 'house', 'walkup') },
  { name: 'painted brick', of: 'brick', wall: 'brickOld', tints: ['#d6d0c4', '#8d8f8e', '#b9b2a4', '#39424a', '#9b4a3a', '#c7bfa8', '#5a6a6c'], trims: ['#e0dacc', '#c9c2b4', '#4a4a48'], frames: [1, 0, 2], pitch: 2.1, tall: 3.0, win: [1.0, 1.7, 0.78], panes: ['one'], round: 'stone', top: 'plain', base: 'door', flank: COMMON, doors: DOORS, escape: 0.25, cool: 0.2, roofs: TAR,
    weight: (a) => (a.across ? 1.7 : 0.9) * between(a.floors, 2, 5) * (a.front < 16 ? 1 : 0.2) * old(a, 1850, 1935) },
  { name: 'vinyl and clapboard house', of: 'wood', wall: 'siding', tints: ['#c9c5ba', '#aab3b6', '#b8ad97', '#8fa0a3', '#d8d4c8', '#a8947e', '#7f8c80', '#c4b48e'], trims: ['#e8e4da', '#dcd6c8'], frames: [0, 0, 1], pitch: 2.2, tall: 2.85, win: [0.95, 1.5, 0.85], panes: ['one'], round: 'boards', top: 'plain', base: 'stoop', flank: ['siding', ['#b8b4aa', '#a9a498', '#9da4a4']], doors: DOORS, cool: 0.25, roofs: TAR,
    weight: (a) => (a.across ? 2.6 : 0) * between(a.floors, 2, 4) * (a.front < 10 ? 1 : 0) * old(a, 1850, 1935) * used(a, 'house', 'walkup') },
  { name: 'postwar red brick slab', of: 'brick', wall: 'brickRed', tints: ['#915946', '#9c6752', '#875344', '#a87560'], trims: ['#b9b2a4', '#c9c3b6'], frames: [4, 0, 1], pitch: 3.0, tall: 2.75, win: [1.75, 1.4, 0.85], panes: ['three', 'leaves', 'one'], round: 'none', top: 'parapet', base: 'lobby', doors: ['#2c3032', '#8d9094'], cool: 0.35, tank: 0.3, roofs: TAR,
    weight: (a) => (a.floors >= 6 ? 2.6 : 0.15) * (a.size > 500 ? 1.6 : 0.4) * old(a, 1940, 1985) * used(a, 'elevator') },
  { name: 'white brick slab', of: 'brick', wall: 'brickPainted', tints: ['#cfccc2', '#c2beb2', '#d8d5cb', '#b7b0a0'], trims: ['#b9b2a4', '#d8d5cb'], frames: [4, 1], pitch: 3.3, tall: 2.8, win: [2.2, 1.5, 0.8], panes: ['three', 'leaves'], round: 'none', top: 'parapet', base: 'lobby', foot: ['marble', ['#4a4a4c', '#5b534c']], doors: ['#2c3032', '#8d9094'], cool: 0.3, balcony: 0.25, tank: 0.3, roofs: TAR,
    weight: (a) => (a.floors >= 7 ? 1.2 : 0.05) * (a.across ? 0.3 : 1) * old(a, 1952, 1978) * used(a, 'elevator') },
  { name: 'new glass and panel block', of: 'glass', wall: 'concrete', tints: ['#6d7276', '#8a8d8c', '#4b5054', '#a8a59c', '#7d6a5a'], trims: ['#2c3032', '#5b6064'], frames: [7, 1, 4], pitch: 2.7, tall: 3.05, win: [2.2, 2.35, 0.35], panes: ['leaves', 'single', 'three'], round: 'none', top: 'parapet', base: 'lobby', doors: ['#2c3032'], balcony: 0.3, roofs: TAR,
    weight: (a) => (a.floors >= 4 ? 0.75 : 0.25) * (a.across ? 1.5 : 1) * (a.facts.year ? (a.facts.year >= 1995 ? 8 : 0.02) : 1) },
  { name: 'curtain wall', of: 'glass', wall: 'metal', tints: ['#56656e', '#47545c', '#6c7c84', '#3b4348', '#7d8a8c'], trims: ['#3b4348', '#8d9498'], frames: [7, 1, 4], pitch: 1.5, tall: 3.8, win: [1.44, 2.75, 0.95], panes: ['single'], round: 'none', curtain: true, top: 'parapet', base: 'lobby', doors: ['#2c3032'], roofs: TAR,
    weight: (a) => (a.high > 45 ? Math.min(4, (a.high - 30) / 25) : 0.06) * (a.facts.year ? (a.facts.year >= 1955 ? 5 : 0.02) : 1) * used(a, 'office', 'hotel') },
  { name: 'masonry tower', of: 'stone', wall: 'stone', tints: ['#c2b292', '#b5a283', '#cbbfa4', '#a58f72', '#d0c8b6'], trims: ['#cfc3a8', '#b9aa8c'], frames: [1, 2], pitch: 2.6, tall: 3.5, win: [1.3, 1.95, 0.85], panes: ['one'], round: 'stone', top: 'plain', base: 'lobby', doors: DOORS, tank: 0.7, roofs: TAR,
    weight: (a) => (a.high > 38 ? 1.8 : 0) * old(a, 1900, 1945) * used(a, 'office', 'hotel', 'elevator') },
  { name: 'one-storey shops', of: 'brick', wall: 'brickTan', tints: ['#a08468', '#8a5a48', '#b0a694', '#77706a', '#94503e'], trims: ['#b9b2a4', '#8a857c'], frames: [4, 1], pitch: 3.4, tall: 3.4, win: [2.2, 1.5, 1], panes: ['leaves'], round: 'none', top: 'parapet', base: 'gates', flank: COMMON, doors: ['#3b4348', '#5a5f60', '#6b2f28', '#2f4a3c'], roofs: TAR,
    weight: (a) => (a.floors <= 2 ? 3 : 0) * (a.high < 8 ? 1 : 0.1) * used(a, 'shop', 'garage', 'factory') },
]

const PAINT = ['#d9d3c4', '#c3c8c4', '#a3b0b4', '#bca98a', '#8c9886', '#66767f', '#ab826c', '#cfc49f', '#6d4f49', '#414b56', '#e2ded3', '#a9998e', '#b7b99a', '#7f93a0', '#c9a27d', '#59655c'], WHITE = ['#ece8dd', '#e2dccd', '#d9d4c8'], SLATE = ['#55504c', '#4a4746', '#64584f', '#5d5f61']
export const SAN_FRANCISCO: Style[] = [
  { name: 'Victorian', of: 'wood', wall: 'siding', tints: PAINT, trims: WHITE, frames: [0, 0, 1], pitch: 2.3, tall: 3.35, win: [0.95, 2.15, 0.62], panes: ['one', 'two'], round: 'boards', top: 'bracket', base: 'garage', flank: ['siding', ['#b3ada2', '#a8a69e', '#beb6a6']], doors: ['#4b2a1d', '#2a1c17', '#5a1f1c', '#22324a', '#1d2a24'], bay: 0.85, gable: 0.28, roofs: SLATE,
    weight: (a) => 3 * between(a.floors, 2, 4) * (a.front < 13 ? 1 : 0.1) * old(a, 1865, 1902) * used(a, 'house', 'walkup', 'mixed') },
  { name: 'Edwardian flats', of: 'wood', wall: 'plaster', tints: PAINT, trims: WHITE, frames: [0, 1], pitch: 2.4, tall: 3.2, win: [1.1, 1.85, 0.72], panes: ['one', 'tall'], round: 'boards', top: 'bracket', base: 'garage', flank: ['siding', ['#b3ada2', '#a8a69e', '#beb6a6']], doors: ['#4b2a1d', '#2a1c17', '#3a3a38'], bay: 0.8, roofs: TAR,
    weight: (a) => 3 * between(a.floors, 2, 4) * (a.front < 18 ? 1 : 0.3) * old(a, 1901, 1922) * used(a, 'house', 'walkup', 'mixed') },
  { name: 'stucco house over a garage', of: 'plaster', wall: 'stucco', tints: ['#d6ccb6', '#c9b99c', '#d9c3a8', '#c7cdc6', '#d8d2c6', '#c4a68c', '#b5bfc4', '#d9d0a8'], trims: WHITE, frames: [0, 1, 4], pitch: 3.0, tall: 3.0, win: [1.75, 1.45, 0.85], panes: ['three', 'leaves'], round: 'none', top: 'plain', base: 'garage', flank: ['stucco', ['#bdb5a6', '#aeaaa2', '#c4bba8']], doors: ['#4b2a1d', '#6b4a35', '#2a1c17'], roofs: TAR,
    weight: (a) => (a.floors <= 3 ? 3 : 0.5) * (a.front < 13 ? 1 : 0.35) * old(a, 1918, 1965) * used(a, 'house', 'walkup') },
  { name: 'stucco apartment house', of: 'plaster', wall: 'stucco', tints: ['#cfc6b4', '#bfb29c', '#c9c4ba', '#b9a58c', '#d6cdb4'], trims: WHITE, frames: [0, 1, 4], pitch: 2.8, tall: 2.95, win: [1.7, 1.5, 0.8], panes: ['leaves', 'three'], round: 'none', top: 'plain', base: 'lobby', flank: ['stucco', ['#bdb5a6', '#aeaaa2']], doors: ['#2a1c17', '#3a3a38'], escape: 0.3, bay: 0.4, roofs: TAR,
    weight: (a) => (a.floors >= 3 ? 1.6 : 0.2) * (a.front > 14 ? 1.6 : 0.4) * old(a, 1915, 1975) * used(a, 'elevator', 'walkup') },
  { name: 'brick commercial block', of: 'brick', wall: 'brickRed', tints: ['#87503f', '#946450', '#a5806a', '#7a5142'], trims: STONE, frames: [2, 1, 0], pitch: 2.9, tall: 3.6, win: [1.75, 2.1, 0.8], panes: ['leaves', 'one'], round: 'stone', top: 'plain', base: 'lobby', flank: COMMON, doors: DOORS, escape: 0.3, roofs: TAR,
    weight: (a) => (a.size > 350 ? 0.9 : 0.15) * (a.core ? 2 : 1) * old(a, 1885, 1930) * used(a, 'office', 'factory', 'mixed', 'hotel') },
  { name: 'terracotta office block', of: 'stone', wall: 'stone', tints: ['#cfc4aa', '#d8d0bc', '#bfae90', '#c7bda6'], trims: ['#d8d0bc', '#c4b698'], frames: [2, 1], pitch: 2.8, tall: 3.7, win: [1.7, 2.1, 0.8], panes: ['leaves', 'one'], round: 'stone', top: 'bracket', base: 'lobby', doors: DOORS, roofs: TAR,
    weight: (a) => (a.high > 17 ? 1.4 : 0.05) * (a.core ? 2.5 : 0.6) * old(a, 1895, 1932) * used(a, 'office', 'hotel', 'civic') },
  { name: 'concrete office block', of: 'concrete', wall: 'concrete', tints: ['#b0aa9c', '#a39d90', '#c0b9a8', '#8f8b84'], trims: ['#a39d90', '#8f8b84'], frames: [7, 1, 4], pitch: 3.1, tall: 3.8, win: [2.3, 2.0, 0.9], panes: ['leaves', 'single'], round: 'none', top: 'parapet', base: 'lobby', doors: ['#2c3032'], roofs: TAR,
    weight: (a) => (a.high > 14 ? 1.3 : a.size > 600 ? 0.8 : 0.03) * old(a, 1948, 1992) * used(a, 'office', 'other', 'school', 'civic') },
  { name: 'new block', of: 'glass', wall: 'concrete', tints: ['#8a8d8c', '#6d7276', '#b8b0a0', '#7d5f4c', '#c9c5ba'], trims: ['#2c3032', '#5b6064'], frames: [7, 1], pitch: 2.8, tall: 3.05, win: [2.1, 2.2, 0.45], panes: ['leaves', 'three'], round: 'none', top: 'parapet', base: 'lobby', doors: ['#2c3032'], balcony: 0.35, roofs: TAR,
    weight: (a) => (a.floors >= 4 ? 0.9 : 0.12) * (a.size > 350 ? 1.5 : 0.4) * (a.facts.year ? (a.facts.year >= 1990 ? 8 : 0.02) : 1) },
  { name: 'curtain wall', of: 'glass', wall: 'metal', tints: ['#5d6d76', '#4e5c64', '#73848c', '#8a9a9c', '#444d52'], trims: ['#3b4348', '#8d9498'], frames: [7, 4], pitch: 1.55, tall: 3.9, win: [1.49, 2.85, 0.95], panes: ['single'], round: 'none', curtain: true, top: 'parapet', base: 'lobby', doors: ['#2c3032'], roofs: TAR,
    weight: (a) => (a.high > 45 ? Math.min(6, (a.high - 30) / 25) : 0.02) * (a.facts.year ? (a.facts.year >= 1955 ? 5 : 0.02) : 1) },
  { name: 'shops and workshops', of: 'plaster', wall: 'stucco', tints: ['#c4bba8', '#a89f90', '#8f9490', '#b5a08a', '#77706a'], trims: ['#b9b2a4', '#8a857c'], frames: [4, 1], pitch: 3.4, tall: 3.4, win: [2.2, 1.4, 1.1], panes: ['steel', 'leaves'], round: 'none', top: 'parapet', base: 'gates', doors: ['#3b4348', '#5a5f60', '#2f4a3c'], roofs: TAR,
    weight: (a) => (a.floors <= 2 ? (a.size > 260 ? 2.4 : 0.15) : 0) * used(a, 'shop', 'garage', 'factory') },
]

const PRAIRIE = ['#d8d3c6', '#b9c0be', '#a7a290', '#c9bfa6', '#8c9a8c', '#9aa8b0', '#cdb99c', '#7f8a92', '#e0dccf', '#a48c74', '#6f7c74'], SHINGLE = ['#4b4744', '#5b534c', '#3f4143', '#6a5a4d', '#54585a']
/** How likely a kind is in each belt of the city: before the war or not known, 1961 to 1980, 1981 to 1990, and after. */
const belt = (a: About, before: number, sixties: number, eighties: number, now: number) => (a.belt === 'sixties' ? sixties : a.belt === 'eighties' ? eighties : a.belt === 'new' ? now : before)
/** Vinyl siding as it is sold on the prairies since about 1990: sand, clay, greys. ASSUMED, by eye. */
const VINYL = ['#c9c0ae', '#b8ad99', '#d3ccbd', '#a7a59d', '#8e9191', '#9b8f7d', '#b9b7b0', '#7f8487', '#cfc7b4', '#8b8172', '#6f777c'], BIG = 420
export const SASKATOON: Style[] = [
  { name: 'house with its garage in front', of: 'wood', wall: 'siding', tints: VINYL, trims: WHITE, frames: [0, 5], pitch: 3.3, tall: 2.75, win: [1.6, 1.35, 0.9], panes: ['leaves', 'one', 'three'], round: 'boards', top: 'eaves', base: 'garage', doors: ['#3a3f44', '#4b2a1d', '#5a1f1c', '#22324a', '#d8d3c6'], gable: 0.6, hip: 0.4, roofs: SHINGLE,
    weight: (a) => (a.size < BIG && a.high < 11 ? belt(a, 0, 0.3, 5, 22) : 0) * used(a, 'house') },
  { name: 'wood-frame house', of: 'wood', wall: 'siding', tints: PRAIRIE, trims: WHITE, frames: [0, 0, 5, 1], pitch: 3.1, tall: 2.75, win: [1.35, 1.25, 0.95], panes: ['leaves', 'one', 'three'], round: 'boards', top: 'eaves', base: 'door', doors: ['#5a1f1c', '#22324a', '#1d2a24', '#4b2a1d', '#e0dccf'], gable: 0.68, hip: 0.32, roofs: SHINGLE,
    weight: (a) => (a.size < 330 && a.high < 10 ? belt(a, 5, 3, 3, 3) : 0) * used(a, 'house') },
  { name: 'stucco bungalow', of: 'plaster', wall: 'stucco', tints: ['#d6cfbd', '#c9bda4', '#cfd0c8', '#d9cdb0', '#b9b3a8'], trims: WHITE, frames: [0, 1, 5], pitch: 3.3, tall: 2.75, win: [1.6, 1.2, 0.95], panes: ['three', 'leaves'], round: 'boards', top: 'eaves', base: 'door', doors: ['#5a1f1c', '#22324a', '#1d2a24', '#4b2a1d'], gable: 0.45, hip: 0.55, roofs: SHINGLE,
    weight: (a) => (a.size < 330 && a.high < 8 ? belt(a, 3, 6, 2, 0.5) : 0) * used(a, 'house') },
  { name: 'brick house', of: 'brick', wall: 'brickOld', tints: ['#8a5342', '#7a4a3c', '#9c6c54'], trims: WHITE, frames: [0, 5], pitch: 2.9, tall: 2.9, win: [1.1, 1.5, 0.85], panes: ['one', 'six'], round: 'stone', top: 'eaves', base: 'door', doors: ['#5a1f1c', '#22324a', '#1d2a24'], gable: 0.4, hip: 0.6, roofs: SHINGLE,
    weight: (a) => (a.size < 330 && a.high < 11 ? belt(a, 0.8, 0.8, 0.8, 0.2) : 0) * used(a, 'house') },
  { name: 'garage in a yard', of: 'wood', wall: 'siding', tints: PRAIRIE, trims: WHITE, frames: [0, 0], pitch: 3.2, tall: 2.6, win: [0.8, 0.7, 1.2], panes: ['single'], round: 'none', top: 'eaves', base: 'gates', doors: ['#d8d3c6', '#8d9094', '#e0dccf'], gable: 0.8, hip: 0.1, roofs: SHINGLE,
    weight: (a) => (a.facts.use === 'garage' && a.size < 160 ? 200 : 0) },
  { name: 'brick commercial block', of: 'brick', wall: 'brickRed', tints: ['#87503f', '#946450', '#a5795f', '#7a5142', '#b09070'], trims: ['#c9bda4', '#b3a58c'], frames: [1, 0, 2], pitch: 2.8, tall: 3.4, win: [1.4, 1.85, 0.8], rise: 0.12, panes: ['one', 'leaves'], round: 'arch', top: 'plain', base: 'lobby', flank: COMMON, doors: DOORS, roofs: TAR,
    weight: (a) => (a.shop ? 5 : 0.25) * (a.high < 18 ? 1 : 0.4) * old(a, 1900, 1950) },
  { name: 'plain apartment block', of: 'brick', wall: 'brickTan', tints: ['#a98a6c', '#8f6450', '#b8a68a', '#9a5a47', '#c2b8a4'], trims: ['#c9c3b6', '#b9b2a4'], frames: [4, 0, 5], pitch: 3.6, tall: 2.75, win: [1.9, 1.25, 0.95], panes: ['leaves', 'three'], round: 'none', top: 'parapet', base: 'lobby', doors: ['#2c3032', '#4b2a1d'], balcony: 0.55, roofs: TAR,
    weight: (a) => (a.size > 330 ? 3 : 0.3) * (a.floors >= 3 ? 1.6 : 0.5) * used(a, 'walkup', 'elevator') },
  { name: 'concrete and panel block', of: 'concrete', wall: 'concrete', tints: ['#b5aea0', '#a39d90', '#c4beb0'], trims: ['#a39d90'], frames: [7, 1, 4], pitch: 3.2, tall: 3.4, win: [2.2, 1.7, 0.95], panes: ['leaves', 'single'], round: 'none', top: 'parapet', base: 'lobby', doors: ['#2c3032'], roofs: TAR,
    weight: (a) => (a.size > 330 ? 1.6 : 0) * (a.high > 14 ? 2 : 1) * used(a, 'office', 'school', 'civic', 'other') },
  { name: 'shed or shop of one floor', of: 'metal', wall: 'stucco', tints: ['#b9b3a6', '#a39a8c', '#8f8b84', '#c4b89c'], trims: ['#8a857c', '#c9c3b6'], frames: [4, 1], pitch: 3.6, tall: 3.4, win: [2.2, 1.4, 1.1], panes: ['leaves'], round: 'none', top: 'parapet', base: 'gates', doors: ['#5a5f60', '#8d9094', '#6b2f28'], roofs: TAR,
    weight: (a) => (a.size > 330 && a.floors <= 2 ? 3 : 0) * used(a, 'shop', 'garage', 'factory') },
]

/** Limestone, honey to grey: the colours of Baku's walls in dated open photos (docs/research/07-baku-photos.md). */
const LIMESTONE = ['#dccfb0', '#d6c7a4', '#e0d6bd', '#cfc0a0', '#e2d8c2', '#d2c8b4', '#d8cbae', '#c6bfb0', '#d5cfc3', '#dbcba6', '#c9bda6'], BEHIND: [WallName, string[]] = ['stone', ['#cbbd9e', '#beb196', '#d0c5ae', '#c3bbab']]
export const BAKU: Style[] = [
  { name: 'limestone house of the oil years', of: 'stone', wall: 'stone', tints: LIMESTONE, trims: ['#e6dcc4', '#ddd1b6', '#ebe3d0'], clean: 0.8, rustic: true, behind: 0.8, frames: [3, 5, 0], pitch: 2.5, tall: 4.0, win: [1.2, 2.45, 0.75], rise: 0.12, panes: ['tall', 'leaves'], round: 'stone', top: 'bracket', base: 'door', flank: BEHIND, doors: ['#4b2f20', '#3a2519', '#5a4030'], balcony: 0.4, roofs: ['#6f6b64', '#85807a', '#7d5a48'],
    weight: (a) => (a.floors <= 5 ? 4 : 0.3) * old(a, 1870, 1920) },
  { name: 'limestone block of the fifties', of: 'stone', wall: 'stone', tints: LIMESTONE, trims: ['#e6dcc4', '#ddd1b6'], clean: 0.75, rustic: true, behind: 0.86, frames: [3, 0, 5], pitch: 2.9, tall: 3.4, win: [1.4, 1.85, 0.8], panes: ['leaves', 'tall'], round: 'stone', top: 'bracket', base: 'lobby', flank: BEHIND, doors: ['#4b2f20', '#3a2519'], cool: 0.22, balcony: 0.45, roofs: ['#6f6b64', '#85807a', '#7d5a48'],
    weight: (a) => (a.size > 500 ? 2 : 0.6) * between(a.floors, 3, 9) * old(a, 1930, 1965) },
  { name: 'plain old house', of: 'stone', wall: 'plaster', tints: LIMESTONE, trims: ['#e2d7bc', '#cfc2a4'], clean: 0.55, behind: 0.62, frames: [3, 0, 5], pitch: 2.6, tall: 3.3, win: [1.05, 1.7, 0.85], panes: ['leaves', 'one'], round: 'none', top: 'plain', base: 'door', flank: BEHIND, doors: ['#4b2f20', '#3a2519', '#2f4a4a'], cool: 0.12, balcony: 0.3, roofs: ['#6f6b64', '#85807a', '#7d5a48'],
    weight: (a) => (a.floors <= 3 && a.size < 500 ? 2.5 : 0.1) },
  { name: 'new tower in stone', of: 'stone', wall: 'stone', tints: ['#ddd1b5', '#d4c7a8', '#d3ccbd'], trims: ['#e6dcc4'], clean: 0.9, rustic: true, frames: [7, 1], pitch: 3.0, tall: 3.2, win: [1.9, 2.0, 0.6], panes: ['leaves'], round: 'stone', top: 'plain', base: 'lobby', doors: ['#2c3032', '#3a2519'], balcony: 0.4, cool: 0.1, roofs: ['#6f6b64', '#85807a'],
    weight: (a) => (a.floors >= 9 ? 3 : 0) * (a.facts.year ? (a.facts.year > 1995 ? 3 : 0.1) : 1) },
  { name: 'panel block', of: 'concrete', wall: 'concrete', tints: ['#c3b9a4', '#b7ae9c', '#cbc1ac'], trims: ['#b7ae9c'], clean: 0.45, frames: [0, 3, 4], pitch: 3.0, tall: 2.85, win: [1.6, 1.4, 0.85], panes: ['leaves'], round: 'none', top: 'parapet', base: 'lobby', doors: ['#3b4348', '#4b2f20'], cool: 0.3, balcony: 0.7, roofs: ['#6f6b64', '#85807a'],
    weight: (a) => (between(a.floors, 5, 16) * (a.size > 400 ? 0.7 : 0.1)) * old(a, 1960, 1990) },
]
/** Of a city by its number in the pack. One with no sheet of its own is an ordinary small town: it gets the plainest, never another city's landmarks. */
export const SHEETS: Record<string, Style[]> = { 'new-york': NEW_YORK, 'sf-wiggle': SAN_FRANCISCO, saskatoon: SASKATOON, baku: BAKU }
/** Picks a kind. `roll` is 0 to 1, the same for one building for ever. */
export function choose(sheet: Style[], a: About, roll: number): Style {
  const w = sheet.map((s) => { const m = a.facts.walls, fits = !m ? 1 : m === s.of || (m === 'brownstone' && s.wall === 'brownstone') ? 12 : 0.08; return Math.max(0, s.weight(a)) * fits }), all = w.reduce((t, x) => t + x, 0)
  if (all <= 0) return sheet.reduce((p, s) => (Math.abs(s.tall * a.floors - a.high) < Math.abs(p.tall * a.floors - a.high) ? s : p))
  let at = roll * all; for (let i = 0; i < sheet.length; i++) { at -= w[i]; if (at < 0) return sheet[i] }
  return sheet[sheet.length - 1]
}
