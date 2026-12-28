// Tall buildings. Outlines and the heights of their roofs are the map's and the laser survey's; what the fronts are made of is INVENTED, one of three kinds, by the building's number.
// The same shapes serve a tile near the rider and the skyline across the city, so nothing changes when one takes over from the other.
import * as THREE from 'three/webgpu'
import { attribute, cameraPosition, clamp as limit, dot, float, floor, Fn, fract, fwidth, hash, mix, normalWorld, output, positionWorld, select, smoothstep, step, texture, uv, vec2, vec3, vec4 } from 'three/tsl'
import type { Vec } from '../geo/coords.ts'
import { area, clamp, inside } from '../geo/polyline.ts'
import { rng } from '../geo/random.ts'
import { outline } from '../world/fronts.ts'
import type { Tall } from '../world/pack.ts'
import { air, mirrored, noise } from './air.ts'
import { Mesher } from './buildings.ts'

/** From this height a building is drawn as a tower, metres: higher than any home on the hills. */
export const TOWER = 26
/** Floor to floor in an office tower, metres. ASSUMED. */
const OFFICE = 3.9
export type Front = 'glass' | 'grid' | 'bands'
const SKINS: Record<Front, string[]> = {
  glass: ['#8fa6b2', '#7f98a8', '#9db3b8', '#74899c', '#a9b9bd', '#8b9f9d'],
  grid: ['#d9d0bd', '#c9beaa', '#e2dccd', '#b9a48b', '#cfc9bf', '#a98f7a', '#bdb7ad'],
  bands: ['#dcd7cb', '#c4bfb4', '#b5a898', '#d2cabb', '#9d9a96'],
}
/** What a tower is made of. Low ones downtown are mostly the older stone and brick; the highest are mostly glass. */
export function skinOf(id: number, high: number, look?: string): { front: Front; tint: THREE.Color } {
  const chance = rng(id * 2654435761 + 11), roll = chance(), glassy = look === 'glass' ? 1 : look ? 0 : clamp((high - 40) / 220, 0.12, 0.6), front: Front = roll < glassy ? 'glass' : roll < glassy + 0.18 ? 'bands' : 'grid', list = SKINS[front]
  if (look?.startsWith('#')) return { front: 'grid', tint: new THREE.Color(look) }
  return { front, tint: new THREE.Color(list[Math.floor(chance() * list.length)]).offsetHSL((chance() - 0.5) * 0.02, 0, (chance() - 0.5) * 0.05) }
}
export interface Mass { ring: Vec[]; top: number }
type Meshers = Record<'tower' | 'plain', Mesher>
const FRONTS: Front[] = ['glass', 'grid', 'bands']
const middle = (ring: Vec[]): Vec => [ring.reduce((s, p) => s + p[0], 0) / ring.length, ring.reduce((s, p) => s + p[1], 0) / ring.length]
/** Walls of a tower above some height, and all its roofs. `walls` false leaves out those of the lowest part, for whoever draws them otherwise. */
export function tower(m: Meshers, id: number, base: Mass, holes: Vec[][], from: number, tiers: Mass[], walls = true, look?: string) {
  const high = Math.max(base.top, ...tiers.map((t) => t.top)) - from, { front, tint } = skinOf(id, high, look), roof = tint.clone().lerp(new THREE.Color('#8a8884'), 0.7).multiplyScalar(0.85), masses = [base, ...tiers]
  const own = id % 977; for (const s of Object.values(m)) s.seed = own; m.tower.seed = own + 1000 * FRONTS.indexOf(front)
  masses.forEach((mass, k) => {
    const ring = outline(mass.ring), at = middle(ring)
    // It stands on the highest roof below it.
    const foot = k ? Math.max(base.top, ...masses.slice(1, k).filter((o) => o.top < mass.top && inside(at, o.ring)).map((o) => o.top)) - 0.5 : from
    const thin = k > 0 && Math.abs(area(ring)) < 45 // a spire or a mast has no windows
    if (k || walls) ring.forEach((a, i) => { const c = ring[(i + 1) % ring.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L > 0.05) wall(m, thin ? roof : tint, a, c, L, foot, mass.top, thin) })
    m.plain.flat(ring, k ? [] : holes, mass.top, roof)
  })
  return tint
}
/** One wall of a tower, in whole windows and whole floors. */
export function wall(m: Meshers, tint: THREE.Color, a: Vec, c: Vec, L: number, z0: number, z1: number, blind = false) {
  if (blind || L < 1.2 || z1 - z0 < 2) m.plain.quad(a, c, z0, z1, tint, 1, 1); else m.tower.quad(a, c, z0, z1, tint, Math.max(1, Math.round(L / 3.2)), Math.max(1, Math.round((z1 - z0) / OFFICE)))
}

