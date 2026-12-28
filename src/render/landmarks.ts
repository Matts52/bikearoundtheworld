// Landmarks with a shape of their own. Where they stand, their outlines and roof heights are the city's (2010). The fronts are our own simplified models,
// made after looking at dated photos on Wikimedia Commons: Painted Ladies 2012 and 2022, Castro Theatre 2008, Mission Dolores 1987 and 2007. No photo is stored or copied.
import * as THREE from 'three/webgpu'
import { projection, type Vec } from '../geo/coords.ts'
import { dist, inside } from '../geo/polyline.ts'
import type { City } from '../world/city.ts'
import { outline } from '../world/fronts.ts'
import type { PackTile } from '../world/pack.ts'
import { ball, box, merge, paint, rod } from './shapes.ts'
import { isWall } from './walls.ts'

type Parts = THREE.BufferGeometry[]
/** Local to a front: x to the right as seen from the street, y up from the pavement, z out towards the street. */
interface Site { w: number; deep: number; h: number; ring: Vec[] }
interface Landmark { /** Longitude and latitude. */ at: [number, number]; street: string; build: (s: Site) => Parts; words?: { text: string; colour: string; back: string; x: (s: Site) => number; y: number; z: number; w: number; h: number; down?: boolean; ry?: number }[] }

