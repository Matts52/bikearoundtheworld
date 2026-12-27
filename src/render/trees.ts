// San Francisco's street trees: one model for each kind, made in code. What stands where, and how big, comes from src/world/trees.ts.
// Crowns and trunks are apart, so a wide crown does not make a fat trunk. Sizes and looks: docs/cycles/cycle-3-trees.md.
import * as THREE from 'three/webgpu'
import type { Vec } from '../geo/coords.ts'
import { clamp } from '../geo/polyline.ts'
import { rng } from '../geo/random.ts'
import type { Ground } from '../world/ground.ts'
import { isPalm, type Tree, TREE_KINDS, type TreeKind } from '../world/trees.ts'
import { Batch } from './movers.ts'
import { merge, paint } from './shapes.ts'

type P3 = [number, number, number]
/** An egg of leaves: middle, half width, half height. `plain` ones are drawn with few corners. */
interface Clump { at: P3; r: number; tall: number; plain?: boolean }
interface Crown {
  clumps: Clump[]; dark: string; light: string
  /** How uneven the surface is, and how many loose leaves break the outline. */
  rough: number; leaves: number; leaf: number
  limbs?: [P3, P3, number][]; bark: string
  /** How much each clump is shaded by itself, against the crown as a whole. */
  apart?: number
  flowers?: { colour: string; count: number; size: number; from: number }
}
const c = (x: number, y: number, z: number, r: number, tall: number, plain = false): Clump => ({ at: [x, y, z], r, tall, plain })
/** Clumps in a circle about the trunk, each a little off its place. */
const ring = (n: number, out: number, y: number, r: number, tall: number, chance: () => number, turn = 0): Clump[] => Array.from({ length: n }, (_, i) => { const a = turn + ((i + (chance() - 0.5) * 0.35) / n) * Math.PI * 2, k = out * (0.9 + chance() * 0.2); return c(Math.cos(a) * k, y * (0.93 + chance() * 0.14), Math.sin(a) * k, r * (0.9 + chance() * 0.2), tall) })
const limbsTo = (clumps: Clump[], r: number): [P3, P3, number][] => clumps.map(({ at: [x, y, z] }) => [[0, 0, 0], [x, y, z], r])

export const BARK: Record<TreeKind, string> = { plain: '#6b5846', sycamore: '#b9b09a', box: '#a5694a', magnolia: '#77706a', fig: '#9a948a', evergreen: '#75685a', plum: '#4a3b38', cherry: '#5f4d48', narrow: '#85796a', elm: '#8c7a68', red: '#6f625a', weeping: '#6a5a4a', olive: '#8d877c', gum: '#cfc4ae', strawberry: '#a8502f', conifer: '#6b5b50', feather: '#7d6a55', fan: '#8f7d6a' }

