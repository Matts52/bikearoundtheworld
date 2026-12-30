// The one material of the ground. Small pictures say what each spot is (pen.ts, ground-worker.ts); the photographs of stock.ts show it.
// What a surface looks like between the records, its cracks, stains, patches and leaves, is INVENTED. Where the lanes, lines and kerbs run is not.
import * as THREE from 'three/webgpu'
import { attribute, cameraPosition, cameraViewMatrix, dFdx, dFdy, exp2, float, floor, Fn, fract, If, int, ivec2, max, min, mix, normalView, normalWorld, positionWorld, smoothstep, texture, uniform, uniformArray, uv, varying, vec2, vec3, vec4 } from 'three/tsl'
import { air, noise, time } from './air.ts'
import type { Ask, Drawn, Level } from './ground-worker.ts'
import { NAMES, type Sheet, type Surface, type SurfaceName, SURFACES } from './pen.ts'
import { holds } from './snow.ts'
import { groundLayer, leaning, reading, spend, stacks } from './stock.ts'

type N = any // a node of three's shading language; its types say less than they cost
/** What a city's surfaces look like where they differ from the common ones. JUDGED BY EYE from general knowledge of each city, not from records. */
const LOCAL: Record<string, Partial<Record<SurfaceName, Partial<Surface>>>> = {
  // Paths in the city's parks are mostly six-sided asphalt blocks. Between the buildings lies paving, not lawn.
  'new-york': { slab: { photo: 'hexPavers', tint: '#85807a', other: '#77736b' }, yard: { photo: 'concrete', tint: '#88847a', other: '#6d675c' }, sidewalk: { tint: '#928e86', other: '#817d76' } },
  saskatoon: { yard: { tint: '#48562c', other: '#646136' }, sidewalk: { tint: '#928e86', other: '#817d76' }, asphaltOld: { tint: '#73726f', other: '#7c7b78' }, alley: { photo: 'gravel', tint: '#6f685e', other: '#5f584f' } },
  'sf-wiggle': { sidewalk: { tint: '#928e86', other: '#817d76' } },
  // Smooth grey slabs in dated photos of its squares and avenues. What nobody mapped between the buildings is worn paving, not lawn: ASSUMED.
  baku: { sidewalk: { tint: '#98938a', other: '#88837a', joint: 0.6 }, slab: { photo: 'walk', tint: '#959086', other: '#857f75', joint: 0.6 }, slabs: { photo: 'walk', tint: '#959086', other: '#827d73', joint: 0.6 }, bare: { photo: 'walk', tint: '#968f82', other: '#827b6e', joint: 1.2 }, yard: { photo: 'walk', tint: '#968f82', other: '#827b6e', joint: 1.2 } },
}
const COUNT = NAMES.length, blend = (hex: string) => new THREE.Color(hex)
const tints = NAMES.map(() => new THREE.Vector4()), others = NAMES.map(() => new THREE.Vector4()), feels = NAMES.map(() => new THREE.Vector4())
const tintOf: N = uniformArray(tints, 'vec4'), otherOf: N = uniformArray(others, 'vec4'), feelOf: N = uniformArray(feels, 'vec4')
/** How large the patches of grime on the asphalt are is the same everywhere; how many leaves lie about is the painter's. */
export function dressGround(city: string) {
  NAMES.forEach((n, i) => {
    const s: Surface = { ...SURFACES[n], ...LOCAL[city]?.[n] }, a = blend(s.tint), b = blend(s.other)
    tints[i].set(a.r, a.g, a.b, groundLayer(s.photo)); others[i].set(b.r, b.g, b.b, s.depth); feels[i].set(s.rough, s.bump, n === 'water' ? 1 : -(s.joint ?? 0), /^asphalt/.test(s.photo) && /^asphalt|^alley|^path$/.test(n) ? 1 : s.photo === 'soil' ? -2 : /^(grass|leaves)$/.test(s.photo) ? -1 : 0)
  })
}
dressGround('')

