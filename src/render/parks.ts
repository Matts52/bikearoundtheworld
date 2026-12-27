// What stands in the parks besides trees. Where benches, fences, walls and play equipment are is the map's; how they look is ours.
// Boulders and the hedge-like planting in beds are INVENTED inside outlines the map gives as bare rock, scrub or garden.
import * as THREE from 'three/webgpu'
import type { Vec } from '../geo/coords.ts'
import { area, inside, Line } from '../geo/polyline.ts'
import { hash, rng } from '../geo/random.ts'
import type { City } from '../world/city.ts'
import type { Area, Thing } from '../world/pack.ts'
import { standing } from '../world/standing.ts'
import { courtOf, marked } from './courts.ts'
import { lookOf } from './parkland.ts'
import { ball, box, merge, paint, rod } from './shapes.ts'
import { pose } from './place.ts'
import type { AddPool, Item } from './pool.ts'
import { modelMaterial } from './air.ts'
import { boulder } from './trees.ts'

const WOOD = '#8a6a48', IRON = '#39433d', STONE = '#cfc6b2', STEEL = '#a9adb0'
/** x is the way a thing faces. */
const MODELS: Record<Thing, () => THREE.BufferGeometry> = {
  bench: () => merge([...[-0.02, 0.14, 0.28].map((x) => box(0.11, 0.05, 1.75, x, 0.45, 0, WOOD)), ...[0.62, 0.78].map((y) => box(0.05, 0.12, 1.75, -0.14 - (y - 0.6) * 0.3, y, 0, WOOD)), ...[-0.72, 0.72].flatMap((z) => [box(0.42, 0.06, 0.06, 0.12, 0.4, z, IRON), rod([0.28, 0, z], [0.28, 0.42, z], 0.03, IRON, 4), rod([-0.06, 0, z], [-0.2, 0.86, z], 0.03, IRON, 4)])]),
  table: () => merge([box(0.8, 0.07, 1.9, 0, 0.75, 0, WOOD), ...[-0.72, 0.72].flatMap((x) => [box(0.28, 0.06, 1.9, x, 0.45, 0, WOOD)]), ...[-0.65, 0.65].flatMap((z) => [box(1.6, 0.08, 0.07, 0, 0.4, z, WOOD), rod([-0.55, 0, z], [-0.2, 0.74, z], 0.045, WOOD, 4), rod([0.55, 0, z], [0.2, 0.74, z], 0.045, WOOD, 4)])]),
  bin: () => merge([paint(new THREE.CylinderGeometry(0.3, 0.27, 0.85, 10).translate(0, 0.43, 0), IRON), paint(new THREE.CylinderGeometry(0.33, 0.33, 0.07, 10).translate(0, 0.88, 0), '#232a26')]),
  water: () => merge([box(0.3, 0.85, 0.3, 0, 0.42, 0, '#9aa19b'), box(0.42, 0.12, 0.42, 0.04, 0.9, 0, STEEL), rod([0, 0.95, 0.1], [0.08, 1.05, 0.1], 0.02, STEEL, 4)]),
  // The dark green posts with a lantern on top that stand along park paths.
  lamp: () => merge([paint(new THREE.CylinderGeometry(0.22, 0.27, 0.5, 8).translate(0, 0.25, 0), IRON), rod([0, 0.4, 0], [0, 3.7, 0], 0.075, IRON, 8), paint(new THREE.CylinderGeometry(0.2, 0.13, 0.5, 8).translate(0, 3.95, 0), '#f3ead0'), paint(new THREE.ConeGeometry(0.25, 0.25, 8).translate(0, 4.32, 0), IRON)]),
  // The survey has those at the Dolores courts at about 6.8 m.
  mast: () => merge([rod([0, 0, 0], [0, 6.8, 0], 0.1, STEEL, 7), box(0.3, 0.35, 1.3, 0.1, 6.8, 0, '#50565a')]),
  flagpole: () => merge([rod([0, 0, 0], [0, 12, 0], 0.09, '#e4e2dc', 7), ball(0.14, 0, 12.1, 0, '#c9a94e')]),
  climb: () => merge([...[-1.1, 1.1].flatMap((x) => [-1.1, 1.1].map((z) => rod([x, 0, z], [x, 3, z], 0.07, '#2f6f8f', 6))), box(2.3, 0.1, 2.3, 0, 1.5, 0, '#c9a24a'), paint(new THREE.ConeGeometry(2, 1, 4).rotateY(Math.PI / 4).translate(0, 3.45, 0), '#b5493a'), box(2.6, 0.06, 0.65, 2.3, 0.85, 0, '#d9a03a').rotateZ(0), ...[0.3, 0.6, 0.9, 1.2].map((y) => rod([-1.15, y, -0.4], [-1.15, y, 0.4], 0.03, STEEL, 4)), rod([-1.1, 2.1, -1.1], [1.1, 2.1, -1.1], 0.035, '#c9a24a', 4), rod([-1.1, 2.1, 1.1], [1.1, 2.1, 1.1], 0.035, '#c9a24a', 4)]),
  swing: () => merge([rod([0, 2.4, -1.9], [0, 2.4, 1.9], 0.05, '#2f6f8f', 6), ...[-1.9, 1.9].flatMap((z) => [rod([0, 2.4, z], [0.95, 0, z], 0.05, '#2f6f8f', 5), rod([0, 2.4, z], [-0.95, 0, z], 0.05, '#2f6f8f', 5)]), ...[-0.85, 0.85].flatMap((z) => [box(0.2, 0.04, 0.46, 0, 0.5, z, '#2a2c2e'), rod([0, 0.5, z - 0.22], [0, 2.4, z - 0.22], 0.012, STEEL, 3), rod([0, 0.5, z + 0.22], [0, 2.4, z + 0.22], 0.012, STEEL, 3)])]),
  slide: () => merge([rod([-1.2, 1.7, 0], [1.4, 0.25, 0], 0.28, '#d9a03a', 5), ...[-0.3, 0.3].map((z) => rod([-1.3, 0, z], [-1.3, 2.3, z], 0.04, '#2f6f8f', 5)), ...[0.4, 0.8, 1.2, 1.6].map((y) => rod([-1.3, y, -0.3], [-1.3, y, 0.3], 0.03, STEEL, 4))]),
  // The columns of the Pink Triangle Memorial: three-sided granite.
  stone: () => paint(new THREE.CylinderGeometry(0.2, 0.24, 2, 3).translate(0, 1, 0), '#b9aeab'),
  // The McKinley memorial of 1904: steps, a tall pale plinth, and a standing robed figure 3 m high.
  statue: () => merge([box(6, 0.35, 6, 0, 0.1, 0, STONE), box(4.8, 0.35, 4.8, 0, 0.45, 0, '#d8cfbc'), box(3.6, 0.35, 3.6, 0, 0.8, 0, STONE), box(2.6, 0.7, 2.6, 0, 1.3, 0, '#d8cfbc'), box(2, 3.4, 2, 0, 3.3, 0, STONE), box(2.5, 0.35, 2.5, 0, 5.1, 0, '#d8cfbc'), box(1.5, 0.3, 1.5, 0, 5.4, 0, STONE),
    paint(new THREE.CylinderGeometry(0.38, 0.62, 1.7, 9).translate(0, 6.4, 0), '#5d6f63'), paint(new THREE.CylinderGeometry(0.3, 0.42, 0.75, 9).translate(0, 7.55, 0), '#64776a'), ball(0.2, 0, 8.18, 0, '#6b7f71', 1, 1.2, 1), rod([0.05, 7.75, 0.35], [0.3, 7.1, 0.62], 0.1, '#64776a'), rod([0.05, 7.8, -0.35], [0.35, 8.5, -0.55], 0.1, '#64776a'), rod([0.35, 5.6, -0.6], [0.35, 9.3, -0.6], 0.035, '#5d6f63', 4)]),
  // Triumph of Light on Mount Olympus: only the base is left.
  monument: () => merge([box(3.4, 0.4, 3.4, 0, 0.2, 0, '#a7a297'), box(2.4, 0.5, 2.4, 0, 0.6, 0, '#b4aea2'), box(1.6, 2.8, 1.6, 0, 2.2, 0, '#a7a297'), box(1.9, 0.3, 1.9, 0, 3.7, 0, '#b4aea2')]),
}
export function parkThings(city: City, group: THREE.Group, pool: AddPool) {
  const { ground, streets, graph } = city, solid = modelMaterial({ least: 0.12 }), stand = standing(graph, streets, city.data.buildings), up = (p: Vec) => ground.height(p[0], p[1])
  const put = (p: Vec, h: number, sink = 0): Item => ({ p, m: pose(p[0], up(p) - sink, p[1], h).clone() })
  const ways = [...streets.walks.map((w) => new Line(w.pts)), ...graph.edges.filter((e) => e.src.kind !== 'freeway').map((e) => e.line)]
  /** Things face the nearest walk, path or street unless the map says otherwise. */
  const facing = (p: Vec) => { let best = Infinity, h = 0; for (const l of ways) if (Math.abs(l.pts[0][0] - p[0]) < l.length + 40 && Math.abs(l.pts[0][1] - p[1]) < l.length + 40) { const q = l.nearest(p); if (q.d < best) { best = q.d; h = Math.atan2(q.p[1] - p[1], q.p[0] - p[0]) } } return h }
  for (const kind of Object.keys(MODELS) as Thing[]) {
    const list = streets.things.filter((t) => t.kind === kind)
    if (list.length) pool(list.map((t) => put(t.p, t.h ?? facing(t.p) + (kind === 'climb' || kind === 'slide' ? Math.PI : 0), 0.05)), [{ geometry: MODELS[kind](), material: solid }], { reach: /^(mast|flagpole|statue|monument|climb)$/.test(kind) ? 620 : 260 })
  }
  // Nets and hoops.
  const nets: Item[] = [], hoops: Item[] = []
  for (const a of streets.areas) {
    const c = courtOf(a); if (!c) continue
    const m = marked(c), at = (s: number): Vec => [c.at[0] + Math.cos(c.heading) * s, c.at[1] + Math.sin(c.heading) * s]
    if (/tennis|pickleball|volleyball/.test(c.sport)) { const n = put(c.at, c.heading); n.m.scale(new THREE.Vector3(1, c.sport === 'volleyball' ? 2 : 1, m.wide / 10.97)); nets.push(n) }
    if (c.sport === 'basketball') { hoops.push(put(at(-m.long / 2 - 0.3), c.heading)); if (!m.half) hoops.push(put(at(m.long / 2 + 0.3), c.heading + Math.PI)) }
  }
  pool(nets, [{ geometry: merge([box(0.03, 0.72, 11.6, 0, 0.5, 0, '#5b6468'), box(0.05, 0.07, 11.6, 0, 0.9, 0, '#f1efe8'), rod([0, 0, -5.8], [0, 1.05, -5.8], 0.05, '#39433d'), rod([0, 0, 5.8], [0, 1.05, 5.8], 0.05, '#39433d')]), material: solid }], { reach: 260, shadow: false })
  pool(hoops, [{ geometry: merge([rod([0, 0, 0], [0, 3.2, 0], 0.08, '#4a5154'), rod([0, 3.1, 0], [1.1, 3.4, 0], 0.06, '#4a5154'), box(0.05, 1.05, 1.8, 1.15, 3.45, 0, '#eeeeea'), paint(new THREE.TorusGeometry(0.23, 0.02, 4, 12).rotateX(Math.PI / 2).translate(1.45, 3.05, 0), '#d2562c')]), material: solid }], { reach: 260 })
  barriers(city, group)
  // Rock: boulders heaped over the outcrop and along the cliff.
  const rocks: Item[][] = [[], []], heap = (p: Vec, size: number, c: () => number) => { const r = put(p, c() * 6.283, size * 0.35); r.m.scale(new THREE.Vector3(size * (0.8 + c() * 0.6), size * (0.55 + c() * 0.6), size * (0.7 + c() * 0.6))); rocks[c() < 0.5 ? 0 : 1].push(r) }
  for (const a of streets.areas) if (a.kind === 'rock') spread(a, 0.09, 1, (p, c) => { const size = 0.7 + c() * c() * 2.2; if (stand.clear(p, size * 1.5)) heap(p, size, c) })
  for (const b of streets.barriers) if (b.kind === 'cliff') { const l = new Line(b.pts), c = rng(hash(`cliff${b.pts[0]}`)); for (let s = 0; s < l.length; s += 1.6) { const p = l.place(s, (c() - 0.5) * 2.4).p, size = 1 + c() * 1.5; if (stand.clear(p, size * 1.5)) heap(p, size, c) } }
  rocks.forEach((list, i) => pool(list, [{ geometry: boulder(i + 3, i ? '#a56c4a' : '#8c583d'), material: solid }], { reach: 620 }))
  // Squares of 8 m that a rider passes close to. Grass anywhere else would never be seen.
  // Every tuft costs time to place and memory to keep. A city with several times San Francisco's parkland gets them only right beside its ways, and thinner.
  const tries = streets.areas.reduce((n, a) => { const xs = a.ring.map((p) => p[0]), ys = a.ring.map((p) => p[1]); return n + (a.kind === 'pitch' ? 0 : lookOf(a).tuft?.[2] ?? 0) * (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys)) }, 0), thin = tries > 2e6 ? 1e6 / tries : 1, wide = thin < 1 ? 1 : 2
  const seen = new Set<number>(), square = (x: number, y: number) => Math.floor(x / 8) * 100_000 + Math.floor(y / 8)
  for (const e of graph.edges) if (e.src.bikeOk) for (let s = 0; s <= e.line.length; s += 6) { const { p } = e.line.place(s); for (let i = -wide; i <= wide; i++) for (let j = -wide; j <= wide; j++) seen.add(square(p[0] + i * 8, p[1] + j * 8)) }
  // Beds of low planting, and grass that stands up close to the rider.
  const bushes: Item[] = [], grass = new Map<string, Item[]>(), tint = new THREE.Color()
  for (const a of streets.areas) {
    if (a.kind === 'scrub' || a.kind === 'shrubs' || a.kind === 'garden') spread(a, a.kind === 'garden' ? 0.07 : 0.16, 2, (p, c) => { if (!stand.open(p, 0.8)) return; const b = put(p, c() * 6.283, 0.1), s = 0.35 + c() * 0.5; b.m.scale(new THREE.Vector3(s * 1.3, s, s * 1.3)); b.c = tint.setHSL(a.kind === 'garden' && c() < 0.3 ? 0.9 + c() * 0.25 : 0.2 + c() * 0.1, 0.32, 0.36 + c() * 0.12).clone(); bushes.push(b) })
    const { tuft } = lookOf(a)
    if (!tuft || a.kind === 'pitch') continue
    const [colour, high, many] = tuft, inner = streets.areas.filter((o) => o !== a && Math.abs(area(o.ring)) < Math.abs(area(a.ring)) && inside(o.ring[0], a.ring))
    spread(a, many * thin, 3, (p, c) => {
      if (!stand.open(p, 0.3) || inner.some((o) => inside(p, o.ring))) return
      const t = put(p, c() * 6.283, 0.01), s = high * (0.7 + c() * 0.6), v = 0.85 + c() * 0.3
      t.m.scale(new THREE.Vector3(0.3 + s * 0.4, s, 0.3 + s * 0.4)); t.c = new THREE.Color(v, v, v * 0.95)
      const l = grass.get(colour); if (l) l.push(t); else grass.set(colour, [t])
    }, (p) => seen.has(square(p[0], p[1])))
  }
  pool(bushes, [{ geometry: merge([ball(1, 0, 0.7, 0, '#ffffff', 1, 0.9, 1, 1), ball(0.7, 0.6, 0.5, 0.4, '#dddddd', 1, 1, 1, 1), ball(0.65, -0.5, 0.55, -0.5, '#eeeeee', 1, 1, 1, 1)]), material: solid, tinted: true }], { reach: 200 })
  const blades = new THREE.MeshLambertNodeMaterial({ vertexColors: true, side: THREE.DoubleSide })
  for (const [colour, list] of grass) pool(list, [{ geometry: blade(colour), material: blades, tinted: true }], { reach: 55, shadow: false, most: 9000 })
}
/** Even chance over an area. The seed is its outline, so the same map gives the same picture. */
function spread(a: Area, many: number, salt: number, visit: (p: Vec, chance: () => number) => void, worth: (p: Vec) => boolean = () => true) {
  const c = rng(hash(`${salt}${a.kind}${a.ring[0]}`)), xs = a.ring.map((p) => p[0]), ys = a.ring.map((p) => p[1]), x = Math.min(...xs), y = Math.min(...ys), w = Math.max(...xs) - x, h = Math.max(...ys) - y
  for (let i = 0; i < w * h * many; i++) { const p: Vec = [x + c() * w, y + c() * h]; if (worth(p) && inside(p, a.ring)) visit(p, c) }
}
/** A handful of blades, one metre high and wide before it is scaled. */
function blade(colour: string) {
  const c = rng(9), pos: number[] = [], nor: number[] = []
  for (let i = 0; i < 14; i++) { const a = c() * 6.283, r = c() * 0.9, x = Math.cos(a) * r, z = Math.sin(a) * r, t = c() * 6.283, w = 0.05, lean = 0.22; pos.push(x - Math.cos(t) * w, 0, z - Math.sin(t) * w, x + Math.cos(t) * w, 0, z + Math.sin(t) * w, x + Math.sin(t) * lean, 0.6 + c() * 0.5, z + Math.cos(t) * lean); for (let k = 0; k < 3; k++) nor.push(0, 1, 0) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  const out = paint(g, colour), q = out.attributes.color
  for (let i = 0; i < q.count; i++) if (i % 3 !== 2) q.setXYZ(i, q.getX(i) * 0.86, q.getY(i) * 0.88, q.getZ(i) * 0.85)
  return out
}
/** Fences of wire on posts, low walls and hedges, following the ground. */
function barriers(city: City, group: THREE.Group) {
  const up = (p: Vec) => city.ground.height(p[0], p[1]), solid: THREE.BufferGeometry[] = [], wire = { pos: [] as number[], uv: [] as number[], nor: [] as number[] }
  const strip = (l: Line, side: number, low: number, high: number, colour: string) => { // a standing or, with two sides, a lying band
    const pts = l.offset(side, 0, l.length, 2), pos: number[] = []
    for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]], za = up(a), zb = up(b); for (const [p, z, h] of [[a, za, low], [b, zb, low], [b, zb, high], [a, za, low], [b, zb, high], [a, za, high]] as [Vec, number, number][]) pos.push(p[0], z + h, -p[1]) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); solid.push(paint(g, colour))
  }
  const lid = (l: Line, half: number, high: number, colour: string) => {
    const a = l.offset(half, 0, l.length, 2), b = l.offset(-half, 0, l.length, 2), c = l.offset(0, 0, l.length, 2), pos: number[] = []
    for (let i = 1; i < Math.min(a.length, b.length); i++) { const z0 = up(c[i - 1]) + high, z1 = up(c[i]) + high; for (const [p, z] of [[a[i - 1], z0], [b[i - 1], z0], [b[i], z1], [a[i - 1], z0], [b[i], z1], [a[i], z1]] as [Vec, number][]) pos.push(p[0], z, -p[1]) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); solid.push(paint(g, colour))
  }
  for (const b of city.streets.barriers) {
    const l = new Line(b.pts)
    if (b.kind === 'cliff' || l.length < 0.6) continue
    if (b.kind === 'fence') {
      const n = Math.max(1, Math.round(l.length / 2.6)), tall = b.high > 2
      for (let i = 0; i <= n; i++) { const p = l.place((l.length * i) / n).p, z = up(p); solid.push(rod([p[0], z - 0.2, -p[1]], [p[0], z + b.high, -p[1]], tall ? 0.04 : 0.05, tall ? '#4b5a50' : '#6f5b45', 4)) }
      for (const h of tall ? [b.high] : [b.high * 0.55, b.high * 0.95]) for (let i = 1; i <= n; i++) { const p = l.place((l.length * (i - 1)) / n).p, q = l.place((l.length * i) / n).p; solid.push(rod([p[0], up(p) + h, -p[1]], [q[0], up(q) + h, -q[1]], tall ? 0.025 : 0.04, tall ? '#4b5a50' : '#7a654c', 4)) }
      if (tall) for (let i = 1; i <= n; i++) { const s0 = (l.length * (i - 1)) / n, s1 = (l.length * i) / n, p = l.place(s0).p, q = l.place(s1).p; for (const [v, s, h] of [[p, s0, 0], [q, s1, 0], [q, s1, b.high], [p, s0, 0], [q, s1, b.high], [p, s0, b.high]] as [Vec, number, number][]) { wire.pos.push(v[0], up(v) + h, -v[1]); wire.uv.push(s, h); wire.nor.push(0, 1, 0) } }
    } else {
      const half = b.kind === 'hedge' ? 0.4 : 0.18, colour = b.kind === 'hedge' ? '#4f6a38' : '#a9a294'
      for (const side of [half, -half]) strip(l, side, -0.5, b.high, colour); lid(l, half, b.high, b.kind === 'hedge' ? '#5f7d44' : '#c0b9aa')
    }
  }
  if (solid.length) { const m = new THREE.Mesh(merge(solid), new THREE.MeshLambertNodeMaterial({ vertexColors: true, side: THREE.DoubleSide })); m.castShadow = true; m.receiveShadow = true; group.add(m) }
  if (!wire.pos.length) return
  const c = document.createElement('canvas'); c.width = c.height = 64
  const x = c.getContext('2d')!; x.strokeStyle = 'rgba(78,94,84,.85)'; x.lineWidth = 3; for (const s of [-64, 0, 64]) for (const t of [0, 32]) { x.beginPath(); x.moveTo(s + t, 0); x.lineTo(s + t + 64, 64); x.moveTo(s + t + 64, 0); x.lineTo(s + t, 64); x.stroke() }
  const map = new THREE.CanvasTexture(c); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(3, 3); map.colorSpace = THREE.SRGBColorSpace
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(wire.pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(wire.uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(wire.nor, 3))
  group.add(new THREE.Mesh(g, new THREE.MeshLambertNodeMaterial({ map, transparent: true, side: THREE.DoubleSide, depthWrite: false })))
}