/** The shape of each kind. Units do not matter: every crown is stretched to one metre wide and tall, then to its own tree. */
function crownOf(kind: Exclude<TreeKind, 'feather' | 'fan'>, look: 0 | 1): Crown {
  const chance = rng(100 + TREE_KINDS.indexOf(kind) * 10 + look), turn = chance() * 6, bark = BARK[kind], r = (n: number, out: number, y: number, size: number, tall: number, at = 0) => ring(n, out, y, size, tall, chance, turn + at)
  switch (kind) {
    case 'plain': return { clumps: r(3, 0.35, 0.8, 0.72, 0.75), dark: '#4c6a35', light: '#7d9a55', rough: 0.2, leaves: 70, leaf: 0.2, bark }
    case 'sycamore': { const low = r(3, 0.62, 0.62, 0.5, 0.46), high = r(3, 0.42, 1.5, 0.52, 0.45, 1); return { clumps: [...low, ...high], dark: '#5a7a38', light: '#93ad5c', rough: 0.32, leaves: 110, leaf: 0.2, limbs: limbsTo([...low, ...high.slice(0, 1)], 0.05), bark } }
    case 'box': return { clumps: [c(0, 1, 0, 0.72, 1), c(0.1, 1.45, 0.05, 0.6, 0.85), c(-0.08, 0.75, 0.08, 0.66, 0.7), c(0, 1.9, 0, 0.42, 0.6)], dark: '#3b5e33', light: '#6d9150', apart: 0.1, rough: 0.1, leaves: 50, leaf: 0.17, bark }
    case 'magnolia': return { clumps: [c(0, 0.5, 0, 1, 0.5), c(0, 0.95, 0, 0.78, 0.65), c(0, 1.45, 0, 0.52, 0.65), c(0, 1.95, 0, 0.26, 0.5)], dark: '#3d4428', light: '#3f6a3a', apart: 0.06, rough: 0.16, leaves: 80, leaf: 0.19, flowers: { colour: '#f4eeda', count: 9, size: 0.075, from: 0.25 }, bark }
    case 'fig': return { clumps: [...r(3, 0.55, 0.5, 0.72, 0.46), c(0, 0.72, 0, 0.85, 0.62)], dark: '#2c4a2a', light: '#4f7540', rough: 0.14, leaves: 90, leaf: 0.16, bark }
    case 'evergreen': return { clumps: (look ? [c(0, 0.8, 0, 0.8, 0.66), c(0.5, 1.2, 0.1, 0.5, 0.5), c(-0.5, 0.6, 0.25, 0.5, 0.42), c(-0.1, 1.45, -0.25, 0.42, 0.4)] : [c(0, 0.8, 0, 0.78, 0.62), c(-0.42, 1.25, 0.2, 0.52, 0.48), c(0.52, 0.65, -0.2, 0.48, 0.42), c(0.2, 1.4, 0.3, 0.4, 0.4)]), dark: '#44652f', light: '#7a9c4a', rough: 0.26, leaves: 90, leaf: 0.18, bark }
    case 'plum': return { clumps: r(3, 0.3, 0.75, 0.72, 0.7), dark: '#3d2330', light: '#74445a', rough: 0.24, leaves: 110, leaf: 0.17, bark }
    case 'cherry': { const top = r(3, 0.56, 1.35, 0.55, 0.42); return { clumps: [...top, c(0, 1.55, 0, 0.62, 0.45)], dark: '#527a3a', light: '#86a858', rough: 0.3, leaves: 110, leaf: 0.17, limbs: limbsTo(top, 0.05), bark } }
    case 'narrow': return { clumps: [c(0, 0.9, 0, 0.46, 0.9), c(0.03, 2, 0, 0.38, 0.85), c(0, 2.95, 0.02, 0.2, 0.6), ...Array.from({ length: 5 }, (_, i) => { const a = turn + i * 2.4; return c(Math.cos(a) * 0.36, 0.75 + i * 0.36, Math.sin(a) * 0.36, 0.19, 0.5, true) })], dark: '#6b8d3c', light: '#a3bd5e', rough: 0.2, leaves: 70, leaf: 0.16, bark }
    case 'elm': { const out = r(5, 0.78, 0.95, 0.46, 0.32); return { clumps: [...out, c(0, 1.28, 0, 0.7, 0.36)], dark: '#56783c', light: '#8fae62', rough: 0.32, leaves: 110, leaf: 0.17, limbs: limbsTo(out.filter((_, i) => i % 2 === 0), 0.045), bark } }
    case 'red': return { clumps: [...r(5, 0.62, 0.42, 0.5, 0.38), c(0, 0.62, 0, 0.85, 0.6)], dark: '#40583c', light: '#74896a', rough: 0.2, leaves: 80, leaf: 0.17, flowers: look === 0 ? { colour: '#b3262b', count: 40, size: 0.1, from: 0.4 } : undefined, bark }
    case 'weeping': return { clumps: [c(0, 1.65, 0, 0.72, 0.42), ...r(3, 0.4, 1.5, 0.5, 0.36), ...Array.from({ length: 9 }, (_, i) => { const a = turn + (i / 9) * Math.PI * 2, y = 0.8 + chance() * 0.2; return c(Math.cos(a) * 0.74, y, Math.sin(a) * 0.74, 0.24, y, true) })], dark: '#64823f', light: '#9db565', rough: 0.24, leaves: 80, leaf: 0.17, limbs: [[[0, 0, 0], [0, 1.4, 0], 0.05]], bark }
    case 'olive': return { clumps: [...r(4, 0.52, 0.7, 0.44, 0.4), c(0.05, 1.1, 0, 0.5, 0.42)], dark: '#6a7a5c', light: '#a3ae90', rough: 0.34, leaves: 110, leaf: 0.15, limbs: [[[0, 0, 0], [0.05, 1, 0], 0.05]], bark }
    case 'gum': return { clumps: [[0.42, 0.35, 0.46], [-0.42, 0.85, 0.5], [0.36, 1.45, 0.48], [-0.28, 2, 0.45], [0.08, 2.5, 0.42]].map(([out, y, size], i) => { const a = turn + i * 0.9; return c(Math.cos(a) * out, y, Math.sin(a) * out, size, 0.34) }), dark: '#5f7a5c', light: '#93a98a', rough: 0.34, leaves: 110, leaf: 0.17, bark }
    case 'strawberry': { const heads = [c(0.42, 0.6, 0.1, 0.5, 0.42), c(-0.36, 0.85, 0.3, 0.48, 0.42), c(-0.05, 1.25, -0.3, 0.5, 0.42)]; return { clumps: heads, limbs: limbsTo(heads, 0.05), dark: '#3f6636', light: '#6f9650', rough: 0.13, leaves: 80, leaf: 0.15, bark } }
    case 'conifer': return { clumps: [c(-0.35, 0.3, 0.2, 0.5, 0.16), c(0.4, 0.75, -0.25, 0.62, 0.17), c(-0.2, 1.2, 0.2, 0.72, 0.18), c(0.25, 1.6, -0.05, 1, 0.2)], dark: '#2b4630', light: '#4d6b45', rough: 0.3, leaves: 80, leaf: 0.18, bark }
  }
}