/** A photograph of the ground at a place in metres. It never repeats where the eye can find it: two copies laid askew take turns by a soft noise. Asphalt keeps its own photograph everywhere, for a second one with another tone reads as spilled paint: where the noise says so only the dark lines of a cracked one are laid over it, fading in. */
export function photo(layer: N, metres: N, dx: N, dy: N, tar: N = float(0)): { colour: N; slope: N } {
  const { colour, slope, metres: sizes, mean } = stacks.ground, turn: N = texture(noise, metres.mul(0.0137)).r.mul(11), a: N = floor(turn), f: N = fract(turn), weight: N = smoothstep(0.25, 0.75, f)
  const one = (n: N) => {
    const k: N = int(layer).toVar(), size: N = sizes.element(k), at: N = metres.div(size).add(vec2(n.mul(0.713), n.mul(0.297))), gx: N = dx.div(size), gy: N = dy.div(size)
    return { c: reading(colour, at).depth(k).grad(gx, gy).rgb.div(mean.element(k)), s: reading(slope, at).depth(k).grad(gx, gy) }
  }
  const p = one(a), q = one(a.add(1))
  const c: N = mix(p.c, q.c, weight).toVar()
  If(tar.greaterThan(0.5), () => {
    const k = int(groundLayer('asphaltCracked')), size: N = sizes.element(k), lines: N = reading(colour, metres.div(size)).depth(k).grad(dx.div(size), dy.div(size)).rgb.div(mean.element(k)).dot(vec3(0.3, 0.6, 0.1))
    c.mulAssign(mix(float(1), smoothstep(0.3, 0.8, lines).mul(0.6).add(0.4), smoothstep(0.44, 0.62, texture(noise, metres.mul(0.031)).g)))
    // The stones in it, near the rider: the same photograph once more, smaller. Further off it blurs to its mean by itself.
    const stones: N = int(groundLayer('asphaltOld')), near: N = float(1.1), grain: N = reading(colour, metres.div(near)).depth(stones).grad(dx.div(near), dy.div(near)).rgb.div(mean.element(stones)).dot(vec3(0.3, 0.6, 0.1))
    c.mulAssign(grain.sub(1).mul(0.42).add(1).clamp(0.45, 1.7))
  })
  return { colour: c, slope: mix(p.s, q.s, weight) }
}
/** Open water: small waves on larger ones, by the way they lean. `at` in metres, `run` how far the water has carried them by now. Far off they blur into a rougher sheet, as real ones do. */
export const waves = Fn(([at, off, run]: N[]) => {
  const t: N = time.mul(air.sway.min(1)), slope: N = vec2(0).toVar()
  for (const [scale, sx, sy, much] of [[0.0091, 0.009, 0.004, 0.16], [0.031, -0.012, 0.019, 0.24], [0.11, 0.05, 0.034, 0.3], [0.37, -0.09, 0.11, 0.28]]) {
    const p: N = at.sub(run).mul(scale).add(vec2(sx, sy).mul(t)), fade: N = float(1).sub(smoothstep(12 / scale, 60 / scale, off))
    slope.addAssign(vec2(texture(noise, p).r.sub(0.5), texture(noise, p.yx.mul(0.93).add(0.37)).r.sub(0.5)).mul(much).mul(fade))
  }
  return slope
})
/** Colour of deep water, a little greener where the light goes through a wave. */
export const DEEP: Record<string, [string, string]> = { 'new-york': ['#0f1c1e', '#24332f'], baku: ['#0d2226', '#1d3c3e'], saskatoon: ['#18221f', '#33402f'] }
const deep = uniform(new THREE.Color('#0e1c20')), shoal = uniform(new THREE.Color('#1c3334'))
/** How high waves stand on the water that is painted with the ground, 1 on the open sea: ponds, lakes and the arms of a harbour are calmer. JUDGED BY EYE. */
const calm = uniform(1), CALM: Record<string, number> = { baku: 1, 'new-york': 0.7 }
/** The height of a river beside the ground, metres, for the wet edge of its banks, or `DRY` where there is none to draw. */
export const DRY = -1e5, waterline = uniform(DRY)
export function dressWater(city: string) { const [a, b] = DEEP[city] ?? ['#0c1d23', '#1b3639']; deep.value.set(a); shoal.value.set(b); calm.value = CALM[city] ?? 0.35 }
/** How rough a sheet of water looks from so many metres off. */
export const waterRough = (off: N): N => smoothstep(40, 900, off).mul(0.22).add(0.06)
export const waterColour = (slope: N): N => mix(deep, shoal, smoothstep(-0.12, 0.25, slope.x.add(slope.y)))

