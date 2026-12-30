// The city from above: every building, the ground from an aerial picture, water, trees and haze, in a few dozen draws. Near the rider the detailed tiles take over, one dissolving into the other.
// Outlines and heights are records; wall colours are INVENTED where no record gives them, and so are all windows. The picture on the ground is of the very place.
import * as THREE from 'three/webgpu'
import { attribute, cameraPosition, dFdx, dFdy, dot, float, floor, Fn, fract, fwidth, hash, instanceIndex, int, ivec2, mix, positionGeometry, positionWorld, screenCoordinate, smoothstep, step, texture, textureLoad, uniform, varying, vec2, vec3, vec4 } from 'three/tsl'
import type { Vec } from '../geo/coords.ts'
import type { City } from '../world/city.ts'
import type { Overview } from '../world/overview.ts'
import { air, banked, noise, time } from './air.ts'
import { SNOW } from './snow.ts'
import { waterColour } from './ground.ts'
import { veil } from './sky.ts'
import type { Sheet } from './stock-worker.ts'
import type { Ask, Chunk, Ground, Net, Shade, Told } from './far-work.ts'
import { once } from './firsts.ts'
import { arrived } from './stock.ts'

type N = any // a node of three's shading language
/** What the game fetches for it. */
export interface FarFiles { data: ArrayBuffer; near: ImageBitmap; wide: ImageBitmap; wet: ImageBitmap }
/** While riding, a block of the city whose tallest house is smaller than this is left out: height over distance, two dots of a screen 1080 high. A tower keeps its block in sight. */
const TINY = 0.0022
/** From this far above the street only the city from above is drawn; below it the streets are there too. */
export const ALOFT = 330
const dotted = (image: ImageBitmap, colour: boolean) => { const t = new THREE.Texture(image as never); t.flipY = false; t.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t }

/** The same, packed eight to one where the graphics card reads that: these are large, and are held through every ride. */
async function packed(image: ImageBitmap): Promise<THREE.Texture> {
  const worker = new Worker(new URL('./stock-worker.ts', import.meta.url), { type: 'module' })
  try {
    const { levels } = await new Promise<Sheet>((ok, no) => { worker.onmessage = (e: MessageEvent<Sheet>) => ok(e.data); worker.onerror = () => no(new Error('the worker for the city from above stopped')); worker.postMessage(image, [image]) })
    const t = new THREE.CompressedTexture(levels as never, levels[0].width, levels[0].height, THREE.RGB_S3TC_DXT1_Format); t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true; return t
  } finally { worker.terminate() }
}

export class Far {
  readonly group = new THREE.Group()
  /** What is drawn and how much memory its shapes take, for the report. */
  readonly stats = { buildings: 0, triangles: 0, bytes: 0, trees: 0 }
  head!: Overview
  private worker: Worker
  private ground: THREE.Mesh | null = null
  private trees: THREE.Mesh | null = null
  private blocks: { mesh: THREE.Mesh; box: Chunk['box']; tall: number }[] = []
  /** How far each tile of the pack has given way to its detailed self, 0 to 255; the first is for what lies beyond. */
  private state!: THREE.DataTexture
  private open = new Set<string>()
  private index = new Map<string, number>()
  private shade: { t: THREE.DataTexture; at: THREE.UniformNode<'vec4', THREE.Vector4> }
  private lit = new THREE.Vector3()
  private busy = false
  private melt = uniform(1)
  private edge = uniform(new THREE.Vector4())
  private readonly level: number

