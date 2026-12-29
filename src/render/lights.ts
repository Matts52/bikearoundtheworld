// Traffic lights: where their posts, arms and heads stand, and the lamps in them, which show what the simulation says and nothing else. Red is always at the top.
// WHERE there are signals is the city's record. Which posts have arms, and the colour of the cases, are the habit of each city, JUDGED from photos and memory and not recorded.
import * as THREE from 'three/webgpu'
import { output, texture, uv, vec3, vec4 } from 'three/tsl'
import type { Vec } from '../geo/coords.ts'
import { angleDiff } from '../geo/polyline.ts'
import { light } from '../sim/signals.ts'
import { noLight } from '../world/mouths.ts'
import type { City } from '../world/city.ts'
import type { Approach, Junction } from '../world/graph.ts'
import { tileOf } from '../world/pack.ts'
import { pose, stand as footing } from './place.ts'
import type { Item } from './pool.ts'
import { HUNG } from './shapes.ts'

export interface Manner { /** Colour of the cases and of the posts. */ head: string; steel: string; /** Lamps hang from arms over the far side of the crossing. */ arms: boolean }
export const lightsOf = (city: City): Manner => ({ 'new-york': { head: '#d9a21b', steel: '#8b9092', arms: true }, saskatoon: { head: '#d9a21b', steel: '#9da2a3', arms: true }, baku: { head: '#1d2022', steel: '#8b9092', arms: false } } as Record<string, Manner>)[city.info.id] ?? { head: '#24302c', steel: '#7f8a86', arms: false }
/** Lengths of arm there are, metres. */
export const ARMS = [4.5, 6.5, 8.5] as const
interface Head { m: THREE.Matrix4; p: Vec; junction: Junction; group: number }
export interface Plan { posts: Item[]; masts: Item[][]; heads: Head[]; walks: Head[] }

/** Where everything stands at some junctions. */
export function plan(city: City, junctions: Junction[]): Plan {
  const g = city.graph, out: Plan = { posts: [], masts: ARMS.map(() => []), heads: [], walks: [] }, { arms } = lightsOf(city)
  /** Beside the street at an approach's own stop line; `side` 1 is on the right of those who come. */
  const beside = (a: Approach, side: number, off = 0.7) => { const e = g.edges[a.edge], d = -a.dir * side; return footing(city, e.line.place(a.dir === 1 ? e.line.length - e.trimB + 0.2 : e.trimA - 0.2, d * ((d > 0 ? e.section.left : e.section.right) + off)).p, e.id) }
  const at = (p: Vec, z: number, h: number) => pose(p[0], z, p[1], h).clone()
  for (const j of junctions) if (j.signal) for (const a of j.approaches) {
    const e = g.edges[a.edge]
    if ((!g.carMay(e, a.dir) && !g.bikeMay(e, a.dir)) || noLight(g, a)) continue // no source has a light for bicycles: BUG-35
    const path = e.src.kind === 'path', far = arms && !path ? j.approaches.filter((b) => b !== a && Math.abs(angleDiff(b.heading, a.heading + Math.PI)) < 0.5 && g.edges[b.edge].src.kind !== 'path').sort((x, y) => Math.abs(angleDiff(x.heading, a.heading + Math.PI)) - Math.abs(angleDiff(y.heading, a.heading + Math.PI)))[0] : undefined
    for (const side of path ? [1] : [1, -1]) {
      const q = beside(a, side); out.posts.push({ p: q.p, m: at(q.p, q.z, a.heading) })
      if (!far || side > 0) out.heads.push({ p: q.p, m: at(q.p, q.z + 3.15 + 0.62, a.heading), junction: j, group: a.group })
      // For people on foot, who cross in front of the stop line: each post faces the kerb across the street.
      if (!path) { const h = a.heading - side * (Math.PI / 2); out.walks.push({ p: q.p, m: at([q.p[0] - Math.cos(h) * 0.24, q.p[1] - Math.sin(h) * 0.24], q.z + 2.55, h), junction: j, group: a.group }) }
    }
    if (far) {
      // The arm reaches from the far right corner back over the lanes of those who come.
      const f = g.edges[far.edge], q = beside(far, -1, 0.9), wide = f.section.left + f.section.right, k = wide < 8.5 ? 0 : wide < 13 ? 1 : 2, h = a.heading, left: Vec = [-Math.sin(h), Math.cos(h)]
      out.masts[k].push({ p: q.p, m: at(q.p, q.z, h) })
      for (const t of k ? [0.94, 0.52] : [0.94]) { const p: Vec = [q.p[0] + left[0] * ARMS[k] * t, q.p[1] + left[1] * ARMS[k] * t]; out.heads.push({ p, m: at(p, q.z + HUNG + 0.3 * t, h), junction: j, group: a.group }) }
      const s: Vec = [q.p[0] - Math.cos(h) * 0.26, q.p[1] - Math.sin(h) * 0.26]; out.heads.push({ p: s, m: at(s, q.z + 3.4, h), junction: j, group: a.group })
    }
  }
  return out
}

