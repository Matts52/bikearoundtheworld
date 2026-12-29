// Vehicles: twelve bodies by other people (pipeline/stock/steps/vehicles.ts), the paint, glass and lamps they are drawn with, and which of them stands for what.
// x forward, y up, z to the right. Until the files have arrived, plain shapes made from a few numbers stand in, so the ride never waits.
import * as THREE from 'three/webgpu'
import { attribute, cameraPosition, cameraViewMatrix, dot, faceDirection, float, Fn, fract, mix, normalGeometry, normalWorld, positionGeometry, positionPrevious, positionWorld, screenCoordinate, smoothstep, step, texture, varying, vec2, vec3, vec4 } from 'three/tsl'
import { clamp } from '../geo/polyline.ts'
import { air, clearOfRider, noise, outOfView } from './air.ts'
import { blob, coat, join, type P3, sheet, STUFF, type Stuff, turned } from './finish.ts'
import { arrived, stockUrl } from './stock.ts'

type N = any // a node of three's shading language
type BufferGeometry = THREE.BufferGeometry
/** What a corner belongs to; the same numbers as in the pipeline. `plain` has no picture: its uv says how light it is and how much of it is painted. */
export const KIND = { body: 0, glass: 1, head: 2, tail: 3, amber: 4, clear: 5, plain: 6 } as const
export interface Model {
  name: string
  /** From close by: all but the glass, then the glass, which shows the seats behind it. Neither has wheels. */
  near: BufferGeometry; glass: BufferGeometry
  /** The same with wheels that stand still. */
  whole: BufferGeometry
  /** From further off: wheels and dark glass in one piece, and fewer triangles. */
  mid: BufferGeometry; far: BufferGeometry
  /** A wheel round its own middle, its face to the right. */
  wheel: BufferGeometry; axles: [number, number]; track: number; r: number
  /** What it fills, mirrors and all. */
  box: THREE.Box3
}
/** In the order of the pipeline. */
export const NAMES = ['saloon', 'hatchback', 'small', 'coupe', 'estate', 'suv', 'minivan', 'pickup', 'van', 'truck', 'bus', 'taxi'] as const
export type Name = (typeof NAMES)[number]

// ---- Which one, and in what colour. All of it INVENTED: no count of bodies or colours by city has been found. ----
type Mix = [Name, number][]
const CARS: Mix = [['saloon', 0.38], ['hatchback', 0.24], ['small', 0.1], ['estate', 0.18], ['coupe', 0.1]], TALL: Mix = [['suv', 0.66], ['minivan', 0.17], ['pickup', 0.17]]
const MIXES: Record<string, { cars?: Mix; tall?: Mix; /** Share of low cars that are cabs, driving and parked. */ cabs?: [number, number] }> = {
  'new-york': { cabs: [0.4, 0.02] },
  'sf-wiggle': { cars: [['saloon', 0.28], ['hatchback', 0.34], ['small', 0.16], ['estate', 0.14], ['coupe', 0.08]] },
  saskatoon: { cars: [['saloon', 0.42], ['hatchback', 0.24], ['small', 0.08], ['estate', 0.16], ['coupe', 0.1]], tall: [['suv', 0.45], ['minivan', 0.12], ['pickup', 0.43]] },
  baku: { cars: [['saloon', 0.62], ['hatchback', 0.16], ['small', 0.12], ['estate', 0.06], ['coupe', 0.04]], tall: [['suv', 0.86], ['minivan', 0.1], ['pickup', 0.04]] },
}
/** The same shade always gives the same roll, and rolls with other numbers do not follow it. */
const roll = (tint: number, k: number) => { const x = Math.sin(tint * 912.71 + k * 78.233) * 43758.5453; return x - Math.floor(x) }
const pick = (mix: Mix, t: number): Name => { for (const [n, share] of mix) if ((t -= share) < 0) return n; return mix[0][0] }
/** Which model stands for a shape (0 car, 1 tall car, 2 van or lorry) of a certain shade in a city. */
export function modelFor(shape: 0 | 1 | 2 | 'bus', tint: number, city = '', moving = false): number {
  const m = MIXES[city] ?? {}, name: Name = shape === 'bus' ? 'bus' : shape === 2 ? (roll(tint, 1) < 0.62 ? 'van' : 'truck') : shape === 1 ? pick(m.tall ?? TALL, roll(tint, 1)) : m.cabs && roll(tint, 2) < m.cabs[moving ? 0 : 1] ? 'taxi' : pick(m.cars ?? CARS, roll(tint, 1))
  return NAMES.indexOf(name)
}
/** Red, green and blue; then how much of it is metal flakes (0 or 1), and how dirty it is (0 to 1). */
export type Paint = readonly [r: number, g: number, b: number, flakes: number, dirt: number]
const colour = (c: string) => { const k = new THREE.Color(c); return [k.r, k.g, k.b] as const }
/** Real streets are mostly white, black and grey. */
const PAINTS: [string, number, 0 | 1][] = [['#e9e9e6', 0.2, 0], ['#d9d7cf', 0.04, 1], ['#0d0e10', 0.19, 0], ['#1b1d21', 0.07, 1], ['#4a4d52', 0.13, 1], ['#6b6f73', 0.06, 1], ['#a3a7aa', 0.13, 1], ['#1c2c49', 0.05, 1], ['#2b4f7d', 0.03, 1], ['#6e1416', 0.045, 1], ['#a3191b', 0.02, 0], ['#26352b', 0.015, 1], ['#8b7d66', 0.02, 1]]
const WORK: [string, number, 0 | 1][] = [['#eceae5', 0.74, 0], ['#24262a', 0.08, 0], ['#8f9396', 0.08, 1], ['#274469', 0.06, 0], ['#7b1d1b', 0.04, 0]]
const STRIPES: Record<string, string> = { 'new-york': '#174a94', 'sf-wiggle': '#8c2a24', saskatoon: '#1f6a57', baku: '#7d2036' }
const drawn = PAINTS.map(([c, , f]) => [...colour(c), f] as const), work = WORK.map(([c, , f]) => [...colour(c), f] as const), yellow = colour('#f3a806'), green = colour('#7cb342'), stripes = new Map(Object.entries(STRIPES).map(([k, c]) => [k, colour(c)]))
const at = (list: [string, number, 0 | 1][], t: number) => { for (let i = 0; i < list.length; i++) if ((t -= list[i][1]) < 0) return i; return 0 }
export function paintOf(model: number, tint: number, city = ''): Paint {
  const name = NAMES[model], dirt = 0.25 + 0.75 * roll(tint, 4) ** 1.6, t = roll(tint, 3)
  if (name === 'taxi') return [...(t < 0.9 ? yellow : green), 0, dirt]
  if (name === 'bus') return [...(stripes.get(city) ?? stripes.get('new-york')!), 0, dirt]
  if (name === 'van' || name === 'truck') return [...work[at(WORK, t)], dirt]
  return [...drawn[at(PAINTS, t)], dirt]
}