  /** `own`: outlines of the buildings that have a model of their own. */
  static async make(city: City, files: FarFiles, pack = false, own: Vec[][] = []): Promise<Far> { const f = new Far(city); await f.open_(city, files, pack, own); return f }
  private constructor(city: City) {
    const sea = city.info.sea; this.level = city.streets.flow ? -Infinity : typeof sea === 'object' ? sea.level : city.info.base ? -Infinity : 0.3
    this.worker = new Worker(new URL('./far-work.ts', import.meta.url), { type: 'module' })
    const t = new THREE.DataTexture(new Uint16Array([half0, half0]), 1, 1, THREE.RGFormat, THREE.HalfFloatType); t.needsUpdate = true; this.shade = { t, at: uniform(new THREE.Vector4(0, 0, 1, 1)) as never }
    this.group.name = 'far'; this.group.matrixAutoUpdate = false
  }
  private async open_(city: City, files: FarFiles, pack: boolean, own: Vec[][]) {
    const { info, ground } = city, [w, s, e, n] = info.bounds, f = info.far, step = Math.max(14, Math.max(e - w, n - s) / 460), M = 180, near: Net = { x: w - M, y: s - M, step, nx: Math.ceil((e - w + 2 * M) / step) + 1, ny: Math.ceil((n - s + 2 * M) / step) + 1, z: new Float32Array(0) }
    near.z = new Float32Array(near.nx * near.ny)
    for (let j = 0, since = performance.now(); j < near.ny; j++) { for (let i = 0; i < near.nx; i++) near.z[j * near.nx + i] = ground.height(near.x + i * step, near.y + j * step); if (performance.now() - since > 6) { await new Promise((ok) => setTimeout(ok)); since = performance.now() } }
    const wide: Net = { x: f.x, y: f.y, step: f.stepX, nx: f.nx, ny: f.ny, z: Float32Array.from(city.far, (v) => v / 100 + (info.base ?? 0)) }
    this.lit.copy(air.sun.value)
    const told = new Promise<Extract<Told, { kind: 'shapes' }>>((ok, no) => { this.worker.onerror = (e) => no(new Error(e.message)); this.worker.onmessage = (m: MessageEvent<Told>) => { if (m.data.kind === 'shapes') ok(m.data); else this.shadow(m.data.shade) } })
    this.worker.postMessage({ data: files.data, near, wide, sun: this.lit.toArray(), level: this.level, own } satisfies Ask, [files.data, near.z.buffer, wide.z.buffer])
    const { head, chunks, ground: land, trees, count } = await told
    this.head = head; head.tiles.forEach((k, i) => this.index.set(k, i + 1)); this.stats.buildings = count
    this.state = new THREE.DataTexture(new Uint8Array(head.tiles.length + 1), head.tiles.length + 1, 1, THREE.RedFormat); this.state.needsUpdate = true
    this.edge.value.set(...head.wide)
    const pictures = { near: pack ? await packed(files.near) : dotted(files.near, true), wide: pack ? await packed(files.wide) : dotted(files.wide, true), wet: dotted(files.wet, false) }
    const look = this.houses(pictures, head)
    for (const c of chunks) { const mesh = this.chunk(c, look); this.group.add(mesh); this.blocks.push({ mesh, box: c.box, tall: c.rise }); this.stats.triangles += c.ids.length / 3; this.stats.bytes += c.pos.byteLength + c.paint.byteLength + c.own.byteLength + c.ids.byteLength; await new Promise((ok) => setTimeout(ok)) }
    this.group.add((this.ground = this.land(land, pictures, head)), (this.trees = this.wood(trees, pictures, head)))
  }
  private shadow({ data, nx, ny, x, y, step }: Shade) {
    const { t } = this.shade; t.dispose(); t.image = { data, width: nx, height: ny } as never; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; this.shade.at.value.set(x, y, 1 / (nx * step), 1 / (ny * step)); this.busy = false; arrived()
  }

