// The people of the street: figures made by pipeline/stock/steps/people.ts, drawn as a crowd in three draws however many there are.
// The corners of all figures lie in one picture and the poses of all moves in another. The card looks both up, so one draw can hold
// different people in different steps, and moving a person costs the script sixteen numbers.
import * as THREE from 'three/webgpu'
import { attribute, cameraViewMatrix, cross, dFdx, dFdy, dot, float, Fn, fract, int, ivec2, mix, positionWorld, screenCoordinate, smoothstep, texture, textureLoad, uniform, varyingProperty, vec2, vec3, vec4, vertexIndex } from 'three/tsl'
import { dry } from './snow.ts'
import { card, castMayCome, send, sheets, spend, stockUrl } from './stock.ts'

type N = any // a node of three's shading language; its types say less than they cost
export type MoveName = 'walk' | 'stroll' | 'stand' | 'wait' | 'phone'
/** Where a bone rests, and later where it is. */
export interface Move { at: number; frames: number; seconds: number; round: boolean; stride: number }
export interface Figure { id: string; sex: 'f' | 'm'; /** Hip to ankle, metres. */ long: number; /** Place of each bone when standing with arms out, metres. */ rest: THREE.Vector3[]; /** Which way it points then. */ facing: THREE.Quaternion[]; levels: { from: number; corners: number }[]; moves: Record<MoveName, Move>; /** First row of the poses on a bike. */ ride: number }
interface Level { corners: number; triangles: number; where: number; slant: number; uv: number; bones: number; weights: number; ids: number }
interface File { size: number; /** Those with a sharper picture. */ riders: number[]; bones: [string, string | null][]; people: { id: string; sex: 'f' | 'm'; long: number; rest: number[][]; levels: Level[]; moves: Record<MoveName, { lift: number; stride: number }> }[]; moves: Record<string, { frames: number; seconds: number; tall: number; round: boolean; turns: number; hips: number[][] }> }

const WIDE = 2048
/** Rows of poses on a bike: one round of the pedals, then standing with a foot down. */
export const TURNS = 24
/** A whole body: how far each bone has turned from where it rests, and where it is. Hips first, so a parent is always there before its child. */
export class Body {
  readonly turn: THREE.Quaternion[]
  readonly at: THREE.Vector3[]
  /** Bones drawn out along a line, as given at rest, by so many times. */
  readonly pull: { bone: number; along: THREE.Vector3; by: number }[] = []
  constructor(n: number) { this.turn = Array.from({ length: n }, () => new THREE.Quaternion()); this.at = Array.from({ length: n }, () => new THREE.Vector3()) }
}
const Q = new THREE.Quaternion(), ONE = new THREE.Vector3(1, 1, 1)
const HIPS = new THREE.Vector3(), SCRATCH = new THREE.Matrix4()
/** Where the picture is taken from: it says how much of each person is drawn. */
export const eyeAt = new THREE.Vector3()