// ---- Many of one shape in one draw. ----
const WIDE = 24
/** A list of the same thing, filled again when it changes. Each copy brings where it stands (twelve numbers), its paint, and its state: braking, blinking (-1 left, 1 right), lamps on, and how much of it is there; last, how far it has come since the frame before, for the smoothing of edges over time. All in one buffer, of which only the part in use is sent. */
export class Herd {
  readonly mesh: THREE.Mesh
  size = 0
  private data: THREE.InstancedInterleavedBuffer
  private shape: THREE.InstancedBufferGeometry
  private room: number
  private sent = { start: 0, count: 0 }
  constructor(group: THREE.Group, g: BufferGeometry, material: THREE.Material, room: number, shadow: boolean) {
    this.room = room; const own = (this.shape = new THREE.InstancedBufferGeometry()), data = (this.data = new THREE.InstancedInterleavedBuffer(new Float32Array(room * WIDE), WIDE, 1))
    for (const [k, a] of Object.entries(g.attributes)) own.setAttribute(k, a)
    own.setIndex(g.index); ['row0', 'row1', 'row2', 'paint', 'state', 'came'].forEach((k, i) => own.setAttribute(k, new THREE.InterleavedBufferAttribute(data, 4, i * 4))); own.instanceCount = 0; own.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Infinity)
    const m = (this.mesh = new THREE.Mesh(own, material)); m.frustumCulled = false; m.matrixAutoUpdate = false; m.castShadow = shadow; m.receiveShadow = true; m.visible = false; group.add(m)
  }
  begin() { this.size = 0 }
  add(m: THREE.Matrix4, c: Paint, brake = 0, blink = 0, on = 0, there = 1, came: THREE.Vector3 | null = null) {
    if (this.size >= this.room) return
    const a = this.data.array as Float32Array, e = m.elements; let o = this.size++ * WIDE
    for (let r = 0; r < 3; r++) { a[o++] = e[r]; a[o++] = e[r + 4]; a[o++] = e[r + 8]; a[o++] = e[r + 12] }
    a[o++] = c[0]; a[o++] = c[1]; a[o++] = c[2]; a[o++] = c[3] * 2 + c[4]; a[o++] = brake; a[o++] = blink; a[o++] = on; a[o++] = there; a[o++] = came ? came.x : 0; a[o++] = came ? came.y : 0; a[o] = came ? came.z : 0
  }
  /** Hides one that is there already, or shows it again. */
  show(i: number, yes: boolean) { const o = i * WIDE + 19, a = this.data.array as Float32Array; if (i < this.size && a[o] !== +yes) { a[o] = +yes; this.send() } }
  /** Whether the copy with this number is shown, and where it stands. */
  look(i: number) { const a = this.data.array as Float32Array, o = i * WIDE; return { x: a[o + 3], y: a[o + 7], z: a[o + 11], there: a[o + 19], brake: a[o + 16], blink: a[o + 17], came: a.slice(o + 20, o + 23), row0: a.slice(o, o + 4), row1: a.slice(o + 4, o + 8) } }
  end() { this.shape.instanceCount = this.size; this.mesh.visible = this.size > 0; if (this.size) this.send() }
  private send() { this.sent.start = 0; this.sent.count = this.size * WIDE; const l = this.data.updateRanges; l.length = 0; l.push(this.sent); this.data.needsUpdate = true }
}