/** A hand and a walking figure, drawn once: red holds the one, green the other. */
function figures(): THREE.Texture {
  const c = document.createElement('canvas'), n = 64; c.width = n; c.height = n; const g = c.getContext('2d')!; g.fillStyle = '#000'; g.fillRect(0, 0, n, n); g.scale(n / 100, n / 100); g.globalCompositeOperation = 'lighter'; g.lineCap = g.lineJoin = 'round'
  g.fillStyle = g.strokeStyle = '#f00'; g.fill(new Path2D('M30 94V68L13 48Q9 42 15 40Q20 38 24 43L32 52V19Q32 13 37 13Q42 13 42 19V44H45V11Q45 5 50 5Q55 5 55 11V44H58V15Q58 9 63 9Q68 9 68 15V46H71V25Q71 19 76 19Q81 19 81 25V64Q81 78 72 85V94Z'))
  g.fillStyle = g.strokeStyle = '#0f0'; g.beginPath(); g.arc(54, 15, 9, 0, 7); g.fill(); g.lineWidth = 12; g.stroke(new Path2D('M52 32L48 58')); g.lineWidth = 10; g.stroke(new Path2D('M48 58L62 74L66 92M48 58L40 76L26 90')); g.lineWidth = 8; g.stroke(new Path2D('M52 34L64 48L77 52M52 34L36 42L30 56'))
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t
}
const LIT = { red: '#ff1206', yellow: '#ffab00', green: '#00e07c' }, DARK = { red: '#1d0705', yellow: '#1c1405', green: '#05120c' }, ORDER = ['red', 'yellow', 'green'] as const
const HAND = new THREE.Color(1, 0, 0), WALK = new THREE.Color(0, 1, 0), NONE = new THREE.Color(0, 0, 0)
/** Seconds of red left at which people on foot are told not to start any more. */
const LATE = 9
interface Lamps { lamps: THREE.InstancedMesh; walks: THREE.InstancedMesh | null; heads: (Head & { shown: string })[]; feet: (Head & { shown: THREE.Color | null })[] }
export class Signals {
  private tiles = new Map<string, Lamps>()
  /** A lens, bulging towards those who come. */
  private bulb = new THREE.SphereGeometry(0.148, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2).rotateZ(Math.PI / 2).scale(0.45, 1, 1).translate(-0.125, 0, 0)
  private screen = new THREE.PlaneGeometry(0.33, 0.33).rotateY(-Math.PI / 2).translate(-0.11, 0, 0)
  /** Lamps shine through fog: a rider must be able to see a light as far off as on a clear day. */
  private glow = new THREE.MeshBasicNodeMaterial({ fog: false })
  private sign = new THREE.MeshBasicNodeMaterial({ fog: false })
  private city: City
  private at = new Map<string, Junction[]>()
  constructor(city: City) {
    this.city = city; this.bulb.userData.shared = this.screen.userData.shared = true
    // Each copy's colour picks the figure; then red becomes the orange of the hand and green the white of the one who walks.
    const t: any = texture(figures(), uv()), o: any = output; this.sign.colorNode = vec3(t.r, t.g, 0); this.sign.outputNode = vec4(o.r.mul(vec3(1, 0.24, 0.03)).add(o.g.mul(vec3(0.92, 0.96, 1))).add(0.004), 1)
    for (const j of city.graph.junctions) if (j.signal) { const k = tileOf(j.p, city.info.tiles.size); this.at.set(k, [...(this.at.get(k) ?? []), j]) }
  }
  /** The lamps of one tile. Their cases and posts are drawn by things.ts. */
  build(key: string): THREE.Mesh[] {
    const { heads, walks } = plan(this.city, this.at.get(key) ?? [])
    if (!heads.length) return []
    const lamps = new THREE.InstancedMesh(this.bulb, this.glow, heads.length * 3), up = new THREE.Matrix4()
    heads.forEach((h, i) => { for (const k of [0, 1, 2]) { lamps.setMatrixAt(i * 3 + k, up.copy(h.m).multiply(DOWN[k])); lamps.setColorAt(i * 3 + k, NONE) } }); lamps.computeBoundingSphere(); lamps.matrixAutoUpdate = false
    let feet: THREE.InstancedMesh | null = null
    if (walks.length) { feet = new THREE.InstancedMesh(this.screen, this.sign, walks.length); walks.forEach((h, i) => { feet!.setMatrixAt(i, h.m); feet!.setColorAt(i, NONE) }); feet.computeBoundingSphere(); feet.matrixAutoUpdate = false }
    this.tiles.set(key, { lamps, walks: feet, heads: heads.map((h) => ({ ...h, shown: '' })), feet: walks.map((h) => ({ ...h, shown: null })) })
    return feet ? [lamps, feet] : [lamps]
  }
  drop(key: string) { this.tiles.delete(key) }
  update(t: number) {
    for (const { lamps, walks, heads, feet } of this.tiles.values()) {
      let changed = false
      heads.forEach((h, i) => {
        const l = light(h.junction, h.group, t).light
        if (l === h.shown) return
        h.shown = l; changed = true; ORDER.forEach((c, k) => lamps.setColorAt(i * 3 + k, C.set((c === l ? LIT : DARK)[c])))
      })
      if (changed) lamps.instanceColor!.needsUpdate = true
      if (!walks) continue
      changed = false
      feet.forEach((h, i) => { const l = light(h.junction, h.group, t), now = l.light !== 'red' ? HAND : l.left > LATE ? WALK : Math.floor(t * 2) % 2 ? HAND : NONE; if (now !== h.shown) { h.shown = now; changed = true; walks.setColorAt(i, now) } })
      if (changed) walks.instanceColor!.needsUpdate = true
    }
  }
}
const C = new THREE.Color(), DOWN = [0.355, 0, -0.355].map((y) => new THREE.Matrix4().makeTranslation(0, y, 0))