const WHITE = '#f6f2e8', GLASS = '#3d4d5b'
const V = (x: number, y: number) => new THREE.Vector2(x, y)
/** A flat shape pulled out from z0 to z1. */
const slab = (pts: [number, number][], z0: number, z1: number, colour: string, holes: [number, number][][] = []) => { const s = new THREE.Shape(pts.map(([x, y]) => V(x, y))); s.holes.push(...holes.map((h) => new THREE.Path(h.map(([x, y]) => V(x, y))))); return paint(new THREE.ExtrudeGeometry(s, { depth: z1 - z0, bevelEnabled: false }).translate(0, 0, z0), colour) }
const cuboid = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, colour: string) => box(x1 - x0, y1 - y0, z1 - z0, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, colour)
const arch = (x: number, y: number, w: number, h: number, n = 10): [number, number][] => [[x - w / 2, y], [x + w / 2, y], ...Array.from({ length: n + 1 }, (_, i): [number, number] => [x + (Math.cos((i / n) * Math.PI) * w) / 2, y + h - w / 2 + (Math.sin((i / n) * Math.PI) * w) / 2])]
const drum = (r0: number, r1: number, h: number, x: number, y: number, z: number, colour: string, sides = 8) => paint(new THREE.CylinderGeometry(r1, r0, h, sides).rotateY(Math.PI / sides).translate(x, y + h / 2, z), colour)
/** The city's outline, raised, in the front's own axes. */
const block = (s: Site, y0: number, y1: number, colour: string) => { const g = new THREE.ExtrudeGeometry(new THREE.Shape(s.ring.map(([x, z]) => V(x, -z))), { depth: y1 - y0, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, y0, 0); return paint(g, colour) }
const window = (x: number, y: number, w: number, h: number, z: number, trim = WHITE): Parts => [cuboid(x - w / 2 - 0.13, x + w / 2 + 0.13, y - 0.13, y + h + 0.16, z, z + 0.07, trim), cuboid(x - w / 2, x + w / 2, y, y + h, z + 0.06, z + 0.1, GLASS), cuboid(x - w / 2, x + w / 2, y + h / 2 - 0.04, y + h / 2 + 0.04, z + 0.08, z + 0.13, trim)]
/** A bay with slanted sides over one or more floors. */
function bay(x: number, w: number, y0: number, y1: number, floors: number[], tall: number, colour: string, trim: string): Parts {
  const d = 0.95, slant = 0.75, out: Parts = [], half = w / 2
  const plan = new THREE.Shape([V(x - half, 0), V(x + half, 0), V(x + half - slant, -d), V(x - half + slant, -d)])
  const solid = (a: number, b: number, c: string, grow = 1) => paint(new THREE.ExtrudeGeometry(plan, { depth: b - a, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(-x, 0, 0).scale(grow, 1, grow).translate(x, a, 0), c)
  out.push(solid(y0, y1, colour)); for (const y of [y0, ...floors.map((f) => f + tall + 0.2)]) out.push(solid(y, y + 0.2, trim, 1.07))
  for (const f of floors) {
    out.push(...window(x, f, w - 2 * slant - 0.4, tall, d - 0.02, trim))
    for (const side of [-1, 1]) out.push(...window(0, f, 0.72, tall, 0, trim).map((g) => g.rotateY(side * Math.atan2(d, slant)).translate(x + side * (half - slant / 2), 0, d / 2)))
  }
  return out
}
/** One of the row on Steiner Street: garage and steps below, porch on the left, two floors of bay on the right, a steep gable to the street. */
const lady = (wall: string, accent: string, trim = WHITE, roof = '#5a5350') => ({ w, deep, h }: Site): Parts => {
  const half = w / 2, base = 2.1, eave = h - 1.6, peak = h + 2.3, over = 0.55, mid = base + 3.6, porch = -half + 1.55, right = half - 2.15, out: Parts = []
  out.push(cuboid(-half, half, -2.5, eave, -deep, 0, wall))
  // Roof and gable.
  out.push(slab([[-half - 0.15, eave], [half + 0.15, eave], [0, peak]], -deep, over - 0.05, roof), slab([[-half + 0.1, eave + 0.05], [half - 0.1, eave + 0.05], [0, peak - 0.25]], over - 0.06, over + 0.03, accent))
  for (const side of [-1, 1]) out.push(rod([side * (half + 0.22), eave - 0.05, over + 0.08], [0, peak + 0.08, over + 0.08], 0.17, trim, 4))
  out.push(cuboid(-half - 0.15, half + 0.15, eave - 0.28, eave + 0.12, -0.05, over + 0.14, trim), ...window(0, eave + 0.55, 1.05, 1.15, over + 0.02, trim), rod([0, peak, over], [0, peak + 1.15, over], 0.05, trim, 5), ball(0.13, 0, peak + 1.15, over, trim))
  for (let x = -half + 0.25; x < half; x += 0.5) out.push(cuboid(x - 0.08, x + 0.08, eave - 0.55, eave - 0.28, 0, 0.32, trim))
  // Porch: an arch in shade, with posts, and a window over it.
  out.push(slab(arch(porch, base, 1.9, 2.75), 0.02, 0.06, '#40362f'), slab([[porch - 1.35, base], [porch + 1.35, base], [porch + 1.35, mid - 0.25], [porch - 1.35, mid - 0.25]], 0.55, 0.7, trim, [arch(porch, base, 1.75, 2.7)]), cuboid(porch - 1.45, porch + 1.45, mid - 0.3, mid, 0, 0.85, trim))
  for (const side of [-1, 1]) out.push(rod([porch + side * 1.25, base, 0.62], [porch + side * 1.25, mid - 0.3, 0.62], 0.1, trim, 8))
  out.push(...window(porch, mid + 0.75, 1.15, Math.max(1.4, eave - mid - 2), 0, trim))
  for (let i = 0; i < 7; i++) out.push(cuboid(porch - 0.95, porch + 0.95, -1.5, base - i * 0.3, 0.6 + i * 0.22, 0.82 + i * 0.22, '#cfc6b6'))
  out.push(...bay(right, 3.7, base, eave - 0.3, [base + 0.85, mid + 0.65], Math.max(1.5, eave - mid - 1.9), wall, trim))
  out.push(cuboid(right - 1.4, right + 1.4, -1.5, base - 0.25, 0, 0.1, '#d9d2c3'), cuboid(-half, half, base - 0.18, base + 0.02, 0, 0.16, trim), cuboid(-half, half, mid - 0.16, mid + 0.04, 0, 0.14, trim))
  return out
}
/** Number 722, on the corner: broad, dark blue, with a hipped roof and a turret. */
const corner = (site: Site): Parts => {
  const { w, deep, h } = site, half = w / 2, wall = '#46526b', out: Parts = [], eave = h - 2.2, base = 1.5, mid = base + 3.7
  out.push(block(site, -3, eave, wall), cuboid(-half - 0.3, half + 0.3, eave - 0.3, eave + 0.1, -deep - 0.3, 0.35, WHITE))
  out.push(paint(new THREE.CylinderGeometry(0.25, Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4).scale(w + 0.6, 4, deep + 0.6).translate(0, eave + 2.1, -deep / 2), '#5a5350'))
  const x = -half + 1.9; out.push(drum(1.9, 1.9, eave + 2.5, x, -2, 0, wall), drum(2.25, 2.25, 0.35, x, eave + 0.2, 0, WHITE), drum(2.3, 0.05, 3.2, x, eave + 0.55, 0, '#5a5350'), rod([x, eave + 3.6, 0], [x, eave + 4.7, 0], 0.05, WHITE, 5))
  for (const f of [base + 0.6, mid + 0.6]) { for (const a of [-0.785, 0, 0.785]) out.push(...window(0, f, 0.85, 1.9, 1.75).map((g) => g.rotateY(a).translate(x, 0, 0))); out.push(...window(1.2, f, 1.1, 1.9, 0), ...(half > 4 ? window(half - 1.2, f, 1.1, 1.9, 0) : [])) }
  out.push(cuboid(-half, half, mid - 0.2, mid + 0.05, 0, 0.15, WHITE))
  return out
}
const castro = (site: Site): Parts => {
  const cream = '#eee6d3', rose = '#cfa58c', { h } = site, top = h + 1, F = 0.5, out: Parts = [block(site, -3, h - 1.5, '#d8cdb8')]
  // The tall front: a curved gable in the middle, flat wings, and the great arched window.
  const curve: [number, number][] = [[11, 4.2], [11, top], [6.6, top], [6.4, top + 0.9], [4.6, top + 1.2], [3.6, top + 2.5], [1.5, top + 3.2]], left = curve.map(([x, y]): [number, number] => [-x, y]).reverse()
  out.push(slab([...curve, ...left], -1.2, F, cream, [arch(0, 6.6, 5, 9)]), slab(arch(0, 6.6, 5, 9), -0.4, 0.05, '#39434c'))
  for (let x = -2; x <= 2; x += 0.8) out.push(cuboid(x - 0.05, x + 0.05, 6.6, 15.4 - Math.abs(x) * 0.65, 0, 0.16, cream)); for (let y = 7.8; y < 14; y += 1.2) out.push(cuboid(-2.5, 2.5, y - 0.05, y + 0.05, 0, 0.16, cream))
  for (const s of [-1, 1]) {
    out.push(cuboid(s * 6.7 - 1, s * 6.7 + 1, 5.4, top - 0.8, F, F + 0.08, rose), cuboid(s * 4 - 0.75, s * 4 + 0.75, 6, top, F, F + 0.22, WHITE)); for (let y = 6.8; y < top - 0.6; y += 1.5) out.push(ball(0.5, s * 4, y, F + 0.2, cream, 1, 1.1, 0.35))
    out.push(cuboid(s * 9.7 - 0.9, s * 9.7 + 0.9, 5.8, 9, F, F + 0.15, WHITE), cuboid(s * 9.7 - 0.6, s * 9.7 + 0.6, 6.1, 8.7, F + 0.1, F + 0.2, GLASS))
  }
  for (let i = 1; i < curve.length; i++) for (const s of [-1, 1]) out.push(rod([s * curve[i - 1][0], curve[i - 1][1], F], [s * curve[i][0], curve[i][1], F], i === 1 ? 0.05 : 0.24, '#56646b', 5))
  out.push(rod([-1.5, top + 3.2, F], [1.5, top + 3.2, F], 0.24, '#56646b', 5), ball(0.9, 0, top + 1.6, F, WHITE, 1, 1.1, 0.4))
  // Ground floor in shade, the marquee over the pavement, and the upright sign.
  out.push(cuboid(-11, 11, -2, 4.3, -1, 0.2, '#6f2f2c'), cuboid(-4.6, 4.6, -2, 3.7, 0.1, 0.28, '#2c2624')); for (const x of [-9, -6.4, 6.4, 9]) out.push(cuboid(x - 1, x + 1, 0.5, 3.4, 0.2, 0.3, GLASS))
  const plan = (g: number) => new THREE.Shape([V(-5.6 - g, 0), V(5.6 + g, 0), V(4.6 + g, -2.9 - g), V(-4.6 - g, -2.9 - g)]), tier = (y0: number, y1: number, g: number, c: string) => out.push(paint(new THREE.ExtrudeGeometry(plan(g), { depth: y1 - y0, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, y0, 0), c))
  tier(3.9, 4.25, 0.1, '#b3322c'); tier(4.25, 5.55, 0, '#f3efe2'); tier(5.55, 5.9, 0.1, '#2f5d8c'); out.push(slab([[-3.4, 5.9], [3.4, 5.9], [2.6, 7], [0, 7.7], [-2.6, 7]], 2.6, 2.95, '#b3322c'))
  out.push(cuboid(-7.75, -7.05, 6.6, top + 1.7, F, F + 2.1, '#a92a2a'), cuboid(-7.82, -6.98, 6.4, 6.7, F, F + 2.2, '#d9a53c'), cuboid(-7.82, -6.98, top + 1.6, top + 1.9, F, F + 2.2, '#d9a53c'))
  return out
}
const chapel = ({ w, deep }: Site): Parts => {
  const wall = '#f4f0e6', tile = '#a5553c', wood = '#4b362a', half = Math.min(6.4, w / 2), eave = 6, peak = 9.4, out: Parts = [cuboid(-half, half, -3, eave, -deep, 0, wall)]
  out.push(slab([[-half - 0.9, eave - 0.25], [half + 0.9, eave - 0.25], [0, peak]], -deep, 1.7, tile), slab([[-half, eave - 0.3], [half, eave - 0.3], [0, peak - 0.5]], 1.68, 1.72, wood), slab([[-half, eave - 0.3], [half, eave - 0.3], [0, peak - 0.6]], 0, 0.1, wall))
  for (const s of [-1, 1]) {
    out.push(cuboid(s * 4 - 1.75, s * 4 + 1.75, -2, 1.7, 0, 1.5, wall))
    for (const x of [3, 5]) out.push(rod([s * x, 1.6, 0.85], [s * x, 4.2, 0.85], 0.46, wall, 12), rod([s * x, 4.75, 0.7], [s * x, 6.2 + (5 - x) * 0.4, 0.7], 0.26, wall, 10), cuboid(s * x - 0.55, s * x + 0.55, 4.05, 4.3, 0.3, 1.4, wall))
  }
  out.push(slab(arch(0, 0, 1.9, 3.1), 0.02, 0.1, wood), cuboid(-6, 6, 4.3, 4.6, 0, 1.6, wood), cuboid(-6, 6, 5.25, 5.35, 1.45, 1.6, wood)); for (let x = -5.9; x <= 6; x += 0.45) out.push(cuboid(x - 0.04, x + 0.04, 4.6, 5.3, 1.48, 1.57, wood))
  for (const x of [-1.6, 0, 1.6]) out.push(slab(arch(x, 5.4, 0.75, 1.3), 0.08, 0.14, wood))
  out.push(cuboid(-0.1, 0.1, peak - 0.1, peak + 1.7, 1.3, 1.5, wood), cuboid(-0.55, 0.55, peak + 0.9, peak + 1.1, 1.3, 1.5, wood))
  return out
}
const basilica = (site: Site): Parts => {
  const stone = '#e5d5bb', pale = '#f0e5d0', green = '#7fa694', dark = '#4a4038', half = site.w / 2, { h } = site, out: Parts = [block(site, -3, h - 2, stone)], T = 6.4
  const open = (x: number, y: number, r: number, tall: number) => [0, 1, 2, 3].map((k) => slab(arch(0, 0, r * 0.75, tall), r * 0.93, r * 0.97, dark).rotateY((k * Math.PI) / 2).translate(x, y, -T / 2))
  const tower = (x: number, tall: boolean) => {
    const shaft = h + 3.5; out.push(cuboid(x - T / 2, x + T / 2, -3, shaft, -T, 0.3, stone), cuboid(x - T / 2 - 0.25, x + T / 2 + 0.25, shaft - 0.2, shaft + 0.5, -T - 0.25, 0.55, pale), ...window(x, h - 4.5, 0.9, 1.8, 0.3, pale), slab(arch(x, 0, 1.9, 3.8), 0.3, 0.42, dark), slab([[x - 1.7, 3.9], [x + 1.7, 3.9], [x + 1.1, 5.2], [x, 6], [x - 1.1, 5.2]], 0.3, 0.6, pale))
    let y = shaft + 0.5
    for (const [r, t] of tall ? [[2.35, 5.4], [1.85, 4.6], [1.3, 3]] : [[2.2, 5.6]]) { out.push(cuboid(x - r, x + r, y, y + t, -T / 2 - r, -T / 2 + r, pale), ...open(x, y + 0.7, r, t - 1.5), cuboid(x - r - 0.25, x + r + 0.25, y + t - 0.35, y + t, -T / 2 - r - 0.25, -T / 2 + r + 0.25, stone)); for (const sx of [-1, 1]) for (const sz of [-1, 1]) out.push(rod([x + sx * r, y + t, -T / 2 + sz * r], [x + sx * r, y + t + 1.3, -T / 2 + sz * r], 0.2, pale, 6)); y += t }
    const r = tall ? 1.05 : 1.75; out.push(ball(r, x, y + 0.15, -T / 2, green, 1, 1.15, 1, 2), rod([x, y + r, -T / 2], [x, y + r + 1.7, -T / 2], 0.09, green, 5))
  }
  tower(-half + T / 2, false); tower(half - T / 2, true)
  // The carved middle: columns, a tall window, a stepped gable, and the door.
  const m = half - T, top = h + 1; out.push(slab([[-m, -3], [m, -3], [m, top], [m * 0.7, top + 0.6], [m * 0.45, top + 2.4], [0, top + 4.3], [-m * 0.45, top + 2.4], [-m * 0.7, top + 0.6], [-m, top]], -1, 0.2, pale))
  out.push(slab(arch(0, 6.6, 3, 6.4), 0.2, 0.3, dark), slab(arch(0, -0.5, 2.8, 4.6), 0.75, 0.85, dark), slab([[-2.6, -1], [2.6, -1], [2.6, 5], [1.2, 6], [0, 7.4], [-1.2, 6], [-2.6, 5]], 0.2, 0.75, stone), slab(arch(0, top + 0.4, 1, 2.1), 0.2, 0.3, stone))
  for (const s of [-1, 1]) for (const x of [0.52, 0.86]) out.push(rod([s * m * x, 5.8, 0.4], [s * m * x, top - 0.6, 0.4], 0.27, stone, 8), rod([s * m * x, top - 0.6, 0.4], [s * m * x, top + 1.5, 0.4], 0.12, stone, 5), rod([s * m * x, -1, 0.45], [s * m * x, 5.2, 0.45], 0.3, stone, 8))
  out.push(cuboid(-m, m, 5.2, 5.7, 0.2, 0.75, stone), cuboid(-m, m, top - 0.8, top - 0.45, 0.2, 0.7, stone), drum(4.2, 4.2, 2, 0, h - 2, -26, stone, 16), ball(4.2, 0, h, -26, tileOf, 1, 0.8, 1, 2), rod([0, h + 3.2, -26], [0, h + 5, -26], 0.1, green, 5))
  return out
}
const tileOf = '#a05a41'

/** Found on the city's outlines by a point inside each, so another city simply has none of them. */
export const LANDMARKS: Record<string, Landmark> = {
  '710 Steiner': { at: [-122.43269, 37.77607], street: 'Steiner Street', build: lady('#efe7d2', '#f6f0df') }, '712 Steiner': { at: [-122.43274, 37.77614], street: 'Steiner Street', build: lady('#b3cfd9', '#a3c0cc') }, '714 Steiner': { at: [-122.43274, 37.77620], street: 'Steiner Street', build: lady('#dcc19c', '#cda97f') },
  '716 Steiner': { at: [-122.43275, 37.77626], street: 'Steiner Street', build: lady('#eedda6', '#b8604a', WHITE, '#6b4f47') }, '718 Steiner': { at: [-122.43278, 37.77632], street: 'Steiner Street', build: lady('#c2cdaf', '#aebc9c') }, '720 Steiner': { at: [-122.43280, 37.77639], street: 'Steiner Street', build: lady('#b7ab80', '#8f8359') }, '722 Steiner': { at: [-122.43278, 37.77648], street: 'Steiner Street', build: corner },
  'Castro Theatre': { at: [-122.43482, 37.76202], street: 'Castro Street', build: castro, words: [{ text: 'CASTRO', colour: '#fff6e0', back: '#a92a2a', x: () => -7.4, y: 12.4, z: 1.55, w: 1.8, h: 10.6, down: true, ry: 1 }, { text: 'CASTRO', colour: '#fff6e0', back: '#a92a2a', x: () => -7.4, y: 12.4, z: 1.55, w: 1.8, h: 10.6, down: true, ry: -1 }, { text: 'CASTRO', colour: '#fff6e0', back: '#b3322c', x: () => 0, y: 6.4, z: 2.97, w: 3.9, h: 0.85 }] },
  'Old Mission Dolores': { at: [-122.42670, 37.76420], street: 'Dolores Street', build: chapel }, 'Mission Dolores Basilica': { at: [-122.42670, 37.76439], street: 'Dolores Street', build: basilica },
}
let paintwork: THREE.Material | null = null
/** The landmarks that stand on these buildings. `skip` are the buildings they take the place of, and those in `gone`, which are drawn elsewhere. */
export function landmarks(city: City, buildings: PackTile['buildings'], gone: Set<number> = new Set()): { meshes: THREE.Mesh[]; skip: Set<number> } {
  const { toLocal } = projection(city.info.origin), meshes: THREE.Mesh[] = [], skip = new Set(gone); for (const b of buildings) if (isWall(city, b.ring)) skip.add(b.id); paintwork ??= new THREE.MeshStandardNodeMaterial({ vertexColors: true, side: THREE.DoubleSide })
  for (const [name, mark] of Object.entries(LANDMARKS)) {
    const at = toLocal(...mark.at), b = buildings.find((b) => inside(at, b.ring)); if (!b) continue
    const street = city.graph.edges.filter((e) => e.src.name === mark.street).map((e) => e.line.nearest(at)).sort((a, b) => a.d - b.d)[0]
    if (!street || street.d > 60) continue
    skip.add(b.id)
    const ring = outline(b.ring), out = Math.atan2(street.p[1] - at[1], street.p[0] - at[0])
    // Square to the longest run of walls that looks at the street.
    let nx = Math.cos(out), ny = Math.sin(out), longest = 0
    ring.forEach((a, i) => { const c = ring[(i + 1) % ring.length], L = dist(a, c), wx = (c[1] - a[1]) / L, wy = -(c[0] - a[0]) / L; if (wx * Math.cos(out) + wy * Math.sin(out) > 0.8 && L > longest) { longest = L; nx = wx; ny = wy } })
    const ux = -ny, uy = nx, side = ring.map((p) => p[0] * ux + p[1] * uy), fore = ring.map((p) => p[0] * nx + p[1] * ny), front = Math.max(...fore), nearFront = side.filter((_, i) => fore[i] > front - 7), mid = (Math.min(...nearFront) + Math.max(...nearFront)) / 2, x = ux * mid + nx * front, y = uy * mid + ny * front
    const z = city.ground.height(x + nx * 0.5, y + ny * 0.5), site: Site = { w: Math.max(...nearFront) - Math.min(...nearFront), deep: front - Math.min(...fore), h: b.h, ring: ring.map((_, i): Vec => [side[i] - mid, fore[i] - front]) }
    const frame = new THREE.Matrix4().makeBasis(new THREE.Vector3(ux, 0, -uy), new THREE.Vector3(0, 1, 0), new THREE.Vector3(nx, 0, -ny)).setPosition(x, z, -y)
    const mesh = new THREE.Mesh(merge(mark.build(site)), paintwork); mesh.applyMatrix4(frame); mesh.castShadow = mesh.receiveShadow = true; mesh.name = name; meshes.push(mesh)
    for (const t of mark.words ?? []) {
      const c = document.createElement('canvas'); c.width = t.down ? 96 : 512; c.height = t.down ? 560 : 112
      const g = c.getContext('2d')!; g.fillStyle = t.back; g.fillRect(0, 0, c.width, c.height); g.fillStyle = t.colour; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${t.down ? 84 : 92}px "Avenir Next", "Segoe UI", sans-serif`
      if (t.down) [...t.text].forEach((l, i) => g.fillText(l, 48, 52 + i * 92)); else g.fillText(t.text, 256, 60)
      const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8
      const board = new THREE.Mesh(new THREE.PlaneGeometry(t.w, t.h).rotateY(((t.ry ?? 0) * Math.PI) / 2).translate(t.x(site) + (t.ry ?? 0) * 0.37, t.y, t.z), new THREE.MeshBasicNodeMaterial({ map })); board.applyMatrix4(frame); board.userData.own = board.material; meshes.push(board)
    }
  }
  return { meshes, skip }
}