// ---- Paint, glass, lamps. ----
let layers = 15
const blank = () => { const d = new Uint8Array(4 * 4 * 4 * layers).fill(0); for (let i = 0; i < d.length; i += 4) d.set([200, 255, 25, 0], i); const t = new THREE.DataArrayTexture(d, 4, 4, layers); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t }
/** r how light, g whether painted, b how rough, a whether metal. */
const skin = blank()
const speck = (): N => fract(fract(dot(screenCoordinate, vec2(0.06711056, 0.00583715))).mul(52.9829189))
/** Tells the renderer where a corner is now and where it was a frame ago. Without the second it takes the corner for one that came from the middle of the map, and edges cannot be smoothed over time. */
const stand = (now: N): N => (Fn as N)((_: unknown, builder: { needsPreviousData(): boolean }) => { const p = now.toVar(); if (builder.needsPreviousData()) (positionPrevious as N).assign(p.sub((attribute('came', 'vec4') as N).xyz)); return p })()
export type Use = 'close' | 'glass' | 'plain'
const made = new Map<string, THREE.MeshStandardNodeMaterial>()
/** `close` has a clear coat over the paint; `glass` lets the seats be seen; `plain` is for whatever is further off. `moving` ones make way when they hide the rider. */
export function vehicleMaterial(use: Use, moving: boolean): THREE.MeshStandardNodeMaterial {
  const key = `${use}${moving}`; let m = made.get(key); if (m) return m
  const coated = use === 'close', p = (m = coated ? new THREE.MeshPhysicalNodeMaterial() : new THREE.MeshStandardNodeMaterial()), a = (n: string): N => attribute(n, 'vec4'), rows = [a('row0'), a('row1'), a('row2')], turn = (v: N): N => vec3(dot(rows[0].xyz, v), dot(rows[1].xyz, v), dot(rows[2].xyz, v))
  p.positionNode = stand(vec3(rows[0].w, rows[1].w, rows[2].w).add(turn(positionGeometry))); const upright: N = varying(turn(normalGeometry)); p.normalNode = upright.normalize().mul(faceDirection).transformDirection(cameraViewMatrix); p.side = THREE.DoubleSide
  const what: N = varying(attribute('what', 'vec2')), uv: N = varying(attribute('uv', 'vec2')), paint: N = varying(a('paint')), state: N = varying(a('state')), spot: N = varying(positionGeometry)
  const is = (k: number): N => step(what.y.sub(k).abs(), 0.5), plain = is(KIND.plain), glass = is(KIND.glass), dots: N = (texture(skin, uv) as N).depth(what.x.add(0.5).toInt())
  const light: N = mix(dots.r, uv.x, plain), painted: N = mix(dots.g, uv.y, plain).mul(glass.oneMinus()), metal: N = dots.a.mul(plain.oneMinus()), flakes = step(1.5, paint.w), dirt = paint.w.sub(flakes.mul(2))
  const lens = is(KIND.head).add(is(KIND.clear)), tail = is(KIND.tail), amber = is(KIND.amber), lamp = lens.add(tail).add(amber), lin = light.pow(2.2)
  // Road dust: thick by the wheels, thin at the windows, in patches that differ from car to car.
  const patch: N = (texture(noise, vec2(spot.x.mul(0.31).add(spot.z.mul(0.2)).add(dirt.mul(7)), spot.y.mul(0.5))) as N), low = smoothstep(0.1, 0.8, spot.y).oneMinus().pow(1.4).mul(patch.r.mul(1.1).add(0.25)).add(patch.g.mul(0.05)).mul(dirt).mul(0.5).clamp(0, 0.45).mul(lamp.mul(0.5).oneMinus())
  const tinted: N = mix(vec3(lin.mul(0.8)), paint.rgb.mul(lin.mul(1.46).min(1)), painted), lamps: N = vec3(lin.mul(0.8).add(0.04)).mul(lens).add(vec3(0.62, 0.02, 0.015).mul(lin.add(0.12)).mul(tail)).add(vec3(0.85, 0.24, 0.02).mul(lin.add(0.12)).mul(amber))
  const clean: N = mix(mix(tinted, lamps, lamp), vec3(0.1, 0.108, 0.11), glass)
  p.colorNode = mix(clean, vec3(0.115, 0.1, 0.082), low.mul(mix(0.3, 1, painted.max(glass))))
  const flake = painted.mul(flakes)
  p.metalnessNode = mix(mix(metal, 0.5, flake), 0.9, glass).mul(low.oneMinus()).mul(lamp.oneMinus())
  p.roughnessNode = mix(mix(mix(mix(dots.b, 0.55, plain), coated ? mix(0.45, 0.36, flakes) : 0.16, painted), 0.03, glass), 0.06, lamp).max(low.mul(0.95))
  if (coated) { const q = p as THREE.MeshPhysicalNodeMaterial; // The coat has a normal of its own, which knows nothing of how each car is turned: left alone it takes whole panels for edge-on, and these mirror the sky and hide the paint.
    q.clearcoatNormalNode = p.normalNode; q.clearcoatNode = painted.mul(0.55).mul(low.mul(1.15).clamp(0, 1).oneMinus()); q.clearcoatRoughnessNode = float(0.045) }
  // Lamps. A whole cluster flashes amber at the corner it stands at, as many cars do, so that it reads from as far as the old blocks did.
  const way = smoothstep(0.25, 0.35, spot.z.mul(state.y)), flash = lamp.mul(way), stop = tail.mul(step(0.5, state.x)), glow = lin.mul(0.75).add(0.4)
  p.emissiveNode = mix(vec3(1, 0.035, 0.02).mul(tail.mul(state.z).mul(air.night).mul(0.22).add(stop.mul(4))).add(vec3(1, 0.93, 0.8).mul(lens.mul(is(KIND.head)).mul(state.z).mul(air.night.mul(5).add(0.35)))), vec3(1, 0.36, 0.02).mul(5), flash).mul(glow).mul(lamp)
  if (use === 'glass') {
    p.transparent = true; p.depthWrite = false; const f = float(1).sub(dot(normalWorld, cameraPosition.sub(positionWorld).normalize()).abs())
    p.opacityNode = float(0.62).add(f.pow(3).mul(0.38)).max(low).mul(step(speck(), state.w))
  }
  if (moving) { p.maskNode = clearOfRider(0.5).and(outOfView()).and(speck().lessThan(state.w)); p.maskShadowNode = state.w.greaterThan(0.5) }
  else { p.maskNode = state.w.greaterThan(0.5); p.maskShadowNode = float(1).greaterThan(0) }
  made.set(key, p)
  return p
}
let blot: THREE.MeshBasicNodeMaterial | null = null
/** The dark under a car, where neither sun nor sky reaches. A flat square, stretched to each. */
export const shade = { shape: (() => { const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); return g })(), material: () => {
  if (blot) return blot
  const m = (blot = new THREE.MeshBasicNodeMaterial({ color: '#000000', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })), a = (n: string): N => attribute(n, 'vec4'), rows = [a('row0'), a('row1'), a('row2')], q: N = vec4(positionGeometry, 1)
  m.positionNode = stand(vec3(dot(rows[0], q), dot(rows[1], q), dot(rows[2], q)))
  const s: N = varying(positionGeometry), state: N = varying(a('state')), half: N = (varying(a('paint')) as N).xy
  // How far from the edge of the car's own outline, in metres: dark within, gone 35 cm further out.
  m.opacityNode = Fn(() => { const d = vec2(s.x, s.z).abs().mul(half.mul(2)).sub(half.sub(0.55)).max(0).length(); return smoothstep(0.02, 0.62, d).oneMinus().mul(0.88).mul(state.w) })()
  return m
} }

