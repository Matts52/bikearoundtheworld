// The pictures and materials of everything that grows: photographed leaves on sprays, photographed bark, and flat pictures of whole trees for far away.
// A picture of a spray holds no colour of its own: red is light and dark, green a number for each leaf (0 for the twig), blue what is yellower than the rest. The season gives the colours.
// Until the photographs have come, simple ovals and plain grey stand in for them.
import * as THREE from 'three/webgpu'
import { attribute, cameraPosition, cameraViewMatrix, cross, dFdx, dFdy, dot, float, Fn, fract, fwidth, mix, positionLocal, positionWorld, screenCoordinate, smoothstep, texture, uniform, uv, varying, vec2, vec3 } from 'three/tsl'
import { rng } from '../geo/random.ts'
import { air, clearOfRider, time } from './air.ts'
import { BARKS, FORM_NAMES, type FormName, SPRAYS } from './grow.ts'
import { FAR } from './portrait.ts'
import { reading, send, sheets, swap } from './stock.ts'

export { FAR }

type N = any // a node of three's shading language; its types say less than they cost
const array = (n: number, h: number, layers: number, colour = false) => {
  const t = new THREE.DataArrayTexture(new Uint8Array(n * h * 4 * layers), n, h, layers); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true
  if (colour) t.colorSpace = THREE.SRGBColorSpace
  return t
}
const PLAIN = 64, WOOD = '#574b40'
/** Oval leaves on nothing, before the photographs come. */
function ovals() {
  const n = SPRAYS.length * 2, t = array(PLAIN, PLAIN, n), data = t.image.data as Uint8Array, chance = rng(9)
  for (let k = 0; k < n; k++) for (let q = 0; q < 34; q++) { const x = 6 + chance() * 52, y = 6 + chance() * 52, a = chance() * 3.14, id = 30 + chance() * 220, light = 105 + chance() * 45; for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) { const u = i * Math.cos(a) + j * Math.sin(a), v = -i * Math.sin(a) + j * Math.cos(a); if ((u / 5.5) ** 2 + (v / 2.8) ** 2 < 1) data.set([light, id, 128, 255], ((k * PLAIN + Math.round(y + j)) * PLAIN + Math.round(x + i)) * 4) } }
  return t
}
export const farLayer = (form: FormName, look: number) => FORM_NAMES.indexOf(form) * 2 + look
export const pictures = { sprays: ovals(), bark: (() => { const t = array(4, 4, BARKS.length, true); (t.image.data as Uint8Array).fill(120); return t })(), slope: (() => { const t = array(4, 4, BARKS.length); const d = t.image.data as Uint8Array; for (let i = 0; i < d.length; i += 4) d.set([128, 128, 255, 255], i); return t })(), far: array(FAR.wide, FAR.high, FORM_NAMES.length * 2) }
pictures.bark.wrapS = pictures.bark.wrapT = pictures.slope.wrapS = pictures.slope.wrapT = THREE.RepeatWrapping

/** Fetches the photographs and hangs them where the ovals were. Rejects when there are none, and the ovals stay. A worker opens them and sorts them into stacks. */
export async function openLeaves() {
  const { sprays, bark, slope } = await sheets.trees({ sprays: SPRAYS.length * 2, barks: BARKS.length }), hang = async (k: 'sprays' | 'bark' | 'slope', data: Uint8Array<ArrayBuffer>, layers: number) => {
    const old = pictures[k], t = new THREE.DataArrayTexture(data, 512, 512, layers); t.wrapS = old.wrapS; t.wrapT = old.wrapT; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.colorSpace = old.colorSpace
    await send(t); swap(old, t); pictures[k] = t
  }
  await hang('sprays', sprays, SPRAYS.length * 2); await hang('bark', bark, BARKS.length); await hang('slope', slope, BARKS.length)
}
/** Puts the flat picture of one tree in its place. */
export function hangPortrait(form: FormName, look: number, dots: Uint8Array) { const t = pictures.far, k = farLayer(form, look); (t.image.data as Uint8Array).set(dots, k * dots.length); t.addLayerUpdate(k); t.needsUpdate = true }