  // ---------- Light and air, the same for all of it
  /** Light on a place: the sun where nothing stands before it, and the sky, less of it deep between houses. */
  private light(p: N, n: N, off: N): N {
    const at = this.shade.at as N, spot = p.xz.add(n.xz.mul(4)), s: N = texture(this.shade.t, vec2(spot.x.sub(at.x).mul(at.z), spot.y.negate().sub(at.y).mul(at.w))), high = p.y.add(off), sun = smoothstep(-1.6, 1.6, high.sub(s.r)), deep = smoothstep(0, 26, s.g.sub(p.y)), day = float(1).sub(air.night.mul(0.75))
    return (air.sunColour as N).mul(dot(n, air.sun as N).max(0)).mul(sun).mul(3.1).add(dulled(mix(air.middle as N, air.haze as N, 0.35), 0.5).mul(n.y.mul(0.25).add(0.75)).mul(mix(float(0.62), float(0.2), deep))).mul(day)
  }
  /** What the air leaves of it. Beyond the edge of the pictures there is only haze. */
  private through(c: N, p: N): N {
    const d = p.sub(cameraPosition).length(), e = this.edge as N, x = p.x, y = p.z.negate(), rim = x.sub(e.x).min(y.sub(e.y)).min(e.z.sub(x)).min(e.w.sub(y)), thick = veil(d, float(1).add(cameraPosition.y.max(0).add(p.y.max(0)).div(350))), blue = dulled(mix(air.middle as N, air.haze as N, smoothstep(0.35, 0.95, thick)), 0.3)
    return banked(mix(c, blue, thick.max(float(1).sub(smoothstep(100, 2200, rim)))), p)
  }
  private speck(): N { return fract(fract(dot(screenCoordinate, vec2(0.06711056, 0.00583715))).mul(52.9829189)) }
  private picture(p: N, pics: { near: THREE.Texture; wide: THREE.Texture }, h: Overview): N {
    const on = (t: THREE.Texture, b: readonly number[]): N => texture(t, vec2(p.x.sub(b[0]).div(b[2] - b[0]), p.z.add(b[3]).div(b[3] - b[1]))), b = h.near, inn = smoothstep(0, 60, p.x.sub(b[0]).min(float(b[2]).sub(p.x)).min(p.z.add(b[3])).min(p.z.negate().sub(b[1])))
    const c: N = mix(on(pics.wide, h.wide).rgb, on(pics.near, b).rgb, inn), grey = dot(c, vec3(0.3, 0.55, 0.15))
    return mix(vec3(grey), c, 0.86).mul(0.64) // the camera in the aeroplane brightened it: back to what a roof or a road gives back
  }