// ---- Fetching the real ones. ----
interface Piece { at: number; corners: number; ids: number }
interface Listed { name: string; axles: [number, number]; track: number; r: number; near: Piece; wheel: Piece; mid: Piece; far: Piece }
/** Reads the file that the pipeline wrote. */
export function readModels(file: ArrayBuffer): Model[] {
  const long = new DataView(file).getUint32(0, true), about = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, long))) as { layers: number; models: Listed[] }, from = 4 + long; layers = about.layers
  const shape = ({ at, corners: n, ids }: Piece) => {
    const o = from + at, P = new Int16Array(file, o, n * 3), U = new Uint16Array(file, o + n * 6, n * 2), Q = new Int8Array(file, o + n * 10, n * 4), W = new Uint8Array(file, o + n * 14, n * 2), g = new THREE.BufferGeometry(), nn = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) { const x = Q[i * 4], y = Q[i * 4 + 1], z = Q[i * 4 + 2], l = Math.hypot(x, y, z) || 1; nn[i * 3] = x / l; nn[i * 3 + 1] = y / l; nn[i * 3 + 2] = z / l }
    g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(P, (v) => (v / 32767) * 8), 3)); g.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(U, (v) => v / 65535), 2)); g.setAttribute('what', new THREE.BufferAttribute(Float32Array.from(W), 2)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(file, o + n * 16, ids), 1)); return g
  }
  return about.models.map((m) => assemble(m.name, shape(m.near), shape(m.wheel), m.axles, m.track, m.r, shape(m.mid), shape(m.far)))
}
/** The triangles of one shape that are of glass, or that are not: two lists over the same corners. */
function part(g: BufferGeometry, glass: boolean): BufferGeometry {
  const out = new THREE.BufferGeometry(), what = g.attributes.what, ids: number[] = [], from = g.index!
  for (const [k, a] of Object.entries(g.attributes)) out.setAttribute(k, a)
  for (let i = 0; i < from.count; i += 3) if ((what.getY(from.getX(i)) === KIND.glass) === glass) ids.push(from.getX(i), from.getX(i + 1), from.getX(i + 2))
  out.setIndex(ids); return out
}
function assemble(name: string, body: BufferGeometry, wheel: BufferGeometry, axles: [number, number], track: number, r: number, mid?: BufferGeometry, far?: BufferGeometry): Model {
  const near = part(body, false), four = () => axles.flatMap((x) => [1, -1].map((w) => { const c = wheel.clone(); if (w < 0) c.rotateY(Math.PI); return c.translate(x, r, w * track) })), copy = near.clone(), whole = join([copy, ...four()]), box = new THREE.Box3()
  mid ??= join([body.clone(), ...four()])
  for (const g of [body, whole, mid]) box.union(new THREE.Box3().setFromBufferAttribute(g.attributes.position as THREE.BufferAttribute))
  return { name, near, glass: part(body, true), whole, wheel, mid, far: far ?? mid, axles, track, r, box }
}