/** Where one level of detail gives way to the next, metres from the rider. They melt into each other over `BAND`, dot by dot, so nothing pops. */
export interface Edges { near: N; mid: N; reach: N }
export const edges = (near: number, mid: number, reach: number): Edges => ({ near: uniform(near), mid: uniform(mid), reach: uniform(reach) })
export const BAND = 5
type Level = 'near' | 'mid' | 'far'
/** What each copy brings: [x, foot, z, turn], [half width, crown height, bare trunk, trunk radius], [how far turned, how bare or below 0 where it is evergreen, size of its sprays, far picture], [green, lean x], [turned, lean z]. */
const own = (i: number): N => attribute(`own${i}`, 'vec4')
const speck: N = Fn(() => fract(fract(dot(screenCoordinate, vec2(0.06711056, 0.00583715))).mul(52.9829189)))()
/** How much of a tree has given way to the next level at `edge`, and to this one before it. */
function fading(level: Level, e: Edges) {
  const d: N = own(0).xz.sub(air.rider.xz).length(), at = (edge: N): N => smoothstep(edge.sub(BAND), edge, d), gone: N = level === 'near' ? at(e.near) : level === 'mid' ? at(e.mid) : smoothstep(e.reach.sub(60), e.reach, d), come: N = level === 'near' ? float(1) : at(level === 'mid' ? e.near : e.mid)
  const g: N = varying(gone), c: N = varying(come)
  return { there: gone.lessThan(1).and(come.greaterThan(0)), keep: speck.greaterThanEqual(g).and(speck.lessThan(c.add(0.0001))) as N }
}
const spun = (v: N): N => { const a = own(0).w, c = a.cos(), s = a.sin(); return vec3(v.x.mul(c).add(v.z.mul(s)), v.y, v.z.mul(c).sub(v.x.mul(s))) }
/** Where a corner of a grown tree stands in the world. */
const standing = (size: N, there: N, leaf: boolean): N => Fn(() => {
  const at: N = attribute('position', 'vec3'), arm: N = attribute('arm', 'vec3'), more: N = attribute('more', 'vec4'), [o0, o1, o2, o3, o4] = [0, 1, 2, 3, 4].map(own)
  const up = at.y.lessThan(0).select(at.y.mul(o1.z), at.y.mul(o1.y)), p = spun(vec3(at.x.mul(o1.x), up, at.z.mul(o1.x)).add(arm.mul(size))).toVar(), high = p.y.add(o1.z).max(0)
  // A gust leans the whole crown a little, and each spray trembles by itself.
  const gust = time.mul(0.9).add(o0.x.mul(0.05)).add(o0.z.mul(0.04)).sin().mul(0.6).add(time.mul(2.1).add(o0.x).sin().mul(0.4)), loose = at.y.max(0).add(at.xz.length().mul(0.5)), shiver = leaf ? time.mul(more.z.mul(2).add(2.4)).add(more.z.mul(40)).add(p.x).sin().mul(more.w).mul(0.05).mul(o2.z) : float(0)
  p.x.addAssign(o3.w.mul(high).add(gust.mul(loose).mul(0.07).add(shiver).mul(air.sway))); p.z.addAssign(o4.w.mul(high).add(gust.mul(loose).mul(0.04).add(shiver.mul(0.7)).mul(air.sway))); if (leaf) p.y.addAssign(shiver.mul(air.sway).mul(0.8))
  const seen = leaf ? there.and(more.z.greaterThanEqual(o2.y.mul(0.92))) : there
  return seen.select(vec3(p.x.add(o0.x), p.y.add(o1.z).add(o0.y), p.z.add(o0.z)), vec3(o0.x, o0.y.sub(30), o0.z)) // what is not there shrinks to a point below ground
})()
const inView = (n: N): N => n.normalize().transformDirection(cameraViewMatrix)
/** Colours a dot of a leaf picture by the season. `shift`: how much later a spray turns than the rest. */
function coloured(t: N, shift: N, deep: N): N {
  const o2 = varying(own(2)) as N, green = varying(own(3).xyz) as N, turned = varying(own(4).xyz) as N, light = t.r.mul(2), id = t.g, k = smoothstep(0, 0.32, o2.x.mul(1.6).sub(id.mul(0.62)).sub(shift.mul(0.5)))
  const leaf = mix(green, turned, k).mul(vec3(1).add(t.b.sub(0.502).mul(vec3(1.5, 0.2, -1.2)))).mul(id.mul(0.24).add(0.88))
  return mix(new THREE.Color(WOOD) as N, leaf.mul(deep), smoothstep(0.03, 0.09, id)).mul(light).mul(0.72).max(0) as N
}
/** How solid a dot is, sharpened so that leaves neither melt away nor grow when they are small on the screen. */
const solidity = (a: N, dots: number): N => { const p = (uv() as N).mul(dots), big = dFdx(p).length().max(dFdy(p).length()).max(1).log2(), s = a.mul(big.mul(0.16).add(1)); return s.sub(0.42).div(fwidth(s).max(0.02)).add(0.5).clamp(0, 1) }

