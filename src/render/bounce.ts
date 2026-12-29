// Sunlight that comes back off lit walls into the shade, in the colour of those walls. A worker (bounce-work.ts) works it out for a net of points round the rider,
// and here it hangs in the scene as one more lamp, so that every material takes it: roads, walls, cars and people alike.
import * as THREE from 'three/webgpu'
import { float, mix, normalWorld, positionWorld, renderGroup, smoothstep, texture3D, uniform, vec3 } from 'three/tsl'
import type { Vec } from '../geo/coords.ts'
import type { City } from '../world/city.ts'
import { type Ask, type Corner, NET, type Told, WALL } from './bounce-work.ts'
import type { Plan } from './facade-plan.ts'

type N = any // a node of three's shading language; its types say less than they cost
/** Share of a front that is wall and not glass, which gives back little that is not a mirror's. JUDGED BY EYE. */
const SOLID = 0.72
/** Metres the rider goes before the net is laid anew, and how far the sun turns (the cosine): about a degree. */
const MOVED = 15, TURNED = 0.99985
/** While houses are still being put up round the rider, a net at most once in so many milliseconds. */
const WAIT = 900
/** The net starts so far under the rider's ground, and heights of the ground are asked every so many metres. */
const BELOW = 22, STEP = 8, ROUND = 112
/** Puts a house's walls at the end of a list, in one ring, as bounce-work.ts reads them. */
export function wallsOf({ sides, low, base, b, top, tint, style }: Plan, out: number[]) {
  const back = style.flank ? new THREE.Color(style.flank[1][0]) : tint, foot = b.lift ? base : low
  for (const s of sides) { const c = s.street ? tint : back; out.push(s.a[0], s.a[1], s.c[0], s.c[1], foot, top, c.r * SOLID, c.g * SOLID, c.b * SOLID) }
}
const blank = () => { const t = new THREE.Data3DTexture(new Uint16Array(NET.nx * NET.ny * NET.nz * 4), NET.nx, NET.ny, NET.nz); t.format = THREE.RGBAFormat; t.type = THREE.HalfFloatType; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t }

class BounceNode extends THREE.AnalyticLightNode<Bounce> {
  static get type() { return 'BounceNode' }
  override setup(builder: N) { builder.context.irradiance.addAssign((this.light as Bounce).falling()); return null }
}
export class Bounce extends THREE.Light {
  private city: City
  private worker: Worker | null = null
  private light = blank(); private way = blank()
  /** The first point of the net in the picture's own axes, and the sun's colour and strength, 0 for none. */
  private corner = uniform(new THREE.Vector3()).setGroup(renderGroup); private sun = uniform(new THREE.Color(0, 0, 0)).setGroup(renderGroup) // sent once a picture and not once an object
  private asked = 0; private busy = false; private stale = false; private had = false
  private at: Vec = [Infinity, 0]; private since = -Infinity; private lit = new THREE.Vector3()
  private came: Told | null = null
  /** What a net took the worker, milliseconds, how many it has made, and the longest the page took to ask for one. Read by the probes. */
  readonly stats = { ms: 0, nets: 0, page: 0 }
  constructor(city: City) {
    super(); this.city = city; this.name = 'bounce'; this.matrixAutoUpdate = false
    if (typeof Worker === 'undefined' || typeof document === 'undefined') return
    this.worker = new Worker(new URL('./bounce-work.ts', import.meta.url), { type: 'module' })
    this.worker.onmessage = (e: MessageEvent<Told>) => { this.came = e.data; this.busy = false }
    this.worker.onerror = (e) => { console.warn('No light off the walls', e.message); this.worker?.terminate(); this.worker = null }
  }
  private tell(a: Ask, give: Transferable[] = []) { this.worker?.postMessage(a, give) }
  open(key: string, walls: Float32Array) { if (walls.length % WALL) throw new Error('bounce: half a wall'); this.tell({ open: key, walls }, [walls.buffer]); this.stale = true }
  close(key: string) { this.tell({ close: key }); this.stale = true }
  /** A net has come that no picture shows yet. */
  get changed() { return this.came !== null }
  /** Hangs what has come and asks for the next net when the rider, the sun or the houses have moved on. `way` points to the sun. */
  update(p: Vec, way: THREE.Vector3, colour: THREE.Color, power: number) {
    if (this.came) {
      const { at, light, way: from, ms } = this.came; this.came = null; this.had = true; this.stats.ms = ms; this.stats.nets++
      this.light.image.data = light as never; this.way.image.data = from as never; this.light.needsUpdate = this.way.needsUpdate = true
      this.corner.value.set(at[0], at[2], -(at[1] + (NET.nz - 1) * NET.flat))
    }
    this.sun.value.copy(colour).multiplyScalar(this.had ? power : 0)
    if (!this.worker || this.busy || power <= 0) return
    const now = performance.now(), moved = Math.hypot(p[0] - this.at[0], p[1] - this.at[1]) >= MOVED || way.dot(this.lit) <= TURNED
    if (!moved && !(this.stale && now - this.since > WAIT)) return
    this.since = now; this.stale = false; this.busy = true; this.at = [p[0], p[1]]; this.lit.copy(way)
    const g = this.city.ground, on = (v: number, step: number) => Math.round(v / step) * step, half = ((NET.nx - 1) * NET.flat) / 2, at: Corner = [on(p[0] - half, NET.flat), on(p[1] - half, NET.flat), on(g.height(p[0], p[1]) - BELOW, NET.high)]
    const n = Math.ceil((2 * half + 2 * ROUND) / STEP) + 1, low = { x: at[0] - ROUND, y: at[1] - ROUND, step: STEP, n, z: new Float32Array(n * n) }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) low.z[j * n + i] = g.height(low.x + i * STEP, low.y + j * STEP)
    this.tell({ id: ++this.asked, at, sun: [way.x, -way.z, way.y], low }, [low.z.buffer]); this.stats.page = Math.max(this.stats.page, performance.now() - now)
  }
  /** Light on the spot that is being drawn. It is read a step off the surface, for points inside a house hold nothing. */
  falling(): N {
    const n: N = normalWorld, size = vec3(NET.nx, NET.ny, NET.nz), at: N = positionWorld.add(n.mul(1.6)).sub(this.corner as N).div(vec3(NET.flat, NET.high, NET.flat)).toVar(), uvw: N = at.add(0.5).div(size)
    const l: N = (texture3D(this.light, uvw) as N).setGroup(renderGroup).level(0).toVar(), w: N = (texture3D(this.way, uvw) as N).setGroup(renderGroup).level(0), open: N = l.a.max(0.05), way: N = w.xyz.div(w.a.max(0.05)).toVar(), one: N = way.length().toVar()
    // From one side it falls as from a lamp there; from all sides a quarter of it reaches any face.
    const facing: N = mix(float(0.25), way.div(one.max(0.001)).dot(n).max(0), one.min(1)), edge: N = at.x.min(at.z).min(float(NET.nx - 1).sub(at.x)).min(float(NET.nz - 1).sub(at.z)), rim: N = at.y.min(float(NET.ny - 1).sub(at.y))
    return l.rgb.div(open).mul(facing).mul(this.sun as N).mul(smoothstep(0, 6, edge)).mul(smoothstep(0, 2, rim))
  }
  override dispose() { this.worker?.terminate(); this.light.dispose(); this.way.dispose(); super.dispose(); return this }
}
;(Bounce as unknown as { registerNode(n: unknown): void }).registerNode(BounceNode)