export class Crew {
  readonly figures: Figure[] = []
  readonly names: string[]
  readonly riders: number[]
  /** The head of everyone on a bike, by figure and row, to put a helmet on. */
  readonly heads: THREE.Matrix4[][] = []
  readonly parents: number[]
  readonly index: Map<string, number>
  readonly corners: THREE.DataTexture
  readonly ids: THREE.DataTexture
  readonly poses: THREE.DataTexture
  readonly skins: THREE.DataArrayTexture
  /** Corners to draw at each level: as many as the figure with the most. */
  readonly most = [0, 0, 0]
  /** Whether everyone has their clothes. The rider has a sharper picture and does not wait for it. */
  dressed = false
  /** Called when the rider's own pictures are in, or cannot be had: they go before everybody else's. */
  seated!: () => void
  readonly first = new Promise<void>((ok) => { this.seated = ok })
  private rows: Float32Array
  constructor(file: File, skins: THREE.DataArrayTexture) {
    this.skins = skins; this.riders = file.riders; this.names = file.bones.map(([n]) => n); this.index = new Map(this.names.map((n, i) => [n, i])); this.parents = file.bones.map(([, p]) => (p === null ? -1 : this.index.get(p)!))
    const all = file.people.flatMap((p) => p.levels), total = all.reduce((a, l) => a + l.corners, 0), order = all.reduce((a, l) => a + l.triangles * 3, 0)
    const float32 = (cells: number, each: number) => new Float32Array(WIDE * Math.ceil(cells / WIDE) * each)
    let k = 0, row = 0
    const bones = this.names.length
    for (const p of file.people) {
      const levels = p.levels.map((l, i) => {
        const from = k, corners = l.triangles * 3; k += corners; this.most[i] = Math.max(this.most[i], corners)
        return { from, corners }
      })
      const moves = Object.fromEntries((Object.keys(p.moves) as MoveName[]).map((m) => { const f = file.moves[`${p.sex}-${m}`], at = row; row += f.frames; return [m, { at, frames: f.frames, seconds: f.seconds, round: f.round, stride: p.moves[m].stride }] })) as Record<MoveName, Move>
      this.figures.push({ id: p.id, sex: p.sex, long: p.long, rest: p.rest.map((r) => new THREE.Vector3(r[0], r[1], r[2])), facing: p.rest.map((r) => new THREE.Quaternion(r[3], r[4], r[5], r[6])), levels, moves, ride: row }); row += TURNS + 1
    }
    this.rows = new Float32Array(bones * 12 * Math.max(1, row))
    this.corners = plain(float32(Math.max(1, total * 2), 4), WIDE, THREE.RGBAFormat); this.ids = plain(float32(Math.max(1, order), 1), WIDE, THREE.RedFormat); this.poses = plain(this.rows, bones * 3, THREE.RGBAFormat)
  }
  /** Reads the corners of everybody, a level of a figure at a time. */
  async lay(file: File, bin: ArrayBuffer) {
    const corners = this.corners.image.data as unknown as Float32Array, ids = this.ids.image.data as unknown as Float32Array; let c = 0, k = 0
    for (const p of file.people) for (const l of p.levels) {
      const where = new Int16Array(bin, l.where, l.corners * 3), slant = new Uint8Array(bin, l.slant, l.corners * 2), uv = new Uint16Array(bin, l.uv, l.corners * 2), b = new Uint8Array(bin, l.bones, l.corners * 4), w = new Uint8Array(bin, l.weights, l.corners * 4), list = new Uint16Array(bin, l.ids, l.triangles * 3)
      for (let j = 0, o = c * 8; j < l.corners; j++, o += 8) {
        corners[o] = where[j * 3] / 14000; corners[o + 1] = where[j * 3 + 1] / 14000; corners[o + 2] = where[j * 3 + 2] / 14000; corners[o + 3] = (uv[j * 2] >> 4) + (uv[j * 2 + 1] >> 4) * 4096
        corners[o + 4] = slant[j * 2] + slant[j * 2 + 1] * 256; corners[o + 5] = b[j * 4] + b[j * 4 + 1] * 64 + b[j * 4 + 2] * 4096 + b[j * 4 + 3] * 262144; corners[o + 6] = w[j * 4] + w[j * 4 + 1] * 256 + w[j * 4 + 2] * 65536
      }
      for (let j = 0; j < list.length; j++) ids[k + j] = c + list[j]
      c += l.corners; k += list.length; await breath()
    }
    this.corners.needsUpdate = this.ids.needsUpdate = true
  }
  /** Works out every pose of every figure, a figure at a time so that no frame waits long. */
  async bake(file: File, bin: ArrayBuffer, ride: (crew: Crew, f: Figure, turn: number, out: Body) => void) {
    const body = new Body(this.names.length), n = this.names.length
    for (const [i, p] of file.people.entries()) {
      const f = this.figures[i]
      for (const m of Object.keys(p.moves) as MoveName[]) {
        const src = file.moves[`${p.sex}-${m}`], turns = new Int16Array(bin, src.turns, src.frames * n * 4), scale = p.long / src.tall
        for (let t = 0; t < src.frames; t++) {
          for (let b = 0; b < n; b++) { const o = (t * n + b) * 4; body.turn[b].set(turns[o] / 32767, turns[o + 1] / 32767, turns[o + 2] / 32767, turns[o + 3] / 32767).multiply(Q.copy(f.facing[b]).invert()).normalize() }
          const h = src.hips[t]; body.at[0].set(h[0] * scale, h[1] * scale + p.moves[m].lift, h[2] * scale); this.link(f, body); this.write(f, body, this.rows, f.moves[m].at + t, m === 'phone')
        }
      }
      const head = this.index.get('Head')!; this.heads[i] = []
      for (let t = 0; t <= TURNS; t++) { ride(this, f, t, body); this.write(f, body, this.rows, f.ride + t, false); this.heads[i][t] = new THREE.Matrix4().compose(body.at[head], body.turn[head], ONE) }
      await breath()
    }
    this.poses.needsUpdate = true
  }
  /** Puts every bone at the end of its parent. The hips must have their place. */
  link(f: Figure, b: Body) { for (let k = 1; k < this.parents.length; k++) this.hang(f, b, k) }
  hang(f: Figure, b: Body, k: number) { const j = this.parents[k]; b.at[k].copy(f.rest[k]).sub(f.rest[j]).applyQuaternion(b.turn[j]).add(b.at[j]) }
  /** Reads which way every bone is turned, and where the hips are, in a row that was written before. */
  read(f: Figure, row: number, b: Body) {
    const n = this.names.length, m = SCRATCH, e = m.elements
    for (let k = 0; k < n - 1; k++) { const o = (row * n + k) * 12, r = this.rows; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) e[j * 4 + i] = r[o + i * 4 + j]; b.turn[k].setFromRotationMatrix(m); if (!k) b.at[0].set(r[o + 3], r[o + 7], r[o + 11]).add(HIPS.copy(f.rest[0]).applyQuaternion(b.turn[0])) }
  }
  /** Writes one pose as three rows of a matrix for each bone. */
  write(f: Figure, b: Body, to: Float32Array, row: number, phone: boolean) {
    const n = this.names.length
    for (let k = 0; k < n; k++) {
      const o = (row * n + k) * 12, { x, y, z, w } = b.turn[k], size = k === n - 1 && !phone ? 0 : 1
      const a = [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)], r = f.rest[k], p = b.at[k]
      for (const { bone, along, by } of b.pull) if (bone === k) for (let i = 0; i < 9; i += 3) { const d = (a[i] * along.x + a[i + 1] * along.y + a[i + 2] * along.z) * (by - 1); a[i] += d * along.x; a[i + 1] += d * along.y; a[i + 2] += d * along.z }
      for (let i = 0; i < 3; i++) { to[o + i * 4] = a[i * 3] * size; to[o + i * 4 + 1] = a[i * 3 + 1] * size; to[o + i * 4 + 2] = a[i * 3 + 2] * size; to[o + i * 4 + 3] = p.getComponent(i) - (a[i * 3] * r.x + a[i * 3 + 1] * r.y + a[i * 3 + 2] * r.z) * size }
    }
  }
}
const breath = () => new Promise((ok) => setTimeout(ok))
const plain = (data: Float32Array, width: number, format: THREE.PixelFormat) => { const t = new THREE.DataTexture(data as never, width, data.length / width / (format === THREE.RGBAFormat ? 4 : 1), format, THREE.FloatType); t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; return t }
/** A picture for poses that change in every frame. */
export const liveRows = (crew: Crew, rows: number) => plain(new Float32Array(crew.names.length * 12 * rows), crew.names.length * 3, THREE.RGBAFormat)