/** Leaves let light through: from beneath, a crown against the sun glows. */
function leafy(o: { colour: N; solid: N; keep: N; normal: N; position: N; bare: N; shadow: N }) {
  const m = new THREE.MeshSSSNodeMaterial({ side: THREE.DoubleSide, roughness: 0.68 })
  m.positionNode = o.position; m.normalNode = o.normal; m.colorNode = o.colour; m.opacityNode = o.solid; m.alphaToCoverage = true
  m.specularIntensity = 0.25
  m.thicknessColorNode = o.colour.mul(vec3(1.25, 1.15, 0.5)); m.thicknessDistortionNode = float(0.35); m.thicknessAmbientNode = float(0.08); m.thicknessAttenuationNode = float(1); m.thicknessPowerNode = float(3); m.thicknessScaleNode = float(1.5)
  m.maskNode = o.solid.greaterThan(0.03).and(o.keep).and(o.bare).and(clearOfRider(0.1)); m.maskShadowNode = o.shadow
  return m
}
const spray = (layer: N): N => (reading(pictures.sprays, vec2((uv() as N).x, float(1).sub((uv() as N).y))) as N).depth(layer.add(0.5).toInt())
/** Drops single leaves of a tree that is losing them. In snow only the twigs are left, but on a tree that keeps its leaves (EVER), whose number is below 0. */
const hangs = (id: N): N => { const bare: N = varying(own(2).y); return id.lessThan(0.06).or(id.sub(0.1).greaterThan(bare.mul(0.55)).and(air.white.lessThanEqual(0).or(bare.lessThan(0)))) }
export function leafMaterial(level: 'near' | 'mid', e: Edges) {
  const more: N = varying(attribute('more', 'vec4')), f = fading(level, e), t = spray(more.x).toVar(), solid = solidity(t.a, 512).toVar(), n: N = varying(spun(attribute('normal', 'vec3')))
  return leafy({ colour: coloured(t, more.z, more.y.mul(0.72).add(0.28)), solid, keep: f.keep, normal: inView(n), position: standing(own(2).z, f.there, true), bare: hangs(t.g), shadow: t.a.greaterThan(0.36).and(hangs(t.g)).and(f.keep) })
}
/** Whole trees far off: a flat picture that turns to face the rider. */
export function farMaterial(e: Edges) {
  const f = fading('far', e), [o0, o1, o2] = [0, 1, 2].map(own), at: N = attribute('position', 'vec3'), to: N = cameraPosition.xz.sub(o0.xz).normalize(), right: N = vec3(to.y, 0, to.x.negate()), side: N = o0.w.greaterThan(3.14).select(float(1), float(-1)), x: N = at.x.mul(side)
  const position: N = f.there.select(vec3(o0.x, o0.y, o0.z).add(right.mul(x.mul(o1.x).mul(FAR.side))).add(vec3(0, at.y.lessThan(0).select(at.y.add(1).mul(o1.z), o1.z.add(at.y.mul(o1.y))), 0)), vec3(o0.x, o0.y.sub(30), o0.z))
  const t: N = (texture(pictures.far, uv()) as N).depth((varying(o2.w) as N).add(0.5).toInt()).toVar(), solid = solidity(t.a, FAR.wide).toVar(), n: N = varying(right.mul(x).add(vec3(to.x, 0, to.y).mul(float(1).sub(x.mul(x)).max(0).sqrt())).add(vec3(0, at.y.max(0).mul(0.9).add(0.1), 0)))
  return leafy({ colour: coloured(t, float(0.5), float(0.92)), solid, keep: f.keep, normal: inView(n), position, bare: hangs(t.g), shadow: float(1).greaterThan(2) })
}
export function woodMaterial(level: 'near' | 'mid', e: Edges) {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.95 }), more: N = varying(attribute('more', 'vec4')), f = fading(level, e), layer = more.x.add(0.5).toInt(), n: N = (varying(spun(attribute('normal', 'vec3'))) as N).normalize()
  m.positionNode = standing(own(1).w, f.there, false)
  const c: N = (reading(pictures.bark, uv()) as N).depth(layer).rgb
  m.colorNode = mix(vec3(dot(c, vec3(0.3, 0.6, 0.1))).mul(vec3(1.06, 1, 0.9)), c, 0.8).mul(0.95).mul(more.y)
  if (level === 'near') {
    const lean: N = (reading(pictures.slope, uv()) as N).depth(layer).xy.mul(2).sub(1), at: N = uv(), p: N = positionWorld, dx: N = dFdx(p), dy: N = dFdy(p), mx: N = dFdx(at), my: N = dFdy(at), a: N = cross(dy, n), b: N = cross(n, dx), t = a.mul(mx.x).add(b.mul(my.x)), u = a.mul(mx.y).add(b.mul(my.y)), big = t.dot(t).max(u.dot(u)).max(1e-12).inverseSqrt()
    m.normalNode = inView(t.mul(big).mul(lean.x).add(u.mul(big).mul(lean.y)).mul(1.1).add(n))
  } else m.normalNode = inView(n)
  m.maskNode = f.keep.and(clearOfRider(0.12)); m.maskShadowNode = f.keep
  return m
}