const flat = (a: number, b: number) => { const t = new THREE.DataTexture(new Uint8Array([a, b]), 1, 1, THREE.RGFormat); t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t }
/** What a square shows that nobody has drawn yet, and the dirt of a square too far off to show any. */
export const CLEAN = flat(0, 0)
const BLANK = flat(0, NAMES.indexOf('paved')); BLANK.minFilter = CLEAN.minFilter = THREE.LinearMipmapLinearFilter; BLANK.generateMipmaps = CLEAN.generateMipmaps = false
/** A texture that each mesh brings along, so that all of them share one material. */
const brought = (key: 'what' | 'grime', none: THREE.Texture): N => { const t = texture(none) as N; t.mergeable = false; t.onObjectUpdate(function (this: N, { object }: { object: THREE.Object3D }) { this.value = object.userData[key] ?? none }); return t }

const made = new Map<THREE.Side, THREE.MeshStandardNodeMaterial>()
/** A mesh with this has its pictures in `userData.what` and `userData.grime`, and uv from 0 to 1 with v to the north. */
export function groundMaterial(side: THREE.Side = THREE.FrontSide) {
  let m = made.get(side); if (m) return m
  m = new THREE.MeshStandardNodeMaterial({ side }); made.set(side, m)
  const what = brought('what', BLANK), grime = brought('grime', CLEAN), at: N = vec2(uv().x, float(1).sub(uv().y)), metres: N = positionWorld.xz
  const lies: N = float(0).toVar('groundSnow')
  const look: N = Fn(() => {
    const dims: N = vec2(what.size(int(0))).toVar(), px: N = at.mul(dims).toVar(), ax: N = dFdx(px).toVar(), ay: N = dFdy(px).toVar(), mx: N = dFdx(metres).toVar(), my: N = dFdy(metres).toVar(), big: N = max(ax.length(), ay.length()).toVar(), small: N = min(ax.length(), ay.length())
    const broad: N = texture(noise, metres.mul(0.021)).toVar(), fine: N = texture(noise, metres.mul(0.61)).toVar(), wide: N = texture(noise, metres.mul(0.0047)).r.toVar()
    // What lies here: of the four dots round this place the surface that covers most of it, so edges run smooth between dots, and a little ragged.
    const lod: N = floor(big.mul(small.max(0.01)).sqrt().max(1).log2().min(8)), step: N = exp2(lod.negate()), last: N = max(floor(dims.mul(step)), 1).sub(1), p: N = px.add(fine.gr.sub(0.5).mul(vec2(2.4, 1.6)).mul(smoothstep(1.5, 0.3, big))).mul(step).sub(0.5), base: N = floor(p), f: N = p.sub(base)
    const read = (x: number, y: number): N => { const c: N = min(max(base.add(vec2(x, y)), 0), last), v: N = what.load(ivec2(c)).level(int(lod)).g.mul(255).add(0.5).floor(); return v.toVar() }
    const v00 = read(0, 0), v10 = read(1, 0), v01 = read(0, 1), v11 = read(1, 1), of = (v: N): N => v.mod(64), g: N[] = [of(v00).toVar(), of(v10).toVar(), of(v01).toVar(), of(v11).toVar()], w: N[] = [f.x.oneMinus().mul(f.y.oneMinus()), f.x.mul(f.y.oneMinus()), f.x.oneMinus().mul(f.y), f.x.mul(f.y)]
    const best: N = float(-1).toVar(), id: N = float(0).toVar()
    for (let i = 0; i < 4; i++) { const sum: N = w.reduce((t, x, j) => (j === i ? t.add(x) : t.add(g[j].equal(g[i]).select(x, float(0)))), float(0)).toVar(); If(sum.greaterThan(best), () => { best.assign(sum); id.assign(g[i]) }) }
    const row: N = int(min(id, COUNT - 1)).toVar(), tint: N = tintOf.element(row).toVar(), other: N = otherOf.element(row).toVar(), feel: N = feelOf.element(row).toVar()
    const drawn = photo(tint.w, metres, mx, my, feel.w.max(0)), plain: N = vec3(drawn.colour.dot(vec3(0.3, 0.6, 0.1))), light: N = mix(vec3(1), mix(drawn.colour, plain, feel.w.lessThan(-1.5).select(float(0.9), feel.w.max(0).mul(0.7))), other.w).max(0.05) // the tint gives asphalt its colour, the photograph only its light and dark; and earth, whose photograph is half moss: measured against its green mean the bare patches would come out lilac
    const colour: N = mix(tint.rgb, other.rgb, smoothstep(0.2, 0.8, broad.r.mul(0.6).add(wide.mul(0.4)))).mul(light).toVar(), rough: N = drawn.slope.b.add(feel.x).toVar(), lean: N = drawn.slope.rg.mul(2).sub(1).mul(feel.y).toVar(), high: N = drawn.slope.a
    // Slabs: a dark line between them, and no two quite as light.
    If(feel.z.lessThan(-0.01), () => { const size: N = feel.z.negate(), cell: N = metres.div(size), from: N = fract(cell.add(0.5)).sub(0.5).abs().mul(size), blur: N = vec2(mx.x.abs().max(my.x.abs()), mx.y.abs().max(my.y.abs())).max(0.001), ink: N = smoothstep(0, blur.add(0.006), from).oneMinus().mul(blur.oneMinus().clamp(0, 1)), shade: N = smoothstep(0.25, 0.05, blur.x.max(blur.y)), id: N = floor(cell); colour.mulAssign(ink.x.max(ink.y).mul(0.42).mul(shade).oneMinus().mul(fract(id.x.mul(12.99).add(id.y.mul(78.23)).sin().mul(437.5)).sub(0.5).mul(0.14).mul(shade).add(1)))
      // Nobody lays slabs on a slope this steep: dry earth shows there, in the same light and dark.
      const steep: N = smoothstep(0.985, 0.955, (normalWorld as N).y.add(fine.r.sub(0.5).mul(0.012))), earth: N = texture(noise, metres.mul(0.23)).g.sub(0.5).mul(1.1).add(0.95).clamp(0.5, 1.4); colour.assign(mix(colour, mix(blend('#6f6148') as N, blend('#5f5c38') as N, smoothstep(0.35, 0.7, broad.r)).mul(earth), steep)); rough.assign(mix(rough, float(1), steep)) })
    // Broad stains and bleaching: no street is one colour.
    colour.mulAssign(float(0.9).add(broad.g.mul(0.1)).add(wide.mul(0.1)))
    // Asphalt most of all: loads of it were never quite alike, and years of sun bleach some of it.
    const road: N = feel.w.max(0); colour.mulAssign(mix(float(1), broad.r.sub(0.5).mul(0.34).add(wide.sub(0.5).mul(0.3)).add(1), road))
    // Grass and earth are uneven to the eye from any distance, when single blades no longer show.
    const tuft: N = texture(noise, metres.mul(0.23)).g.sub(0.5).mul(1.5).add(fine.r.sub(0.5).mul(0.7)); colour.mulAssign(feel.w.lessThan(-0.5).select(tuft.add(0.95).clamp(0.4, 1.5), float(1))); rough.assign(feel.w.lessThan(-0.5).select(float(1), rough))
    // Dirt that the painter put down: oil in the lanes, gutters, the foot of walls.
    const soft: N = grime.sample(at).rg.toVar(), dark: N = soft.x.mul(broad.g.mul(0.7).add(fine.r.mul(0.5)).add(0.35)).min(1); colour.mulAssign(dark.mul(0.62).oneMinus()); rough.subAssign(dark.mul(0.18))
    // Road paint, tar in cracks, rails.
    const cover: N = what.sample(at).r.toVar(), kindAt = (a: N, b: N): N => f.x.lessThan(0.5).select(a, b), kind: N = floor(f.y.lessThan(0.5).select(kindAt(v00, v10), kindAt(v01, v11)).div(64)).toVar()
    const loose: N = smoothstep(0.12, 0.6, big), edge: N = mix(smoothstep(0.34, 0.56, cover.add(fine.g.sub(0.5).mul(0.07))), cover, loose).toVar(), tar: N = kind.equal(2).select(float(1), float(0)), rail: N = kind.equal(3).select(float(1), float(0)), paint: N = tar.add(rail).oneMinus()
    // Paint goes first where the stones stand up and where wheels run. It never goes so far that a line is lost.
    const rubbed: N = smoothstep(0.14, 0.46, soft.x), chips: N = smoothstep(rubbed.mul(-0.12).add(0.5), 0.72, broad.g.mul(0.45).add(fine.r.mul(0.35)).add(high.mul(0.3))).mul(0.62).add(smoothstep(0.55, 0.8, high).mul(0.18)).add(rubbed.mul(fine.g.mul(0.5).add(0.05))).min(0.8), on: N = edge.mul(mix(float(1), chips.oneMinus(), paint)).toVar()
    const ink: N = kind.equal(0).select(vec3(0.62, 0.61, 0.57), kind.equal(1).select(vec3(0.62, 0.36, 0.035), kind.equal(2).select(vec3(0.014, 0.014, 0.015), vec3(0.17, 0.165, 0.16))))
    colour.assign(mix(colour, ink.mul(mix(float(1), light.g, 0.35)).mul(dark.mul(0.35).oneMinus()), on)); rough.assign(mix(rough, tar.mul(-0.2).add(rail.mul(-0.34)).add(0.62), on)); lean.mulAssign(on.mul(0.45).oneMinus())
    // Leaves lie where the wind left them.
    const clump: N = texture(noise, metres.mul(0.17)).r, crumb: N = texture(noise, metres.mul(2.6)).g, heap: N = smoothstep(0.53, 0.6, soft.y.mul(0.5).mul(clump.mul(1.5)).add(crumb.mul(0.62)).add(fine.r.sub(0.5).mul(0.25))).mul(smoothstep(0.02, 0.1, soft.y)).toVar()
    If(soft.y.greaterThan(0.02), () => { const k = groundLayer('leaves'), size = stacks.ground.metres.element(int(k)), u: N = metres.div(size), fallen: N = reading(stacks.ground.colour, u).depth(int(k)).grad(mx.div(size), my.div(size)).rgb; colour.assign(mix(colour, mix(vec3(fallen.dot(vec3(0.3, 0.6, 0.1))), fallen, 0.6).mul(vec3(1.05, 0.86, 0.6)), heap)); rough.assign(mix(rough, float(0.85), heap)) })
    const off: N = positionWorld.sub(cameraPosition).length(), wet: N = feel.z.max(0)
    If(wet.greaterThan(0.5), () => { const s: N = waves(metres, off, vec2(0)).mul(calm).toVar(); lean.assign(s); colour.assign(waterColour(s)); rough.assign(waterRough(off)) })
    // The bank of a river: earth dark with water up to a hand and a half over it, and an edge that comes and goes with its slowest waves. INVENTED, all of it paint: no ground moves.
    const over: N = positionWorld.y.sub(waterline).toVar()
    If(over.abs().lessThan(0.34), () => {
      const lap: N = texture(noise, metres.mul(0.057).add(vec2(0.021, -0.013).mul(time.mul(air.drift)))).r.sub(0.5).mul(0.16).add(0.05), soaked: N = smoothstep(0.3, 0.12, over.add(fine.r.sub(0.5).mul(0.12))), film: N = smoothstep(0.02, -0.02, over.sub(lap))
      colour.mulAssign(soaked.mul(0.52).oneMinus()); rough.assign(mix(rough, float(0.42), soaked)); lean.mulAssign(soaked.mul(0.5).oneMinus())
      colour.assign(mix(colour, waterColour(vec2(0.1)), film.mul(0.85))); rough.assign(mix(rough, float(0.08), film)); lean.mulAssign(film.oneMinus())
    })
    // Road paint throws light back at dusk, as the real thing does, so lanes stay plain to see.
    // Snow: whole on grass and paving; on the road only in patches, for wheels carry it off, and never over a line.
    lies.assign(feel.w.greaterThan(0.5).select(smoothstep(0.42, 0.66, broad.r.mul(0.6).add(fine.r.mul(0.4))).mul(0.5).add(0.08), float(1)).mul(on.mul(0.92).oneMinus()).mul(smoothstep(0.1, 0.4, over.abs())).mul(wet.oneMinus()))
    glow.assign(ink.mul(on).mul(paint).mul(air.night).mul(0.16)); bent.assign(vec3(lean, wet))
    return vec4(colour, rough.clamp(0.04, 1))
  })
  const glow: N = vec3(0).toVar('groundGlow'), bent: N = vec3(0).toVar('groundLean'), out: N = look().toVar('groundLook')
  m.colorNode = vec4(out.rgb, 1); m.roughnessNode = out.a; m.metalnessNode = float(0)
  m.normalNode = mix(leaning(bent.xy, metres, float(1)), leanUp(bent.xy), bent.z); m.emissiveNode = glow
  return holds(m, lies)
}
let plain: THREE.MeshStandardNodeMaterial | null = null
/** Ground in one colour for each corner, as it is far off and until its pictures come. Where the corners say `wet` it is the same water as beside the rider. */
export function plainMaterial() {
  if (plain) return plain
  plain = new THREE.MeshStandardNodeMaterial()
  const wet: N = varying(attribute('wet', 'float') as N), off: N = positionWorld.sub(cameraPosition).length(), bent: N = vec2(0).toVar('plainLean')
  plain.colorNode = Fn(() => { const c: N = (attribute('color', 'vec3') as N).toVar(); If(wet.greaterThan(0.02), () => { const s: N = (waves(positionWorld.xz, off, vec2(0)) as N).mul(calm).toVar(); bent.assign(s); c.assign(mix(c, waterColour(s), wet)) }); return vec4(c, 1) })()
  plain.roughnessNode = mix(float(1), waterRough(off), wet); plain.normalNode = mix(normalView, leanUp(bent), wet)
  holds(plain, wet.oneMinus().mul(0.85))
  return plain
}
/** The normal in view space of water, by how its waves lean. Seen at a slant one sees the sides of waves that face one, and they mirror sky from well up: without that, water mirrors the house fronts that the light has round the horizon for the sake of streets (sky.ts), and a river looks like mud. */
export const leanUp = (slope: N): N => { const to: N = cameraPosition.sub(positionWorld).normalize(); return (normalWorld.add(vec3(slope.x.negate(), 0, slope.y.negate())).add(vec3(to.x, 0, to.z).mul(float(0.24).sub(to.y.abs().mul(0.5)).max(0))).normalize() as N).transformDirection(cameraViewMatrix) }