const load = (t: THREE.Texture, i: N, width = WIDE): N => textureLoad(t, ivec2(i.mod(int(width)), i.div(int(width))))
/** The rider's jacket, painted over whatever clothes the figure came in. Heights and lengths are of the figure at rest, arms out and down, metres. */
export interface Jacket { /** Its lower edge. */ hem: number; /** The middle of the band round the chest. */ chest: number; /** Where the elbow and the wrist are, down and out along the arm. */ elbow: number; wrist: number; /** The middle of the helmet. */ crown: THREE.Vector3 }
/** Where the shirt of a figure ends, above the hips, if not at the usual place. */
const HEM: Record<string, number> = { 'sports-female-02': 0.055 }
/** Room for hair in the helmet (cyclists.ts), from its middle: ahead, up and to the side. */
const ROOMY = new THREE.Vector3(0.15, 0.108, 0.103)
const outward = (p: THREE.Vector3) => Math.abs(p.z) - p.y
export const jacketOf = (crew: Crew, f: Figure): Jacket => { const at = (n: string) => f.rest[crew.index.get(n)!]; return { hem: at('Pelvis').y + (HEM[f.id] ?? -0.035), chest: at('Spine2').y - 0.05, elbow: outward(at('R_Forearm')), wrist: outward(at('R_Hand')), crown: at('Head').clone().add(new THREE.Vector3(0.017, 0.122, 0)) } }
/** The jacket is the yellow of the game's own sign, a little duller, as cloth is. */
export const LOOK = { jacket: '#dd9a1c', band: '#efe6d0', gloves: '#1c4a4e' }
/** One material for everybody. `poses` holds the rows that `play` points at. */
export function crewMaterial(crew: Crew, poses: THREE.Texture, own?: { colour: THREE.Texture; slope: THREE.Texture; /** 1 when the picture is taken from the rider's eyes. */ eyes: N; /** 1 with gloves on. */ gloves: N; jacket: Jacket }): THREE.MeshStandardNodeMaterial {
  const m = dry(new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide })), who = attribute('who', 'vec4') as N, play = attribute('play', 'vec4') as N, place = attribute('place', 'vec4') as N, turn = attribute('turn', 'vec4') as N
  const vNormal = varyingProperty('vec3', 'crewNormal') as N, vUv = varyingProperty('vec2', 'crewUv') as N, vMore = varyingProperty('vec3', 'crewMore') as N, vPart = varyingProperty('vec2', 'crewPart') as N, vRest = varyingProperty('vec2', 'crewRest') as N, spin = (v: N): N => v.add(cross(turn.xyz, cross(turn.xyz, v).add(v.mul(turn.w))).mul(2))
  m.positionNode = Fn(() => {
    // Figures have different numbers of triangles: the rest fall together into nothing.
    const i: N = int(vertexIndex), at: N = i.lessThan(int(who.y)).select(i, int(0)), k: N = int(load(crew.ids, int(who.x).add(at)).r).toVar(), a: N = load(crew.corners, k.mul(2)).toVar(), b: N = load(crew.corners, k.mul(2).add(1)).toVar()
    const bones: N = int(b.y).toVar(), shares: N = int(b.z).toVar(), left: N = float(1).toVar(), part: N = vec2(0).toVar(), r0: N = vec4(0).toVar(), r1: N = vec4(0).toVar(), r2: N = vec4(0).toVar()
    for (let j = 0; j < 4; j++) {
      const bone: N = bones.shiftRight(j * 6).bitAnd(63).mul(3).toVar(), share: N = j < 3 ? float(shares.shiftRight(j * 8).bitAnd(255)).div(255).toVar() : left, row = (r: number): N => mix(textureLoad(poses, ivec2(bone.add(r), int(play.x))), textureLoad(poses, ivec2(bone.add(r), int(play.y))), play.z)
      r0.addAssign((row(0) as N).mul(share)); r1.addAssign((row(1) as N).mul(share)); r2.addAssign((row(2) as N).mul(share)); if (j < 3) left.subAssign(share)
      if (own) { const q: N = bones.shiftRight(j * 6).bitAnd(63).sub(6), inside: N = q.greaterThanEqual(int(0)).and(q.lessThan(int(46))), of: N = q.mod(int(23)); part.addAssign(vec2(inside.and(of.greaterThanEqual(int(5))).select(share, float(0)), inside.and(of.greaterThanEqual(int(7))).select(share, float(0)))) }
    }
    const oct: N = vec2(int(b.x).bitAnd(255), int(b.x).shiftRight(8)).div(255).mul(2).sub(1).toVar(), up: N = float(1).sub(oct.x.abs()).sub(oct.y.abs()).toVar(), fold: N = up.negate().max(0).toVar(), n: N = vec3(oct.x.sub(oct.x.sign().mul(fold)), up, oct.y.sub(oct.y.sign().mul(fold))).normalize().toVar(), hand: N = smoothstep(0.3, 0.6, part.y)
    // Gloves have a thickness, and so have sleeves: some figures came with bare arms.
    let spot: N = a.xyz
    // Hair that would come through the helmet is pressed down under it.
    if (own) { const c = own.jacket.crown, mid: N = uniform(c), out: N = a.xyz.sub(mid).toVar(), far: N = out.div(vec3(ROOMY.x, ROOMY.y, ROOMY.z)).length().max(1); spot = mid.add(out.div(mix(float(1), far, smoothstep(mid.y.sub(0.045), mid.y.sub(0.01), a.y)))) }
    const p: N = vec4(own ? spot.add(n.mul(hand.mul(own.gloves).mul(0.0028).add(smoothstep(0.2, 0.8, part.x).mul(hand.oneMinus()).mul(0.005)))) : a.xyz, 1)
    if (own) { vPart.assign(part); vRest.assign(vec2(a.y, a.z.abs().sub(a.y))) }
    vNormal.assign(spin(vec3(dot(r0.xyz, n), dot(r1.xyz, n), dot(r2.xyz, n)))); const w: N = int(a.w); vUv.assign(vec2(w.bitAnd(4095), w.shiftRight(12)).add(0.5).div(4096)); vMore.assign(vec3(who.z, who.w, play.w))
    return spin(vec3(dot(r0, p), dot(r1, p), dot(r2, p)).mul(place.w)).add(place.xyz)
  })()
  const skin: N = own ? texture(own.colour, vUv) : (texture(crew.skins, vUv) as N).depth(int(vMore.x.add(0.5))), head: N = smoothstep(0.558, 0.567, vUv.y)
  // Nobody has the only coat of its kind: bodies are a little lighter, darker, warmer or colder than the picture.
  const other: N = vec3(vMore.y.mul(0.09), 0, vMore.y.mul(-0.09)).add(fract(vMore.y.mul(7.31)).mul(0.42).add(0.74)); m.colorNode = skin.rgb.mul(mix(other, vec3(1), head))
  m.roughnessNode = mix(float(0.88), float(0.58), head); 
  // Black in the picture means deep shade, as under hair. A black metal gives nothing back, not even sky.
  m.metalnessNode = smoothstep(0.02, 0.004, skin.r.add(skin.g).add(skin.b))
  const speck = fract(fract(dot(screenCoordinate, vec2(0.06711056, 0.00583715))).mul(52.9829189)); m.maskNode = skin.a.greaterThan(0.45).and(vMore.z.greaterThan(speck)); m.maskShadowNode = vMore.z.greaterThan(0.3).and(skin.a.greaterThan(0.45))
  if (own) {
    // The jacket keeps the folds of the clothes under it and loses their colours: each dot is set against the cloth around it.
    // Measures go in as numbers beside the program, not in it: one program then serves every rider, and it is ready before the first has come.
    const hem: N = uniform(own.jacket.hem), chest: N = uniform(own.jacket.chest), sleeve: N = uniform(own.jacket.elbow + (own.jacket.wrist - own.jacket.elbow) * 0.55), grey = (c: N): N => c.rgb.dot(vec3(0.3, 0.6, 0.1)).add(0.004), fold: N = grey(skin).div(grey((texture(own.colour, vUv) as N).level(5))).clamp(0.45, 1.5).pow(0.7), on: N = smoothstep(hem.sub(0.003), hem.add(0.003), vRest.x).mul(head.oneMinus()).mul(smoothstep(0.5, 0.46, vPart.y))
    const stripe = (x: N, middle: N, half: number): N => smoothstep(half + 0.002, half - 0.002, x.sub(middle).abs()), band: N = mix(stripe(vRest.x, chest, 0.04), stripe(vRest.y, sleeve, 0.03), smoothstep(0.45, 0.55, vPart.x))
    const paint = (c: string): N => { const { r, g, b } = new THREE.Color(c); return vec3(r, g, b) }, worn: N = mix(skin.rgb, mix(paint(LOOK.jacket), paint(LOOK.band), band).mul(fold), on)
    // Gloves are painted on: wool with a seam at the wrist and a grain. From the rider's own eyes only the arms are seen, but the shadow keeps the rest.
    const glove: N = smoothstep(0.46, 0.5, vPart.y).mul(own.gloves), grain: N = fract(vUv.x.mul(900).sin().mul(43.7).add(vUv.y.mul(1100).sin().mul(17.3))), cuff: N = smoothstep(0.46, 0.5, vPart.y).mul(smoothstep(0.66, 0.6, vPart.y))
    m.colorNode = mix(worn, paint(LOOK.gloves).mul(grain.mul(0.5).add(0.75)).add(cuff.mul(0.02)), glove); m.roughnessNode = mix(mix(mix(float(0.88), float(0.58), head), float(0.66), on), float(0.85), glove)
    m.metalnessNode = (m.metalnessNode as N).mul(on.oneMinus())
    m.maskNode = skin.a.greaterThan(0.45).and(own.eyes.lessThan(0.5).or(vPart.x.greaterThan(0.5))); m.maskShadowNode = skin.a.greaterThan(0.45)
    // Folds and seams, from the slope of the picture along the surface.
    const lean: N = (texture(own.slope, vUv) as N).xy.mul(2).sub(1), px: N = dFdx(positionWorld), py: N = dFdy(positionWorld), ux: N = dFdx(vUv), uy: N = dFdy(vUv), n: N = vNormal.normalize(), r1: N = cross(py, n), r2: N = cross(n, px)
    const t: N = r1.mul(ux.x).add(r2.mul(uy.x)), b: N = r1.mul(ux.y).add(r2.mul(uy.y)), big: N = t.dot(t).max(b.dot(b)).max(1e-20).inverseSqrt()
    m.normalNode = ((cameraViewMatrix as N).mul(vec4(n.add(t.mul(big).mul(lean.x)).sub(b.mul(big).mul(lean.y)).normalize(), 0)) as N).xyz.normalize(); return m
  }
  m.normalNode = ((cameraViewMatrix as N).mul(vec4(vNormal.normalize(), 0)) as N).xyz.normalize()
  return m
}