/** Window fronts, worked out for every dot and not kept as pictures: they stay clean from the kerb to the far side of the bay. */
export function frontMaterial(afar = false): THREE.Material {
  const m = new THREE.MeshStandardNodeMaterial(), mark = attribute<'float'>('own', 'float').add(0.5).floor(), kind = floor(mark.div(1000)), own = mark.sub(kind.mul(1000)), at = uv(), wide = fwidth(at).max(0.0001), paint = attribute<'vec3'>('color', 'vec3')
  const cell = floor(at.add(0.0005)).max(0), pick = (k: number) => hash(cell.x.add(cell.y.mul(61)).add(own.mul(17)).add(k * 7919)), of = (a: number, b: number, c: number) => select(kind.lessThan(0.5), float(a), select(kind.lessThan(1.5), float(b), float(c)))
  type F = THREE.Node<'float'>
  /** The share of a dot that lies between two lines of each cell. */
  const between = (x: F, w: F, a: F, b: F) => { const sum = (v: F) => floor(v).mul(b.sub(a)).add(limit(fract(v).sub(a), float(0), b.sub(a))); return sum(x.add(w.mul(0.5))).sub(sum(x.sub(w.mul(0.5)))).div(w) }
  const glass = between(at.x, wide.x, of(0.035, 0.19, 0.012), of(0.965, 0.81, 0.988)).mul(between(at.y, wide.y, of(0.2, 0.24, 0.3), of(0.985, 0.8, 0.82))).clamp(0, 1), bar = between(at.x, wide.x, float(0.485), float(0.515)).mul(of(0, 1, 1)), blur = smoothstep(0.3, 1, wide.x.max(wide.y))
  const cloth = mix(vec3(0.42, 0.4, 0.36), vec3(0.3, 0.34, 0.37), pick(2)), drawn = step(pick(3).mul(2.2).add(0.45), fract(at.y)), room = mix(vec3(0.03, 0.04, 0.05), vec3(0.08, 0.075, 0.07), pick(4)), clear = mix(mix(room, cloth, drawn), vec3(0.075, 0.08, 0.085), blur), pane = mix(clear, paint.mul(vec3(0.3, 0.36, 0.42)), of(0.72, 0.15, 0.25))
  const dirt = texture(noise, vec2(positionWorld.x.add(positionWorld.z).mul(0.031), positionWorld.y.mul(0.011))).r.mul(0.2).add(0.9), seen = glass.mul(float(1).sub(bar.mul(0.85)))
  m.colorNode = Fn(() => mix(paint.mul(dirt), pane, seen))()
  const slant = float(1).sub(dot(normalWorld, cameraPosition.sub(positionWorld).normalize()).abs()), shown = mirrored().mul(slant.mul(slant).mul(0.4).add(of(0.24, 0.07, 0.12))), on = mix(step(pick(5), float(0.4)), float(0.4), blur)
  m.emissiveNode = shown.mul(seen).mul(float(1).sub(air.night.mul(0.5))).add(mix(vec3(1, 0.76, 0.45), vec3(0.95, 0.93, 0.85), pick(6)).mul(0.6).mul(seen).mul(on).mul(smoothstep(0.05, 0.9, air.night)))
  if (afar) hazy(m)
  return m
}
/** Towers rise out of the haze that hides the streets in front of them, so theirs is thinner. */
export function hazy(m: THREE.MeshStandardNodeMaterial) {
  m.fog = false
  m.outputNode = Fn(() => vec4(mix(output.rgb, air.haze, smoothstep(air.clear, air.hidden.mul(3), positionWorld.sub(cameraPosition).length())), 1))()
}
/** The tall buildings whose tiles are not open: seen from the hills and across the bay. A few draw calls, whatever the number of buildings. */
export class Skyline {
  readonly group = new THREE.Group()
  private parts: { mesh: THREE.Mesh; runs: Map<string, [number, number][]>; all: Uint32Array }[] = []
  private open = new Set<string>()
  /** Built a few at a time: all of it at once would hold up a frame of the ride for a fifth of a second. */
  static *build(tall: Tall[]): Generator<void, Skyline> { const s = new Skyline(); yield* s.raise(tall); return s }
  private *raise(tall: Tall[]): Generator<void> {
    let n = 0
    const plain = new THREE.MeshStandardNodeMaterial({ vertexColors: true }); hazy(plain)
    const looks = { tower: frontMaterial(true), plain }, kinds = ['tower', 'plain'] as const, m = Object.fromEntries(kinds.map((k) => [k, new Mesher()])) as Meshers, runs = Object.fromEntries(kinds.map((k) => [k, new Map<string, [number, number][]>()])) as Record<'tower' | 'plain', Map<string, [number, number][]>>
    // Landmarks with a model of their own have the survey's shape while they are far away.
    for (const b of tall) {
      const was = kinds.map((k) => m[k].pos.length / 3)
      tower(m, b.id, { ring: b.ring, top: b.top }, [], b.foot - 1, b.tiers ?? [], true, b.look)
      if (++n % 3 === 0) yield
      kinds.forEach((k, i) => { const now = m[k].pos.length / 3; if (now > was[i]) { const l = runs[k].get(b.tile); if (l) l.push([was[i], now]); else runs[k].set(b.tile, [[was[i], now]]) } })
    }
    for (const k of kinds) if (m[k].pos.length) {
      const geo = m[k].geometry(), all = Uint32Array.from({ length: m[k].pos.length / 3 }, (_, i) => i); geo.setIndex(new THREE.BufferAttribute(all.slice(), 1))
      const mesh = new THREE.Mesh(geo, looks[k]); mesh.matrixAutoUpdate = false; mesh.name = 'skyline'
      this.parts.push({ mesh, runs: runs[k], all }); this.group.add(mesh); yield
    }
  }
  /** A tile now draws its own towers, or no longer does. */
  hide(tile: string, open: boolean) {
    if (open === this.open.has(tile) || !this.parts.some((p) => p.runs.has(tile))) return
    if (open) this.open.add(tile); else this.open.delete(tile)
    for (const p of this.parts) {
      if (!p.runs.has(tile)) continue
      const index = p.mesh.geometry.index!, into = index.array as Uint32Array
      let n = 0
      for (const [key, runs] of p.runs) if (!this.open.has(key)) for (const [a, b] of runs) { into.set(p.all.subarray(a, b), n); n += b - a }
      index.needsUpdate = true; p.mesh.geometry.setDrawRange(0, n); p.mesh.visible = n > 0
    }
  }
}