/** The models to draw with now. `turn` goes up when better ones have come. */
export const fleet: { models: Model[]; turn: number } = { models: [], turn: 0 }
export const models = (): Model[] => (fleet.models.length ? fleet.models : (fleet.models = standIns()))
let asked = false
/** Fetches the real models, once. Without them the plain shapes stay. */
export function openVehicles() {
  if (asked || typeof document === 'undefined') return
  asked = true
  const pull = async (name: string) => { const r = await fetch(stockUrl(`vehicles/${name}`)); if (!r.ok || /html/.test(r.headers.get('content-type') ?? '')) throw new Error(`no ${name}`); return r }
  const dots = async (name: string) => { const b = await createImageBitmap(await (await pull(name)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), c = new OffscreenCanvas(b.width, b.height), g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(b, 0, 0); b.close(); return g.getImageData(0, 0, c.width, c.height) }
  void (async () => {
    const list = readModels(await (await pull('models.bin')).arrayBuffer()), size = 1024, data = new Uint8Array(size * size * 4 * layers)
    // One at a time: eight of these pictures side by side are 32 MB, and nobody is waiting.
    for (let part = 0; part * 8 < layers; part++) { const c = (await dots(`skin-${part}.avif`)).data; await breath(); const m = (await dots(`skin-${part}-metal.avif`)).data; for (let i = 0; i < m.length; i += 4) c[i + 3] = m[i]; data.set(c, part * 8 * size * size * 4); await breath() }
    skin.dispose(); skin.image = { data, width: size, height: size, depth: layers } as never; skin.needsUpdate = true
    fleet.models = list; fleet.turn++; arrived()
  })().catch((e) => console.warn('No vehicle models; plain shapes stay', e))
}
const breath = () => new Promise((ok) => setTimeout(ok, 0))

// ---- The stand-ins: a skin over cross-sections, lamps and glass laid on it. ----
interface Spec {
  /** Half length and half width, metres: never more than the box the simulation uses. */
  L: number; W: number; sill: number
  /** Height of bonnet, waist and boot along the car, front last. */
  top: [number, number][]
  /** How much the corners are rounded off, seen from above. */
  corner: number
  axles: [number, number]; r: number; arch: number
  /** Glasshouse: foot and head of the windscreen, head and foot of the rear window; roof height; how far the sides lean in. */
  cabin: { a0: number; a1: number; b1: number; b0: number; roof: number; lean: number; drop: number }
  /** Side windows along the glasshouse, 0 at the windscreen and 1 at the back; and their height within it. */
  panes: [number, number][]; sash: [number, number]; rear: [number, number, number]
  doors: number[]; head: Box; tail: Box; signal: Box; rearSignal: Box; mirror: number; kind: 'car' | 'tall' | 'van' | 'bus'
}
/** Across from the middle, and up: from, to, from, to. */
type Box = [number, number, number, number]

const SPECS: Spec[] = [
  { // saloon
    L: 2.22, W: 0.88, sill: 0.24, corner: 0.27, axles: [-1.36, 1.38], r: 0.325, arch: 0.385, kind: 'car',
    top: [[-2.22, 0.86], [-2.12, 0.97], [-1.75, 0.99], [-0.8, 0.95], [0.85, 0.92], [1.15, 0.89], [1.75, 0.78], [2.1, 0.68], [2.22, 0.6]],
    cabin: { a0: 1.02, a1: 0.22, b1: -1.02, b0: -1.78, roof: 1.44, lean: 0.7, drop: 0.05 }, panes: [[0.07, 0.45], [0.49, 0.86]], sash: [0.1, 0.88], rear: [0.82, 0.1, 0.9],
    doors: [0.72, -0.28, -1.12], head: [0.46, 0.82, 0.56, 0.68], tail: [0.4, 0.83, 0.68, 0.82], signal: [0.6, 0.84, 0.48, 0.55], rearSignal: [0.56, 0.83, 0.58, 0.67], mirror: 0.66,
  },
  { // hatchback
    L: 2.12, W: 0.87, sill: 0.25, corner: 0.27, axles: [-1.32, 1.32], r: 0.32, arch: 0.38, kind: 'car',
    top: [[-2.12, 0.9], [-2.04, 0.98], [-1.5, 0.99], [0.95, 0.95], [1.25, 0.92], [1.7, 0.82], [2.0, 0.71], [2.12, 0.62]],
    cabin: { a0: 1.14, a1: 0.34, b1: -1.55, b0: -1.98, roof: 1.5, lean: 0.72, drop: 0.08 }, panes: [[0.06, 0.38], [0.42, 0.72], [0.76, 0.88]], sash: [0.1, 0.88], rear: [0.82, 0.14, 0.86],
    doors: [0.78, -0.22, -1.0], head: [0.46, 0.82, 0.58, 0.71], tail: [0.55, 0.83, 0.72, 0.9], signal: [0.6, 0.84, 0.49, 0.565], rearSignal: [0.58, 0.83, 0.61, 0.705], mirror: 0.76,
  },
  { // tall estate
    L: 2.28, W: 0.89, sill: 0.33, corner: 0.22, axles: [-1.4, 1.42], r: 0.37, arch: 0.445, kind: 'tall',
    top: [[-2.28, 0.98], [-2.21, 1.07], [-1.6, 1.08], [0.95, 1.05], [1.3, 1.03], [1.9, 0.95], [2.17, 0.87], [2.28, 0.78]],
    cabin: { a0: 1.18, a1: 0.46, b1: -1.88, b0: -2.16, roof: 1.69, lean: 0.76, drop: 0.05 }, panes: [[0.06, 0.34], [0.38, 0.65], [0.7, 0.9]], sash: [0.1, 0.87], rear: [0.84, 0.16, 0.86],
    doors: [0.8, -0.24, -1.1], head: [0.48, 0.84, 0.72, 0.84], tail: [0.58, 0.85, 0.82, 1.02], signal: [0.62, 0.85, 0.62, 0.7], rearSignal: [0.6, 0.85, 0.7, 0.805], mirror: 0.78,
  },
  { // van
    L: 2.66, W: 0.965, sill: 0.36, corner: 0.17, axles: [-1.65, 1.72], r: 0.36, arch: 0.44, kind: 'van',
    top: [[-2.66, 1.2], [1.6, 1.2], [1.95, 1.17], [2.35, 1.07], [2.55, 0.96], [2.66, 0.84]],
    cabin: { a0: 2.02, a1: 1.28, b1: -2.58, b0: -2.63, roof: 2.22, lean: 0.88, drop: 0.02 }, panes: [[0.045, 0.24]], sash: [0.06, 0.62], rear: [0.8, 0.2, 0.68],
    doors: [1.35, 0.5, -0.9], head: [0.52, 0.9, 0.76, 0.93], tail: [0.76, 0.93, 0.8, 1.12], signal: [0.64, 0.92, 0.64, 0.74], rearSignal: [0.74, 0.93, 0.66, 0.785], mirror: 1.35,
  },
  { // bus
    L: 5.94, W: 1.25, sill: 0.34, corner: 0.09, axles: [-3.1, 3.55], r: 0.48, arch: 0.58, kind: 'bus',
    top: [[-5.94, 1.22], [5.94, 1.22]],
    cabin: { a0: 5.87, a1: 5.76, b1: -5.84, b0: -5.89, roof: 3.05, lean: 0.965, drop: 0 }, panes: [[0.019, 0.112], [0.122, 0.232], [0.242, 0.349], [0.359, 0.452], [0.462, 0.57], [0.58, 0.69], [0.7, 0.82], [0.83, 0.955]], sash: [0.05, 0.74], rear: [0.8, 0.2, 0.7],
    doors: [], head: [0.72, 1.12, 0.66, 0.84], tail: [0.86, 1.17, 0.92, 1.14], signal: [0.86, 1.17, 0.5, 0.62], rearSignal: [0.86, 1.17, 0.74, 0.9], mirror: 5.7,
  },
]

const PAINT = '#ffffff', GLASS = '#33424d', TRIM = '#17191b', LENS = '#e8edf0', RED = '#8e1712'
/** Half cross-section, sill to middle: how far out (of the half width) at what part of the height. */
const SIDE: [number, number][] = [[0.9, 0], [0.955, 0.07], [0.985, 0.25], [1, 0.48], [0.995, 0.64], [0.972, 0.74], [0.955, 0.86], [0.92, 0.95], [0.84, 0.99], [0.45, 1.015], [0, 1.02]]
const between = (list: [number, number][], x: number) => {
  if (x <= list[0][0]) return list[0][1]
  for (let i = 1; i < list.length; i++) if (x <= list[i][0]) { const [a, p] = list[i - 1], [b, q] = list[i]; return p + ((q - p) * (x - a)) / (b - a || 1) }
  return list[list.length - 1][1]
}
const spread = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n)