/** Metres from the eye at which a figure gets simpler, and how many there can be at each level. */
const REACH = [11, 30], ROOM = [16, 90, 300]
/** People drawn together. Fill it again each frame: begin, add, end. */
export class Crowd {
  readonly group = new THREE.Group()
  private sets: { mesh: THREE.Mesh; data: Record<'who' | 'play' | 'place' | 'turn', THREE.InstancedBufferAttribute>; n: number }[]
  private crew: Crew
  private eye = new THREE.Vector3()
  constructor(crew: Crew, room = ROOM, material = crewMaterial(crew, crew.poses)) {
    this.crew = crew
    this.sets = room.map((max, i) => {
      const g = new THREE.InstancedBufferGeometry(), one = () => new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage), data = { who: one(), play: one(), place: one(), turn: one() }
      // The card makes the corners up from their number. three.js only wants to know how many there are.
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(crew.most[i] * 3), 3)); for (const [k, a] of Object.entries(data)) g.setAttribute(k, a)
      const mesh = new THREE.Mesh(g, material); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.visible = false; this.group.add(mesh)
      return { mesh, data, n: 0 }
    })
  }
  dispose() { for (const s of this.sets) { s.mesh.geometry.dispose(); (s.mesh.material as THREE.Material).dispose() } }
  begin(eye = eyeAt) { this.eye.copy(eye); for (const s of this.sets) s.n = 0 }
  /** Rows `a` and `b` of the poses, and how far from one to the other. `shade` is from 0 to 1 and changes the clothes a little. */
  add(figure: number, x: number, y: number, z: number, turn: THREE.Quaternion, scale: number, a: number, b: number, t: number, fade = 1, shade = 0.5) {
    const d = Math.hypot(x - this.eye.x, y + 1 - this.eye.y, z - this.eye.z); let i = d < REACH[0] ? 0 : d < REACH[1] ? 1 : 2
    while (i < this.sets.length - 1 && this.sets[i].n >= this.sets[i].data.who.count) i++
    const s = this.sets[Math.min(i, this.sets.length - 1)]; if (s.n >= s.data.who.count) return
    const k = s.n++, l = this.crew.figures[figure].levels[Math.min(i, this.sets.length - 1)]
    s.data.who.setXYZW(k, l.from, l.corners, figure, shade); s.data.play.setXYZW(k, a, b, t, fade); s.data.place.setXYZW(k, x, y, z, scale); s.data.turn.setXYZW(k, turn.x, turn.y, turn.z, turn.w)
  }
  end() { for (const s of this.sets) { (s.mesh.geometry as THREE.InstancedBufferGeometry).instanceCount = s.n; s.mesh.visible = s.n > 0; if (s.n) for (const a of Object.values(s.data)) { a.clearUpdateRanges(); a.addUpdateRange(0, s.n * 4); a.needsUpdate = true } } }
}
/** The two rows and the way between them, `at` seconds into a move. */
export function during(m: Move, at: number, out: { a: number; b: number; t: number }) {
  const last = m.frames - 1; let f = (at / m.seconds) * (m.round ? m.frames : last)
  if (m.round) f = ((f % m.frames) + m.frames) % m.frames; else { f %= 2 * last; if (f > last) f = 2 * last - f }
  const i = Math.min(Math.floor(f), last); out.a = m.at + i; out.b = m.at + (m.round ? (i + 1) % m.frames : Math.min(i + 1, last)); out.t = f - i; return out
}