const V = new THREE.Vector3(), N = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), HUE = new THREE.Color(), DARK = new THREE.Color(), LIGHT = new THREE.Color()
/** Gathers corners one triangle at a time. */
class Mesh {
  pos: number[] = []; nor: number[] = []; col: number[] = []
  corner(p: THREE.Vector3, n: THREE.Vector3, k: THREE.Color) { this.pos.push(p.x, p.y, p.z); this.nor.push(n.x, n.y, n.z); this.col.push(k.r, k.g, k.b) }
  add(g: THREE.BufferGeometry) { this.pos.push(...g.attributes.position.array); this.nor.push(...g.attributes.normal.array); this.col.push(...g.attributes.color.array); g.dispose() }
  /** Stretched to one metre wide and one metre tall, so that a tree is exactly as big as it says. */
  done(low?: number, high?: number, half?: number): THREE.BufferGeometry {
    let y0 = low ?? Infinity, y1 = high ?? -Infinity, out = half ?? 0
    for (let i = 0; i < this.pos.length; i += 3) { if (low === undefined) y0 = Math.min(y0, this.pos[i + 1]); if (high === undefined) y1 = Math.max(y1, this.pos[i + 1]); if (half === undefined) out = Math.max(out, Math.hypot(this.pos[i], this.pos[i + 2])) }
    for (let i = 0; i < this.pos.length; i += 3) { this.pos[i] /= out * 2; this.pos[i + 2] /= out * 2; this.pos[i + 1] = (this.pos[i + 1] - y0) / (y1 - y0) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3)); g.computeBoundingSphere()
    return g
  }
}
/** The same bump for corners that share a place, so clumps have no cracks. */
const bump = (x: number, y: number, z: number, seed: number) => { const s = Math.sin(Math.round(x * 50) * 12.99 + Math.round(y * 50) * 78.23 + Math.round(z * 50) * 37.72 + seed) * 43758.5; return s - Math.floor(s) }