/** Grass in tufts, and leaves that have fallen: many flat copies, each with a colour of its own. */
export function strewnMaterial(kind: 'grass' | 'litter', two: [string, string]) {
  const upright = kind === 'grass', m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.85 }), at: N = positionWorld, layer: N = float(SPRAYS.indexOf(kind) * 2).add(attribute('look', 'float')), t = spray(layer).toVar(), solid = solidity(t.a, 512).toVar(), d: N = positionWorld.xz.sub(air.rider.xz).length()
  m.colorNode = mix(new THREE.Color(two[0]) as N, new THREE.Color(two[1]) as N, smoothstep(0.35, 0.95, t.g)).mul(vec3(1).add(t.b.sub(0.502).mul(vec3(1.5, 0.2, -1.2)))).mul(t.r.mul(upright ? 2.2 : 1.6)).mul(upright ? (uv() as N).y.mul(0.35).add(0.7) : float(1))
  m.opacityNode = solid; m.alphaToCoverage = true; m.maskNode = solid.greaterThan(0.03).and(speck.greaterThan(smoothstep(30, 44, d))); m.normalNode = inView(vec3(0, 1, 0) as N)
  if (upright) m.positionNode = Fn(() => { const p: N = positionLocal.toVar(), y: N = (attribute('position', 'vec3') as N).y; p.x.addAssign(time.mul(1.6).add(at.x.mul(0.4)).add(at.z.mul(0.3)).sin().mul(0.05).mul(y).mul(y).mul(air.sway)); return p })()
  else { m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -4 }
  return m
}