/** Nobody, in the same form: with it the card's programs for people are made while the city loads, so that nothing stalls when they come. */
export const nobody = () => { const t = new THREE.DataArrayTexture(new Uint8Array(4), 1, 1, 1); likeSkin(t); t.needsUpdate = true; const c = new Crew({ size: 1, riders: [], bones: [['Hips', null]], people: [], moves: {} }, t); c.most.fill(3); return c }
const likeSkin = (t: THREE.DataArrayTexture) => { t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4 }
export function understudies(): THREE.Group {
  const c = nobody(), g = new THREE.Group(), own = (d: number[]) => { const t = new THREE.DataTexture(new Uint8Array(d), 1, 1); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t }, colour = own([0, 0, 0, 0]); colour.colorSpace = THREE.SRGBColorSpace
  g.add(new Crowd(c, [1]).group, new Crowd(c, [1], crewMaterial(c, liveRows(c, 1), { colour, slope: own([128, 128, 255, 255]), eyes: uniform(0), gloves: uniform(0), jacket: { hem: 0, chest: 0, elbow: 0, wrist: 0, crown: new THREE.Vector3() } })).group); return g
}

let opened: Promise<Crew> | null = null
/** Fetches the people, once, when the start has what it needs. Here as soon as they can move; their clothes follow, four at a time (`dressed`). Rejects if there are none: then the plain figures stay. */
export const openCrew = (ride: (crew: Crew, f: Figure, turn: number, out: Body) => void, dressed: () => void): Promise<Crew> => (opened ??= (async () => {
  await castMayCome
  const get = async (n: string) => { const r = await fetch(stockUrl(`people/${n}`)); if (!r.ok || /html/.test(r.headers.get('content-type') ?? '')) throw new Error(`no ${n}`); return r }
  const [file, bin] = await Promise.all([get('people.json').then((r) => r.json() as Promise<File>), get('people.bin').then((r) => r.arrayBuffer())]), size = file.size, n = file.people.length, data = new Uint8Array(size * size * 4 * n)
  const skins = new THREE.DataArrayTexture(data, size, size, n); likeSkin(skins)
  const crew = new Crew(file, skins); await crew.lay(file, bin); await crew.bake(file, bin, ride)
  for (const t of [crew.corners, crew.ids, crew.poses]) { card.upload?.(t); await breath() }
  void (async () => {
    await crew.first
    for (let i = 0; i * 4 < n; i++) data.set((await sheets.joined(`people/skins-${i}.avif`, `people/holes-${i}.avif`)).subarray(0, data.length - i * 4 * size * size * 4), i * 4 * size * size * 4)
    await send(skins); crew.dressed = true; dressed()
  })().catch((e) => console.warn('No clothes for the people; plain figures stay', e))
  return crew
})())
/** The sharper picture of one who can be the rider. */
export async function openOwn(crew: Crew, figure: number): Promise<{ colour: THREE.Texture; slope: THREE.Texture }> {
  try {
    const { colour: c, slope: s, size } = await sheets.own(`people/rider-${figure}.avif`, `people/rider-${figure}-slope.avif`, `people/holes-${figure >> 2}.avif`, figure & 3)
    const make = (d: Uint8Array<ArrayBuffer>) => { const t = new THREE.DataTexture(d, size, size); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t }, colour = make(c), slope = make(s); colour.colorSpace = THREE.SRGBColorSpace
    for (const t of [colour, slope]) { if (card.upload) { card.upload(t); spend(t) } await breath() }
    return { colour, slope }
  } finally { crew.seated() }
}