function leaves(o: Crown, seed: number, fine: boolean): THREE.BufferGeometry {
  const chance = rng(seed), out = new Mesh(), { clumps } = o, y0 = Math.min(...clumps.map((k) => k.at[1] - k.tall)), y1 = Math.max(...clumps.map((k) => k.at[1] + k.tall)), middle = (y0 + y1) / 2, apart = o.apart ?? 0.36
  DARK.set(o.dark); LIGHT.set(o.light)
  const buried = (p: THREE.Vector3, own: Clump, by: number) => clumps.some((k) => k !== own && ((p.x - k.at[0]) ** 2 + (p.z - k.at[2]) ** 2) / (k.r * by) ** 2 + (p.y - k.at[1]) ** 2 / (k.tall * by) ** 2 < 1)
  // Lit as one crown, and as clumps: half of each. Dark below and inside, light on top.
  const shade = (p: THREE.Vector3, n: THREE.Vector3, own: Clump, speck: number) => HUE.copy(DARK).lerp(LIGHT, clamp(0.12 + (0.82 - apart) * ((p.y - y0) / (y1 - y0)) + apart * ((p.y - own.at[1]) / own.tall) + speck, 0, 1.12))
  const normal = (p: THREE.Vector3, own: Clump) => N.set((p.x - own.at[0]) / own.r, (p.y - own.at[1]) / own.tall, (p.z - own.at[2]) / own.r).normalize().add(A.set(p.x, (p.y - middle) * 0.8, p.z).normalize().multiplyScalar(0.7)).normalize()
  clumps.forEach((k, i) => {
    const g = new THREE.IcosahedronGeometry(1, fine && !k.plain ? 1 : 0), p = g.attributes.position, three = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
    for (let t = 0; t < p.count; t += 3) {
      three.forEach((v, j) => { v.fromBufferAttribute(p, t + j); const by = 1 + (bump(v.x, v.y, v.z, seed + i * 7) - 0.5) * o.rough; v.set(k.at[0] + v.x * by * k.r, k.at[1] + v.y * by * k.tall, k.at[2] + v.z * by * k.r) })
      if (three.every((v) => buried(v, k, 0.86))) continue
      for (const v of three) { const n = normal(v, k); out.corner(v, n, shade(v, n, k, (bump(v.x, v.y, v.z, 3) - 0.5) * 0.18)) }
    }
    g.dispose()
  })
  /** A loose leaf shape on the outside of a clump, facing out. */
  const stick = (size: number, from: number, colour?: string) => {
    for (let tries = 0; tries < 12; tries++) {
      const k = clumps[Math.floor(chance() * clumps.length)], a = chance() * Math.PI * 2, up = from > 0 ? chance() : chance() * 1.75 - 0.75, flat = Math.sqrt(Math.max(0, 1 - up * up))
      V.set(k.at[0] + Math.cos(a) * flat * k.r * 1.01, k.at[1] + up * k.tall * 1.01, k.at[2] + Math.sin(a) * flat * k.r * 1.01)
      if (buried(V, k, 1) || (V.y - y0) / (y1 - y0) < from) continue
      const n = normal(V, k).clone(), spin = chance() * Math.PI * 2, at = V.clone()
      // Lie on the clump's own skin, which is squashed; the light still sees the crown as one.
      const skin = new THREE.Vector3((at.x - k.at[0]) / k.r ** 2, (at.y - k.at[1]) / k.tall ** 2, (at.z - k.at[2]) / k.r ** 2).normalize()
      A.set(-skin.z, 0.001, skin.x).normalize(); B.crossVectors(skin, A)
      if (colour) HUE.set(colour).multiplyScalar(0.85 + chance() * 0.3); else shade(at, n, k, (chance() - 0.4) * 0.32)
      const flatter = 0.2
      const tip = (j: number, far: number) => { const t = spin + (j / 3) * Math.PI * 2, x = Math.cos(t) * size * far, y = Math.sin(t) * size * far; return at.clone().addScaledVector(A, x).addScaledVector(B, y).addScaledVector(skin, (j === 0 ? flatter : -0.1) * size) }
      for (const [j, far] of [[0, 1.05], [1, 0.95], [2, 0.95]] as const) out.corner(tip(j, far), n, HUE)
      return
    }
  }
  if (fine) for (let i = 0; i < o.leaves * 1.7; i++) stick(o.leaf * (0.32 + chance() * 0.24), 0)
  if (o.flowers) for (let i = 0; i < (fine ? o.flowers.count : o.flowers.count / 2); i++) stick(o.flowers.size * (fine ? 1 : 1.4) * (0.8 + chance() * 0.4), o.flowers.from, o.flowers.colour)
  if (fine) for (const [a, b, r] of o.limbs ?? []) out.add(bough(a, b, r, r * 0.6, o.bark, 5))
  return out.done()
}
/** A tapered stick, open at both ends. */
function bough(a: P3, b: P3, r0: number, r1: number, colour: string, sides: number) {
  const p = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(p), g = new THREE.CylinderGeometry(r1, r0, d.length(), sides, 1, true)
  return paint(g.translate(0, d.length() / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate(p.x, p.y, p.z), colour)
}

/** One flat shape seen from both sides. The light treats it as part of a round head. */
function blade(out: Mesh, a: THREE.Vector3, b: THREE.Vector3, d: THREE.Vector3, dark: THREE.Color, light: THREE.Color) {
  for (const v of [a, b, d]) { N.set(v.x, 0.5 + v.y * 0.6, v.z).normalize(); out.corner(v, N, HUE.copy(dark).lerp(light, clamp(0.55 + v.y * 0.55, 0, 1))) }
}
/** Long arching fronds from one point: Canary Island date palm, queen palm. The point is 0.46 up a head one metre tall. */
function feather(fine: boolean, look: number): THREE.BufferGeometry {
  const out = new Mesh(), chance = rng(71 + look), dark = new THREE.Color('#4f6b35'), light = new THREE.Color('#7f9a55'), count = fine ? 36 : 12, at = (a: number, r: number, y: number) => new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r)
  for (let i = 0; i < count; i++) {
    const a = i * 2.39996 + chance() * 0.3, rise = 1 - i / count, wide = 0.042 + 0.014 * chance() + (fine ? 0 : 0.03), side = at(a + Math.PI / 2, 1, 0)
    // Young fronds stand up in the middle, old ones hang at the outside.
    const reach = 0.42 + 0.08 * chance(), top = 0.72 * rise - 0.02, spine: [number, number][] = [[0.02, 0], [reach * (0.42 - 0.12 * rise), Math.min(0.62, top * 0.95 + 0.06)], [reach * 0.8, top * 0.8 - 0.05], [reach, top * 0.35 - 0.42 * (1 - rise) - 0.1]]
    const steps = fine ? [0, 1, 2, 3] : [0, 1, 3], w = [0.25, 1, 0.8, 0]
    for (let s = 1; s < steps.length; s++) {
      const [r0, y0] = spine[steps[s - 1]], [r1, y1] = spine[steps[s]], w0 = w[steps[s - 1]] * wide, w1 = w[steps[s]] * wide, p = at(a, r0, y0), q = at(a, r1, y1)
      for (const f of [1, -1]) { // the two halves hang down from the rib
        const p2 = p.clone().addScaledVector(side, f * w0).add(V.set(0, -w0 * 0.7, 0)), q2 = q.clone().addScaledVector(side, f * w1).add(V.set(0, -w1 * 0.7, 0))
        blade(out, p, p2, q2, dark, light); if (w1 > 0) blade(out, p, q2, q, dark, light)
      }
    }
  }
  out.add(paint(new THREE.IcosahedronGeometry(0.075, fine ? 1 : 0).scale(1, 2, 1).translate(0, -0.08, 0), '#9a7b4a'))
  return out.done(-0.55, 0.65)
}
/** A tight ball of stiff fans over a skirt of dead ones: Mexican fan palm, cabbage tree. The point is 0.42 up. */
function fan(fine: boolean, look: number): THREE.BufferGeometry {
  const out = new Mesh(), chance = rng(83 + look), dark = new THREE.Color('#5b7a3c'), light = new THREE.Color('#8aa858'), count = fine ? 30 : 12
  for (let i = 0; i < count; i++) {
    const y = 0.95 - 1.35 * (i / count), a = i * 2.39996 + chance() * 0.4, flat = Math.sqrt(1 - Math.min(0.99, y * y)), d = new THREE.Vector3(Math.cos(a) * flat, y, Math.sin(a) * flat), u = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)), v = new THREE.Vector3().crossVectors(d, u), tilt = chance() * 1.2 - 0.6
    const across = u.multiplyScalar(Math.cos(tilt)).addScaledVector(v, Math.sin(tilt)), root = d.clone().multiplyScalar(0.12), n = fine ? 7 : 3
    const tip = (j: number) => { const s = (j / (n - 1)) * 2 - 1, far = (0.5 - 0.13 * s * s) * (j % 2 ? 0.8 : 1); return d.clone().multiplyScalar(far * Math.cos(s * 0.95)).addScaledVector(across, far * Math.sin(s * 0.95) * 0.9).setY(d.y * far * Math.cos(s * 0.95) * 1.1 + across.y * far * Math.sin(s * 0.95)) }
    for (let j = 0; j < n - 1; j++) blade(out, root, tip(j), tip(j + 1), dark, light)
  }
  out.add(paint(new THREE.CylinderGeometry(0.1, 0.17, 0.4, fine ? 8 : 4, 1, true).translate(0, -0.18, 0), '#a58d63'))
  return out.done(-0.4, 0.55)
}