/** Pictures of one square of ground, to hang on its mesh. */
export interface Pictures { what: THREE.DataTexture; grime: THREE.DataTexture | null; bytes: number }
export function pictures(d: Pick<Drawn, 'what' | 'grime' | 'room'>, slant: number): Pictures {
  let left = d.grime ? 2 : 1
  const one = (levels: Level[]) => {
    const t = new THREE.DataTexture(levels[0].data, levels[0].width, levels[0].height, THREE.RGFormat); t.mipmaps = levels as never; t.generateMipmaps = false; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = slant; t.unpackAlignment = 1; t.needsUpdate = true
    // Once on the graphics card the bytes here are of no more use: the next picture of this size is drawn into them.
    t.onUpdate = () => { spend(t); t.onUpdate = null; if (--left === 0 && d.room && d.what[0].width === d.what[0].height) crew().spare(d.what[0].width, d.grime !== null, d.room) }
    return t
  }
  return { what: one(d.what), grime: d.grime && one(d.grime), bytes: [...d.what, ...(d.grime ?? [])].reduce((n, l) => n + l.data.length, 0) }
}
/** Hands sheets to a few workers and gives back what they drew. Without workers, as in the tests, every square is bare at once. */
class Drawers {
  private crew: { worker: Worker; busy: number }[] = []
  private waiting = new Map<number, (d: Drawn) => void>()
  private next = 0
  /** Room that pictures on the card have left behind, for others of the same size. Squares only: the deck of a bridge has a size of its own, and is painted once. */
  private rooms = new Map<string, ArrayBuffer[]>()
  spare(w: number, dirty: boolean, room: ArrayBuffer) { const k = `${w} ${dirty}`, l = this.rooms.get(k); if (!l) this.rooms.set(k, [room]); else if (l.length < 6) l.push(room) }
  /** The longest a worker took for one square, milliseconds. */
  worst = 0
  constructor() { if (typeof Worker !== 'undefined' && typeof document !== 'undefined') for (let i = 0; i < Math.min(3, Math.max(1, (navigator.hardwareConcurrency || 4) - 2)); i++) { const c = { worker: new Worker(new URL('./ground-worker.ts', import.meta.url), { type: 'module' }), busy: 0 }; c.worker.onmessage = (e: MessageEvent<Drawn>) => { c.busy--; this.worst = Math.max(this.worst, e.data.ms); const f = this.waiting.get(e.data.id); this.waiting.delete(e.data.id); f?.(e.data) }; this.crew.push(c) } }
  get busy() { return this.waiting.size }
  /** How many squares it makes sense to have under way. */
  get room() { return this.crew.length ? this.crew.length * 2 : Infinity }
  draw(sheet: Sheet, w: number, h: number, dirty: boolean, done: (d: Drawn) => void) {
    const id = this.next++, c = this.crew.reduce((a, b) => (b.busy < a.busy ? b : a), this.crew[0])
    if (!c) { done({ id, what: [{ data: new Uint8Array([0, NAMES.indexOf('paved')]), width: 1, height: 1 }], grime: null, ms: 0, room: null }); return }
    const room = this.rooms.get(`${w} ${dirty}`)?.pop()
    c.busy++; this.waiting.set(id, done); c.worker.postMessage({ id, sheet, w, h, dirty, room } satisfies Ask, room ? [sheet.ops.buffer, room] : [sheet.ops.buffer])
  }
}
let all: Drawers | null = null
/** The workers, which everything on the ground shares. */
export const crew = () => (all ??= new Drawers())
