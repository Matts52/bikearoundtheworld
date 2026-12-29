// What drifts through the air near the rider: flakes of snow, and steam from under the streets of Manhattan. Each is one draw that the graphics card moves by itself.
// INVENTED: which manholes steam, how much, and the wind. The fog and the dust are in air.ts, snow that lies in snow.ts, and what each weather does to the light in presets.ts.
import * as THREE from 'three/webgpu'
import { attribute, cameraPosition, float, Fn, fract, mix, positionPrevious, smoothstep, texture, uniform, uv, varying, vec2, vec3 } from 'three/tsl'
import { projection, type Vec } from '../geo/coords.ts'
import { hash, rng } from '../geo/random.ts'
import type { City } from '../world/city.ts'
import { steams } from '../world/weather.ts'
import { air, clock, noise, time as now } from './air.ts'

type N = any // a node of three's shading language
/** Steam and flakes stand still for a player who asked for less movement. */
const time: N = now.mul(air.drift)
const FLAKES = 2800, ROOM = [20, 13, 20] as const, FALL = [0.7, -1.25, 0.4] as const
const VENTS = 10, PUFFS = 14, /** Metres from the rider at which a vent is still drawn. */ AFAR = 260
const flat = (count: number) => { const p = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(); g.setIndex(p.index); for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, p.attributes[k]); g.instanceCount = count; return g }
const mesh = (g: THREE.BufferGeometry, m: THREE.Material, name: string) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.matrixAutoUpdate = false; o.visible = false; o.name = name; return o }
/** A square that faces the camera, `half` wide to each side. `moved`: how far it came since the last frame, so that frames can be laid over one another. */
const facing = (middle: N, half: N, moved: N): N => (Fn as N)((_: unknown, builder: { needsPreviousData(): boolean }) => {
  const m: N = middle.toVar(), to: N = cameraPosition.sub(m).normalize(), right: N = vec3(to.z, 0, to.x.negate()).normalize(), up: N = to.cross(right), at: N = attribute('position', 'vec3'), p: N = m.add(right.mul(at.x).add(up.mul(at.y)).mul(half).mul(2)).toVar()
  if (builder.needsPreviousData()) (positionPrevious as N).assign(p.sub(moved))
  return p
})()

/** Where steam comes up: a few junctions in the part of the city that has pipes for it, somewhere on the roadway. The same places on every ride. */
export function vents(city: City): { p: Vec; z: number; seed: number }[] {
  const { graph, ground } = city, geo = projection(city.info.origin), out: { p: Vec; z: number; seed: number }[] = []
  for (const j of graph.junctions) {
    const h = hash(`steam${Math.round(j.p[0])}:${Math.round(j.p[1])}`); if (h % 100 >= 40 || !steams(city.settings.id, geo.toLonLat(j.p[0], j.p[1]) as Vec)) continue
    const a = j.approaches.find((x) => { const e = graph.edges[x.edge]; return e.src.kind === 'street' && !e.src.bridge && !e.inner && e.line.length > 25 }); if (!a) continue
    const e = graph.edges[a.edge], back = 5 + (h >>> 8) % 9, side = (((h >>> 13) % 100) / 100 - 0.5) * 0.9, q = e.line.place(a.dir === 1 ? e.line.length - e.trimB - back : e.trimA + back, side * Math.min(e.section.left, e.section.right))
    out.push({ p: q.p, z: ground.on(e.id, q.p), seed: (h % 997) / 997 })
  }
  return out
}