const crowns = (kind: TreeKind, look: 0 | 1, fine: boolean) => (kind === 'feather' ? feather(fine, look) : kind === 'fan' ? fan(fine, look) : leaves(crownOf(kind, look), 500 + TREE_KINDS.indexOf(kind) * 20 + look, fine))
/** Trunks have a radius of one and a height of one. Each tree brings its own bark colour. */
type TrunkKind = 'one' | 'patched' | 'three' | 'palm'
function trunks(): Record<TrunkKind, { near: THREE.BufferGeometry; far: THREE.BufferGeometry }> {
  const W = '#ffffff', stick = (sides: number) => merge([bough([0, 0, 0], [0, 0.12, 0], 1.5, 1.05, W, sides), bough([0, 0.12, 0], [0, 1, 0], 1.05, 0.7, W, sides)]), far = () => bough([0, 0, 0], [0, 1, 0], 1.1, 0.75, W, 4)
  const three = (sides: number) => merge([0, 1, 2].map((i) => { const a = i * 2.1; return bough([Math.cos(a) * 0.35, 0, Math.sin(a) * 0.35], [Math.cos(a) * 5, 1, Math.sin(a) * 5], 0.62, 0.36, W, sides) }))
  // Where bark has come off a plane tree: paler plates just proud of the trunk.
  const patches = [[0.3, 0.28], [2.2, 0.42], [4, 0.55], [5.3, 0.33]].map(([a, y]) => paint(new THREE.CylinderGeometry(0.93, 1.04, 0.13, 2, 1, true, a, 0.95).translate(0, y, 0), '#ffffff')), dim = bough([0, 0, 0], [0, 1, 0], 1.12, 0.68, '#cfcac0', 7)
  const palm = (sides: number) => merge(Array.from({ length: 7 }, (_, i) => bough([0, i / 7, 0], [0, (i + 1) / 7, 0], i ? 0.98 - i * 0.02 : 1.2, 0.96 - i * 0.02, i % 2 ? '#f1ece4' : W, sides)))
  return { one: { near: stick(7), far: far() }, patched: { near: merge([dim, ...patches]), far: far() }, three: { near: three(5), far: three(3) }, palm: { near: palm(8), far: far() } }
}
const trunkOf = (t: Tree): TrunkKind => (isPalm(t.kind) ? 'palm' : t.kind === 'sycamore' ? 'patched' : t.stems ? 'three' : 'one')
/** Both levels of every crown, for the tests. */
export const crownModels = () => TREE_KINDS.flatMap((kind) => ([0, 1] as const).map((look) => ({ kind, look, near: crowns(kind, look, true), far: crowns(kind, look, false) })))
export const trunkModels = trunks