function shell(s: Spec) {
  const { L, W, sill, cabin: c } = s, body: BufferGeometry[] = [], rest: BufferGeometry[] = []
  const top = (x: number) => [-0.09, -0.045, 0, 0.045, 0.09].reduce((t, d) => t + between(s.top, clamp(x + d, -L, L)), 0) / 5
  const plan = (x: number) => { const u = Math.abs(x) / L, e = clamp((u - (1 - 0.36 / L)) / (0.36 / L), 0, 1); return W * (1 - 0.03 * u * u - s.corner * e ** 2.3) }
  const out = (f: number) => { for (let i = 1; i < 9; i++) if (f <= SIDE[i][1]) return between([[SIDE[i - 1][1], SIDE[i - 1][0]], [SIDE[i][1], SIDE[i][0]]], f); return f > 1 ? 0 : 0.84 }
  /** How far the ends lean in at the top. Hardly at all where the glasshouse stands right above them. */
  const lip = (x: number) => (s.kind === 'bus' || (x < 0 && c.b0 < -L + 0.2) ? 0.03 : 0.14)
  /** Bumpers stand out furthest a third of the way up; above and below, the ends draw back. */
  const tuck = (x: number, f: number) => { const e = clamp((Math.abs(x) - L * 0.8) / (L * 0.2), 0, 1) ** 2; return x - Math.sign(x) * e * lip(x) * (f - 0.33) ** 2 / 0.45 }
  const height = (x: number, y: number) => (y - sill) / (top(x) - sill)
  const archTop = (x: number) => Math.max(sill, ...s.axles.map((a) => (Math.abs(x - a) < s.arch ? s.r + Math.sqrt(s.arch ** 2 - (x - a) ** 2) : 0)))
  /** A point on the side of the body, `off` metres proud of it. */
  const side = (x: number, y: number, way: number, off = 0): P3 => { const f = height(x, y); return [tuck(x, f), y, way * (plan(x) * out(f) + off)] }
  /** A point on the front (end 1) or back (end -1) of the body, at z and y. */
  const end = (e: number, z: number, y: number, off: number): P3 => {
    const within = (x: number) => y <= top(x) && plan(x) * out(height(x, y)) >= Math.abs(z)
    let a = L - 0.4, b = L
    if (!within(e * a)) z = Math.sign(z) * plan(a) * out(height(e * a, y)) // past the corner: stop there instead of running along the side
    else if (within(e * L)) a = L; else for (let i = 0; i < 22; i++) { const m = (a + b) / 2; if (within(e * m)) a = m; else b = m }
    return [tuck(e * a, height(e * a, y)) + e * off, y, z + Math.sign(z) * off * 0.6]
  }
  const patchSide = (x0: number, x1: number, y0: number, y1: number, way: number, off: number, colour: string, stuff: Stuff, cuts = 1) => sheet(spread(0, 1, 2).map((t) => spread(x0, x1, cuts).map((x) => side(x, y0 + (y1 - y0) * t, way, off))), colour, stuff)
  const patchEnd = (e: number, z0: number, z1: number, y0: number, y1: number, off: number, colour: string, stuff: Stuff, cuts = 5) => sheet(spread(y0, y1, 2).map((y) => spread(0, 1, cuts).map((t) => end(e, z0 + (z1 - z0) * (Math.abs(z1) > W * 0.8 ? Math.sin((t * Math.PI) / 2) : t), y, off))), colour, stuff) // closer together towards the corner, where the skin turns away
  const pair = (e: number, [z0, z1, y0, y1]: Box, off: number, colour: string, stuff: Stuff) => [1, -1].map((w) => patchEnd(e, w * z0, w * z1, y0, y1, off, colour, stuff))

  // The skin. Stations crowd together at the ends and round the wheel arches, where the shape changes fastest.
  const xs = [...new Set([...spread(-L, -L + 0.36, 3), ...spread(L - 0.36, L, 3), ...spread(-L + 0.36, L - 0.36, 4), ...s.axles.flatMap((a) => spread(0, Math.PI, 6).map((t) => a + Math.cos(t) * s.arch * 0.9999))].map((x) => +x.toFixed(4)))].sort((a, b) => a - b)
  const half = [SIDE[0], SIDE[3], SIDE[6], SIDE[8], SIDE[10]]
  const ring = (x: number): P3[] => { const low = archTop(x), t = top(x), one = half.map(([w, f]): P3 => { const y = sill + (t - sill) * f, up = Math.max(y, low), g = height(x, up); return [tuck(x, g), up, plan(x) * (up > y ? out(g) : w)] }); return [...one.map(([a, b, z]): P3 => [a, b, -z]), ...one.slice(0, -1).reverse()] }
  const rows = xs.map(ring)
  body.push(sheet(rows, PAINT, 'paint'))
  for (const row of [rows[0], rows[rows.length - 1]]) { const k = Math.floor(row.length / 2); body.push(sheet([row.slice(0, k + 1), row.slice(k).reverse()], PAINT, 'paint')) } // flat ends

  // The glasshouse: each side is ruled between the waist and the edge of the roof, so its pillars lean as they should.
  const foot = (t: number) => c.a0 + (c.b0 - c.a0) * t, rim = (t: number) => c.a1 + (c.b1 - c.a1) * t, wide = (x: number) => plan(x) * 0.925, roofAt = (t: number) => c.roof - c.drop * t ** 2 - 0.03 * (1 - t) ** 6, roofWide = (t: number) => plan(rim(t)) * c.lean
  const wall = (t: number, h: number, way: number, off: number): P3 => { const x0 = foot(t), w = wide(x0) + (roofWide(t) - wide(x0)) * h + 0.022 * Math.sin(Math.PI * h); return [x0 + (rim(t) - x0) * h, top(x0) - 0.012 + (roofAt(t) - top(x0) + 0.012) * h, way * (w + off)] }
  /** The windscreen (end 1) and rear window (end -1), bowed outwards. u runs across from -1 to 1. */
  const screen = (e: number, u: number, h: number, off: number): P3 => { const p = wall(e === 1 ? 0 : 1, h, 1, 0), bow = (1 - u * u) * (s.kind === 'bus' ? 0.045 : s.kind === 'van' && e === -1 ? 0.02 : 0.13 - 0.07 * h); return [p[0] + e * (bow + off), p[1] + (1 - u * u) * 0.035 * h + off * 0.5, p[2] * u] }
  const pane = (t0: number, t1: number, h0: number, h1: number, way: number, off: number, colour: string, stuff: Stuff) => sheet(spread(h0, h1, 1).map((h) => spread(t0, t1, Math.ceil((t1 - t0) * 6)).map((t) => wall(t, h, way, off))), colour, stuff)
  const glaze = (e: number, u: number, h0: number, h1: number, off: number, colour: string, stuff: Stuff) => sheet(spread(h0, h1, 1).map((h) => spread(-u, u, 4).map((v) => screen(e, v, h, off))), colour, stuff)
  for (const w of [1, -1]) {
    body.push(sheet(spread(0, 1, 2).map((h) => spread(0, 1, 6).map((t) => wall(t, h, w, 0))), PAINT, 'paint'))
    for (const [t0, t1] of s.panes) rest.push(pane(t0, t1, s.sash[0], s.sash[1], w, 0.02, GLASS, 'glass'))
  }
  for (const e of [1, -1]) body.push(sheet(spread(0, 1, 2).map((h) => spread(-1, 1, 4).map((u) => screen(e, u, h, 0))), PAINT, 'paint'))
  const wind = s.kind === 'bus' ? 0.7 : 0.93
  rest.push(glaze(1, 0.92, 0.06, wind, 0.02, GLASS, 'glass'), glaze(-1, s.rear[0], s.rear[1], s.rear[2], 0.02, GLASS, 'glass'))
  body.push(sheet(spread(0, 1, 6).map((t) => spread(-1, 1, 4).map((u): P3 => { const bow = (1 - u * u) * (s.kind === 'bus' ? 0.045 : 0.06); return [rim(t) + bow * (s.kind === 'van' ? 1 - 1.333 * t : 1 - 2 * t), roofAt(t) + (1 - u * u) * 0.035, u * roofWide(t)] })), PAINT, 'paint'))

  // Lamps, plates and grilles.
  rest.push(...pair(1, s.head, 0.008, LENS, 'lamp'), ...pair(-1, s.tail, 0.02, RED, 'lamp'))
  const cars = s.kind !== 'bus', chin = sill + (s.kind === 'car' ? 0.03 : 0.05)
  rest.push(patchEnd(1, -W * 0.62, W * 0.62, chin, chin + (cars ? 0.13 : 0.1), 0.006, TRIM, 'plastic'), patchEnd(-1, -W * 0.62, W * 0.62, chin, chin + 0.13, 0.006, TRIM, 'plastic'))
  if (cars) rest.push(patchEnd(1, -s.head[0] * 0.92, s.head[0] * 0.92, s.head[2] - 0.05, s.head[3] - 0.035, 0.007, TRIM, 'plastic'))
  rest.push(patchEnd(-1, -0.155, 0.155, s.rearSignal[2] - 0.1, s.rearSignal[2] + 0.05, 0.02, '#e9e7df', 'plastic', 1))
  if (s.kind === 'bus') {
    for (const w of [1, -1]) {
      for (const [a, b] of [[-L + 0.4, s.axles[0] - s.arch - 0.04], [s.axles[0] + s.arch + 0.04, s.axles[1] - s.arch - 0.04], [s.axles[1] + s.arch + 0.04, L - 0.4]]) rest.push(patchSide(a, b, 0.42, 1.0, w, 0.015, '#a8362e', 'paint', 6))
      rest.push(patchSide(-L + 0.4, L - 0.4, 1.1, 1.16, w, 0.015, '#4a4f55', 'paint', 10))
    }
    rest.push(glaze(1, 0.8, 0.79, 0.93, 0.02, '#14171a', 'glass')) // where the destination would be: left blank, as no route is on record
    for (const x of [4.55, 0.55]) { rest.push(patchSide(x, x + 1.1, 0.4, 1.17, 1, 0.022, GLASS, 'glass', 4), pane((c.a0 - x - 1.1) / (c.a0 - c.b0), (c.a0 - x) / (c.a0 - c.b0), 0, s.sash[0] + 0.02, 1, 0.024, GLASS, 'glass'))} // doors on the kerb side
    body.push(blob([1.1, 0.13, 0.75], [-2.6, c.roof + 0.09, 0], '#d8d7d2', 'plastic', 5))
  }
  // Underneath: dark, so daylight never shows through the arches.
  const under = new THREE.BoxGeometry(2 * L - 0.5, 0.3, 2 * (W - 0.3)).translate(0, sill + 0.17, 0); rest.push(coat(under, '#0c0d0e', 'rubber'))
  for (const a of s.axles) for (const w of [1, -1]) {
    const well = (z: number) => spread(-0.35, Math.PI + 0.35, 6).map((t): P3 => [a + Math.cos(t) * s.arch, Math.max(sill, s.r + Math.sin(t) * s.arch), w * z])
    rest.push(sheet([well(W * 0.93), well(W - 0.29)], '#0c0d0e', 'rubber'), sheet([well(W - 0.29), well(W - 0.29).map(([, , z]): P3 => [a, s.r, z])], '#0c0d0e', 'rubber'))
  }
  return join([...body, ...rest])
}