  private houses(pics: { near: THREE.Texture; wide: THREE.Texture }, h: Overview) {
    const m = new THREE.MeshBasicNodeMaterial({ fog: false }), own: N = attribute('own', 'vec4'), paint: N = attribute('paint', 'vec4'), p: N = positionWorld
    const tile = own.z.mul(65535).add(0.5).floor(), gone: N = varying((textureLoad(this.state, ivec2(int(tile), int(0))) as N).r), seed: N = (varying(own.w.mul(65535)) as N).add(0.5).floor(), u: N = varying(own.x.mul(655.35)), foot: N = varying(own.y.mul(6553.5).sub(1000)), kind: N = varying(paint.a), tint: N = varying(paint.rgb)
    m.positionNode = mix(positionGeometry, vec3(0, -500, 0), step(0.995, gone))
    m.maskNode = this.speck().greaterThan(gone) as never
    m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -2
    m.colorNode = Fn(() => {
      const raw: N = (dFdx(p) as N).cross(dFdy(p)).normalize(), n: N = raw.mul(dot(raw, cameraPosition.sub(p)).sign()).toVar(), roof = step(0.5, kind), plain = step(0.85, kind), glassy = step(0.2, kind).mul(float(1).sub(roof))
      const body = tint.mul(tint).mul(tint.mul(0.3).add(0.7)) // from the screen's scale to light, near enough
      // Rows of windows, worked out as the share of each dot that is glass, so that they fade to an even tone and never shimmer.
      const at = vec2(u.div(2.7), p.y.sub(foot).div(3.4)), w = fwidth(at).max(0.0001), share = (x: N, d: N, a: N, b: N): N => { const sum = (v: N): N => floor(v).mul(b.sub(a)).add(fract(v).sub(a).clamp(0, b.sub(a))); return sum(x.add(d.mul(0.5))).sub(sum(x.sub(d.mul(0.5)))).div(d) }
      const pane = share(at.x, w.x, mix(float(0.3), float(0.05), glassy), mix(float(0.72), float(0.95), glassy)).mul(share(at.y, w.y, mix(float(0.27), float(0.16), glassy), mix(float(0.78), float(0.97), glassy))).clamp(0, 1), cell = floor(at.add(0.001)), chance: N = hash(cell.x.add(cell.y.mul(71)).add(seed.mul(13)))
      const clear = float(1).sub(smoothstep(0.35, 1.1, w.x.max(w.y))), view = p.sub(cameraPosition).normalize(), up = view.reflect(n).y, sky = mix((air.haze as N).mul(0.45), air.middle as N, smoothstep(-0.05, 0.4, up))
      const dark = mix(vec3(0.035, 0.042, 0.05), vec3(0.12, 0.115, 0.1), chance.mul(clear)), glass = mix(dark, body.mul(0.5), glassy.mul(0.6)).add(sky.mul(mix(float(0.1), float(0.34), glassy)))
      const stain = (texture(noise, vec2(p.x.add(p.z).mul(0.013), p.y.mul(0.009))) as N).r.mul(0.24).add(0.88), low = smoothstep(0, 5, p.y.sub(foot)).mul(0.25).add(0.75)
      const wall = body.mul(stain).mul(low), light = this.light(p, n, mix(float(0.4), float(1.4), roof))
      const real = this.picture(p, pics, h).mul(1.12), gravel = body.mul((texture(noise, p.xz.mul(0.045)) as N).g.mul(0.5).add(0.75)), top = snowed(mix(mix(real, body, 0.18), gravel, plain), 0.9)
      const lamp = vec3(1, 0.74, 0.42).mul(step(0.58, chance)).mul(clear).add(vec3(0.42, 0.31, 0.18).mul(float(1).sub(clear))).mul(smoothstep(0.1, 0.9, air.night)).mul(pane).mul(0.9)
      const out = mix(mix(wall.mul(light), mix(glass.mul(light), glass, 0.35), pane.mul(0.92)).add(lamp), top.mul(light), roof)
      return vec4(this.through(out, p), 1)
    })()
    return m
  }
  private chunk(c: Chunk, look: THREE.Material) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(c.pos, 3)); g.setAttribute('paint', new THREE.BufferAttribute(c.paint, 4, true)); g.setAttribute('own', new THREE.BufferAttribute(c.own, 4, true)); g.setIndex(new THREE.BufferAttribute(c.ids, 1))
    const [w, s, e, n, t] = c.box; g.boundingSphere = new THREE.Sphere(new THREE.Vector3((w + e) / 2, t / 2, -(s + n) / 2), Math.hypot(e - w, n - s, t) / 2 + 5)
    const m = new THREE.Mesh(once(g), look); m.matrixAutoUpdate = false; m.name = 'far-houses'; return m
  }
  private land(l: Ground, pics: { near: THREE.Texture; wide: THREE.Texture; wet: THREE.Texture }, h: Overview) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(l.pos, 3)); g.setIndex(new THREE.BufferAttribute(l.ids, 1)); this.stats.bytes += l.pos.byteLength + l.ids.byteLength; this.stats.triangles += l.ids.length / 3
    g.computeVertexNormals()
    const m = new THREE.MeshBasicNodeMaterial({ fog: false }), p: N = positionWorld, lean: N = varying(attribute('normal', 'vec3') as N)
    m.maskNode = this.speck().greaterThan(this.melt) as never
    m.colorNode = Fn(() => {
      const b = h.wide, wet = smoothstep(0.35, 0.62, (texture(pics.wet, vec2(p.x.sub(b[0]).div(b[2] - b[0]), p.z.add(b[3]).div(b[3] - b[1]))) as N).r), land = snowed(this.picture(p, pics, h), 0.75).mul(this.light(p, lean.normalize(), float(0.9)))
      // Water: the colours it has beside the rider (ground.ts), wind on it in broad patches, and the sky at a slant. Waves too small to see from here still spread the sun's image wide and weak: a bright patch, never a white sheet.
      const d = p.sub(cameraPosition), far = d.length(), slip = time.mul(air.drift).mul(0.004), broad = (texture(noise, p.xz.mul(0.00055).add(slip.mul(0.3))) as N).r, mid = (texture(noise, p.xz.mul(vec2(0.0036, 0.0052)).add(slip)) as N).r, fine = (texture(noise, p.xz.mul(vec2(0.031, 0.043)).add(slip.mul(5))) as N).g.sub(0.5).mul(float(1).sub(smoothstep(300, 2200, far)))
      const slant = float(1).sub(d.normalize().y.abs()), shine = slant.pow(4).mul(0.42).add(0.03), sky = mix(air.middle as N, air.haze as N, 0.4).mul(broad.sub(0.5).mul(0.5).add(1).add(fine.mul(0.5))), glint = dot(d.normalize().reflect(vec3(fine.mul(0.12), 1, mid.sub(0.5).mul(0.1)).normalize()), air.sun as N).max(0).pow(26).mul(0.16)
      const sea = waterColour(vec2(broad.mul(0.6).add(mid.mul(0.4)).sub(0.45), fine.mul(0.2))).mul(2.2).mul(float(1).sub(air.night.mul(0.6))).add(sky.mul(shine)).add((air.sunColour as N).mul(glint))
      return vec4(this.through(mix(land, sea, wet), p), 1)
    })()
    const mesh = new THREE.Mesh(g, m); mesh.matrixAutoUpdate = true; mesh.frustumCulled = false; mesh.renderOrder = -0.5; mesh.name = 'far-ground'; return mesh
  }
  /** A crown is a small rough ball, coloured by the picture under it. */
  private wood(list: Float32Array, pics: { near: THREE.Texture; wide: THREE.Texture }, h: Overview) {
    const ball = new THREE.IcosahedronGeometry(1, 0), g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', ball.attributes.position); g.setAttribute('tree', new THREE.InstancedBufferAttribute(list, 4)); g.instanceCount = list.length / 4; this.stats.trees = list.length / 4; this.stats.bytes += list.byteLength
    const m = new THREE.MeshBasicNodeMaterial({ fog: false }), t: N = attribute('tree', 'vec4'), high = t.w.floor(), wide = fract(t.w).mul(62), v: N = positionGeometry, some: N = hash(instanceIndex), foot: N = varying(t.xyz)
    m.positionNode = t.xyz.add(vec3(v.x.mul(wide), v.y.mul(high.mul(0.38)).add(high.mul(0.6)), v.z.mul(wide))); m.maskNode = this.speck().greaterThan(this.melt) as never
    const own: N = varying(some), p: N = positionWorld
    m.colorNode = Fn(() => {
      const raw: N = (dFdx(p) as N).cross(dFdy(p)).normalize(), flat: N = raw.mul(dot(raw, cameraPosition.sub(p)).sign()), leaf = this.picture(foot, pics, h), tone = mix(leaf.mul(0.7), mix(vec3(0.05, 0.062, 0.022), vec3(0.15, 0.1, 0.035), own), 0.6), speck = (texture(noise, p.xz.add(p.y).mul(0.11)) as N).g.mul(0.9).add(0.5)
      return vec4(this.through(snowed(tone.mul(speck), 0.4).mul(this.light(p, flat, float(3))), p), 1)
    })()
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.name = 'far-trees'; return mesh
  }

  /** A tile now draws its own houses, or no longer does. */
  hide(key: string, open: boolean) { if (open) this.open.add(key); else this.open.delete(key) }
  /** Before each frame. `up`: metres the eye is above the street, or null while riding. True when only the city from above need be drawn. */
  show(up: number | null, dt: number, whole = false, eye?: { x: number; z: number }): boolean {
    const aloft = up !== null && (whole || up > ALOFT), data = this.state.image.data as Uint8Array, by = Math.max(1, Math.round(dt * 640))
    for (const { mesh, box: [w, s, e, n], tall } of this.blocks) mesh.visible = up !== null || !eye || tall > TINY * Math.hypot(Math.max(w - eye.x, 0, eye.x - e), Math.max(s + eye.z, 0, -eye.z - n))
    let moved = false
    for (const [key, i] of this.index) { const want = !aloft && this.open.has(key) ? 255 : 0, is = data[i]; if (is !== want) { data[i] = is < want ? Math.min(want, is + by) : aloft ? 0 : Math.max(want, is - by); moved = true } }
    if (moved) this.state.needsUpdate = true
    // The ground from above melts away over the painted streets, held a little over them until it is gone. Going up it is there at once, for by then little can be told apart.
    const melt = this.melt.value = aloft ? 0 : up === null ? 1 : Math.min(1, this.melt.value + dt * 2.5)
    if (this.ground) { this.ground.visible = melt < 1; this.ground.position.y = aloft ? 0 : 1.2 } if (this.trees) this.trees.visible = melt < 1
    // The sun has moved by a degree: the shadows are worked out again, away from the page.
    if (!this.busy && this.lit.angleTo(air.sun.value) > 0.017) { this.busy = true; this.lit.copy(air.sun.value); this.worker.postMessage({ sun: this.lit.toArray() }) }
    return aloft
  }
}
/** Under snow, where so much of it is covered. */
const snowed = (c: N, share: number): N => mix(c, vec3(...SNOW), air.white.mul(share))
/** A colour with a share of its hue taken out. */
const dulled = (c: N, by: number): N => mix(c, vec3(dot(c, vec3(0.25, 0.6, 0.15))), by)
const half0 = 0xf800 // far below any ground, as a half: no shadow yet