export class Weather {
  readonly group = new THREE.Group()
  private all: ReturnType<typeof vents>
  private flakes: THREE.Mesh<THREE.InstancedBufferGeometry>
  private steam: THREE.Mesh<THREE.InstancedBufferGeometry> | null = null
  private from = new THREE.InstancedBufferAttribute(new Float32Array(VENTS * PUFFS * 4), 4)
  private much = uniform(1)
  /** Seconds of the game since the last picture. */ private slip = uniform(0)
  private then = 0
  private last: Vec = [Infinity, Infinity]
  constructor(city: City) {
    this.all = vents(city); this.flakes = this.fall(); this.group.add(this.flakes)
    if (this.all.length) this.group.add((this.steam = this.rise()))
  }
  /** Flakes fill a box that goes with the camera: what leaves it on one side comes in on the other. They are solid: glassy ones this small are lost when frames are laid over one another. */
  private fall() {
    const c = rng(5), g = flat(0), m = new THREE.MeshBasicNodeMaterial(); g.setAttribute('own', new THREE.InstancedBufferAttribute(Float32Array.from({ length: FLAKES * 4 }, () => c()), 4))
    const own: N = attribute('own', 'vec4'), room: N = vec3(...ROOM), fall: N = vec3(...FALL).mul(own.w.mul(0.5).add(0.75)), sway: N = time.mul(own.w.mul(1.3).add(0.7)).add(own.x.mul(40)).sin().mul(0.25)
    const middle: N = fract(own.xyz.add(fall.mul(time).add(vec3(sway, 0, sway.mul(0.6))).sub(cameraPosition).div(room))).sub(0.5).mul(room).add(cameraPosition), off: N = middle.sub(cameraPosition).length()
    m.positionNode = facing(middle, off.mul(0.0018).max(own.w.mul(0.007).add(0.007)).mul(smoothstep(0.8, 1.8, off)).mul(smoothstep(10, 7.5, off)), fall.mul(this.slip))
    // Those right at the eye would be white plates, and those at the walls of the box would come and go: both shrink to nothing.
    m.colorNode = air.lit.mul(1.3); m.maskNode = (uv() as N).sub(0.5).length().lessThan(0.5)
    return mesh(g, m, 'flakes') as THREE.Mesh<THREE.InstancedBufferGeometry>
  }
  /** Each vent sends up its puffs one after another; each grows, leans with the wind and thins out. */
  private rise() {
    const g = flat(0), m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }), puff = new THREE.InstancedBufferAttribute(Float32Array.from({ length: VENTS * PUFFS }, (_, i) => (i % PUFFS) / PUFFS), 1)
    this.from.setUsage(THREE.DynamicDrawUsage); g.setAttribute('vent', this.from); g.setAttribute('puff', puff)
    const from: N = attribute('vent', 'vec4'), turn: N = time.mul(0.26).add(attribute('puff', 'float') as N).add(from.w), age: N = fract(turn), one: N = fract(turn.floor().mul(0.618).add((attribute('puff', 'float') as N).mul(7.3)).add(from.w))
    const gust: N = texture(noise, vec2(time.mul(0.012), from.w), 0).r.add(0.25), lean: N = age.mul(age).mul(gust).mul(5.2), middle: N = from.xyz.add(vec3(lean.add(one.sub(0.5).mul(age).mul(1.8)), age.mul(3.3).add(0.15), lean.mul(0.55).add(one.mul(6.28).sin().mul(age).mul(0.8))))
    m.positionNode = facing(middle, age.sqrt().mul(1.5).add(0.2), vec3(0.6, 0.86, 0.3).mul(this.slip).mul(air.drift))
    const a: N = varying(age), o: N = varying(one), away: N = varying(cameraPosition.sub(middle).length()), at: N = (uv() as N).sub(0.5), cloud: N = (texture(noise, (uv() as N).mul(0.27).add(vec2(o, o.mul(3.7))).add(vec2(0, a.mul(-0.08)))) as N).level(0).r
    // Riding through it is a breath of white, never a wall.
    const thick: N = smoothstep(0.5, 0.1, at.length().add(cloud.sub(0.42).mul(1.1).max(-0.05))).mul(smoothstep(0, 0.1, a)).mul(smoothstep(1, 0.35, a)).mul(smoothstep(1.2, 5, away)).mul(smoothstep(AFAR, AFAR * 0.7, away)).mul(0.34).mul(this.much).toVar()
    m.colorNode = air.lit.mul(mix(float(0.72), float(1.02), smoothstep(-0.4, 0.4, at.y.add(cloud.sub(0.5))))); m.opacityNode = thick; m.maskNode = thick.greaterThan(0.012)
    return mesh(g, m, 'steam') as THREE.Mesh<THREE.InstancedBufferGeometry>
  }
  /** Before each picture. `flakes`: how many fall, 0 to 1. `steam`: how much there is, 0 for none. */
  update(p: Vec, flakes: number, steam: number) {
    this.slip.value = Math.max(0, clock.now - this.then); this.then = clock.now
    this.flakes.visible = flakes > 0; this.flakes.geometry.instanceCount = Math.round(FLAKES * (0.15 + 0.85 * flakes))
    if (!this.steam) return
    this.much.value = steam; if (steam <= 0) { this.steam.visible = false; return }
    if (Math.hypot(p[0] - this.last[0], p[1] - this.last[1]) > 12) {
      this.last = [p[0], p[1]]
      const off = (v: { p: Vec }) => Math.hypot(v.p[0] - p[0], v.p[1] - p[1]), near = this.all.filter((v) => off(v) < AFAR + 12).sort((a, b) => off(a) - off(b)).slice(0, VENTS).reverse() // the furthest first: the nearer ones are laid over them
      near.forEach((v, i) => { for (let k = 0; k < PUFFS; k++) this.from.setXYZW(i * PUFFS + k, v.p[0], v.z, -v.p[1], v.seed) }); this.from.needsUpdate = true; this.steam.geometry.instanceCount = near.length * PUFFS
    }
    this.steam.visible = this.steam.geometry.instanceCount > 0
  }
}