/** A wheel at the origin with its outer face towards +z. */
function wheelShape(r: number, bus: boolean): BufferGeometry {
  const rim = r * (bus ? 0.6 : 0.68), half = bus ? 0.14 : 0.105
  return join([turned([[0, half], [rim, half], [r - 0.02, half], [r, half - 0.03], [r, -half]], '#1b1c1e', 'rubber', 14), turned([[0, half + 0.006], [rim * 0.92, half + 0.006]], '#8c9196', 'metal', 14)])
}
/** From colours on corners to the kinds the paint above reads. */
function sorted(g: BufferGeometry): BufferGeometry {
  const c = g.attributes.color, f = g.attributes.finish, n = c.count, uv = new Float32Array(n * 2), what = new Float32Array(n * 2)
  for (let i = 0; i < n; i++) {
    const is = (s: Stuff) => Math.abs(f.getX(i) - STUFF[s][0]) < 0.004, light = Math.max(c.getX(i), c.getY(i), c.getZ(i)) ** (1 / 2.2)
    what[i * 2 + 1] = is('glass') ? KIND.glass : is('lamp') ? (c.getY(i) < 0.1 ? KIND.tail : KIND.head) : KIND.plain
    uv.set(is('paint') && light > 0.95 ? [0.86, 1] : [light, 0], i * 2)
  }
  g.deleteAttribute('color'); g.deleteAttribute('finish'); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('what', new THREE.BufferAttribute(what, 2)); return g
}
/** Plain shapes for all twelve, of which some share one. */
export function standIns(): Model[] {
  const own = SPECS.map((s) => assemble('', sorted(shell(s)), sorted(wheelShape(s.r, s.kind === 'bus')), s.axles, s.W - (s.kind === 'bus' ? 0.17 : 0.125), s.r))
  const which: Record<Name, number> = { saloon: 0, hatchback: 1, small: 1, coupe: 0, estate: 1, suv: 2, minivan: 2, pickup: 2, van: 3, truck: 3, bus: 4, taxi: 0 }
  return NAMES.map((name) => ({ ...own[which[name]], name }))
}