const M = new THREE.Matrix4(), S = new THREE.Vector3(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), O = new THREE.Vector3()
/** Where a tree's crown and trunk go. `foot` is the height of the ground. */
export function placed(t: Tree, foot: number): { crown: THREE.Matrix4; trunk: THREE.Matrix4 } {
  const tip = V.set(Math.sin(t.lean) * Math.cos(t.toward), Math.cos(t.lean), -Math.sin(t.lean) * Math.sin(t.toward)), base = new THREE.Matrix4().compose(O.set(t.p[0], foot, -t.p[1]), Q.setFromUnitVectors(UP, tip), S.setScalar(1)).multiply(M.makeRotationY(t.turn)), r = t.stems ? t.r * 0.5 : t.r
  return { crown: base.clone().multiply(M.makeScale(t.w, t.h - t.clear, t.w).setPosition(0, t.clear, 0)), trunk: base.multiply(M.makeScale(r, t.trunk + 0.4, r).setPosition(0, -0.4, 0)) } // a little underground, for slopes
}

/** Full models this near, simple ones beyond, nothing past the last. Metres. A tree changes back only a little later, so it does not flicker. */
export const NEAR = 125, BACK = 145, FAR = 620
/** Full models of one kind that can show at once. A test checks that no place needs more. */
export const MOST = 400, MOST_TRUNKS = 2000
/** How far the rider goes before the trees are sorted again. */
const STEP = 8
/** One batch for each model, filled again with the trees round the rider as they move: few draws, however many kinds there are. */
export class Trees {
  readonly group = new THREE.Group()
  private list: { p: Vec; crown: THREE.Matrix4; trunk: THREE.Matrix4; leaf: THREE.Color; bark: THREE.Color; at: number; stem: TrunkKind; near: boolean }[]
  private crowns: { near: Batch; far: Batch }[] = []
  private trunks: Record<TrunkKind, { near: Batch; far: Batch }>
  private was: Vec = [Infinity, Infinity]
  constructor(trees: readonly Tree[], ground: Ground) {
    this.list = trees.map((t) => ({ p: t.p, ...placed(t, ground.height(t.p[0], t.p[1])), leaf: new THREE.Color(t.tint[0] * t.tint[1], t.tint[0], t.tint[0] * t.tint[2]), bark: new THREE.Color(t.kind === 'sycamore' ? '#ddd6c2' : BARK[t.kind]), at: TREE_KINDS.indexOf(t.kind) * 2 + t.look, stem: trunkOf(t), near: false }))
    const leafy = new THREE.MeshLambertNodeMaterial({ vertexColors: true }), thin = new THREE.MeshLambertNodeMaterial({ vertexColors: true, side: THREE.DoubleSide }), wood = trunks()
    const pair = (g: { near: THREE.BufferGeometry; far: THREE.BufferGeometry }, m: THREE.Material, count: number, most = MOST) => ({ near: new Batch(this.group, g.near, m, clamp(count, 1, most), true), far: new Batch(this.group, g.far, m, Math.max(1, count), false) })
    TREE_KINDS.forEach((kind, k) => { for (const look of [0, 1] as const) this.crowns.push(pair({ near: crowns(kind, look, true), far: crowns(kind, look, false) }, isPalm(kind) ? thin : leafy, this.list.filter((t) => t.at === k * 2 + look).length)) })
    this.trunks = Object.fromEntries((Object.keys(wood) as TrunkKind[]).map((k) => [k, pair(wood[k], leafy, this.list.filter((t) => t.stem === k).length, MOST_TRUNKS)])) as Record<TrunkKind, { near: Batch; far: Batch }>
  }
  update(p: Vec) {
    if (Math.hypot(p[0] - this.was[0], p[1] - this.was[1]) < STEP) return
    this.was = [p[0], p[1]]
    const all = [...this.crowns, ...Object.values(this.trunks)].flatMap((b) => [b.near, b.far])
    for (const b of all) b.begin()
    for (const t of this.list) {
      const d = Math.hypot(t.p[0] - p[0], t.p[1] - p[1])
      if (d > FAR) { t.near = false; continue }
      t.near = d < (t.near ? BACK : NEAR)
      const level = t.near ? 'near' : 'far'
      this.crowns[t.at][level].add(t.crown, t.leaf); this.trunks[t.stem][level].add(t.trunk, t.bark)
    }
    for (const b of all) b.end()
  }
}
