// The pictures and materials of everything that grows: photographed leaves on sprays, photographed bark, and flat pictures of whole trees for far away.
// A picture of a spray holds no colour of its own: red is light and dark, green a number for each leaf (0 for the twig), blue what is yellower than the rest. The season gives the colours.
// Until the photographs have come, simple ovals and plain grey stand in for them.
import * as THREE from 'three/webgpu'
import { attribute, cameraPosition, cameraViewMatrix, cross, dFdx, dFdy, dot, float, Fn, fract, fwidth, mix, positionLocal, positionWorld, screenCoordinate, smoothstep, texture, uniform, uv, varying, vec2, vec3 } from 'three/tsl'
import { rng } from '../geo/random.ts'
import { air, clearOfRider, time } from './air.ts'
import { BARKS, FORM_NAMES, type FormName, type Grown, SPRAYS } from './grow.ts'
import { stockUrl } from './stock.ts'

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
export const FAR = { wide: 128, high: 256, /** Share of the picture under the lowest leaves. */ trunk: 0.2, /** What it shows: so many half widths to each side, and so far over the top. */ side: 1.12, over: 1.04 }
export const farLayer = (form: FormName, look: number) => FORM_NAMES.indexOf(form) * 2 + look
export const pictures = { sprays: ovals(), bark: (() => { const t = array(4, 4, BARKS.length, true); (t.image.data as Uint8Array).fill(120); return t })(), slope: (() => { const t = array(4, 4, BARKS.length); const d = t.image.data as Uint8Array; for (let i = 0; i < d.length; i += 4) d.set([128, 128, 255, 255], i); return t })(), far: array(FAR.wide, FAR.high, FORM_NAMES.length * 2) }
pictures.bark.wrapS = pictures.bark.wrapT = pictures.slope.wrapS = pictures.slope.wrapT = THREE.RepeatWrapping

const put = (t: THREE.DataArrayTexture, data: Uint8Array, n: number, layers: number) => { t.dispose(); t.image = { data, width: n, height: n, depth: layers } as never; t.needsUpdate = true }
/** Fetches the photographs. Rejects when there are none, and the ovals stay. */
export async function openLeaves() {
  const dots = async (name: string) => { const r = await fetch(stockUrl(`trees/${name}`)); if (!r.ok || /html/.test(r.headers.get('content-type') ?? '')) throw new Error(`no ${name}`); const b = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), c = new OffscreenCanvas(b.width, b.height), g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(b, 0, 0); const { width: w, height: h } = b; b.close(); return { data: g.getImageData(0, 0, w, h).data, w } }
  const [rgb, solid, bark, slope] = await Promise.all(['sprays', 'sprays-solid', 'bark', 'bark-slope'].map((x) => dots(`${x}.avif`)))
  /** Sheets lie row by row, `cols` across; a stack wants each picture whole. */
  const stack = (s: typeof rgb, n: number, layers: number, a?: typeof rgb) => { const cols = s.w / n, out = new Uint8Array(n * n * 4 * layers); for (let k = 0; k < layers; k++) for (let y = 0; y < n; y++) { const from = ((Math.floor(k / cols) * n + y) * s.w + (k % cols) * n) * 4; out.set(s.data.subarray(from, from + n * 4), (k * n + y) * n * 4); if (a) for (let x = 0; x < n; x++) out[((k * n + y) * n + x) * 4 + 3] = a.data[from + x * 4] } return out }
  put(pictures.sprays, stack(rgb, 512, SPRAYS.length * 2, solid), 512, SPRAYS.length * 2); put(pictures.bark, stack(bark, 512, BARKS.length), 512, BARKS.length); put(pictures.slope, stack(slope, 512, BARKS.length), 512, BARKS.length)
}
const small = new Map<number, Uint8Array>()
/** A spray made 32 dots wide, for painting whole trees. */
function shrunk(layer: number) {
  let s = small.get(layer); if (s) return s
  const { data, width: n } = pictures.sprays.image as { data: Uint8Array; width: number }, k = n / 32; s = new Uint8Array(32 * 32 * 4)
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { let r = 0, g = 0, b = 0, a = 0; for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) { const o = ((layer * n + y * k + j) * n + x * k + i) * 4, w = data[o + 3]; r += data[o] * w; g += data[o + 1] * w; b += data[o + 2] * w; a += w } s.set(a ? [r / a, g / a, b / a, a / (k * k)] : [0, 0, 0, 0], (y * 32 + x) * 4) }
  small.set(layer, s); return s
}
export const forgetSmall = () => small.clear()
/** Paints the flat picture of a tree from its own leaves and limbs. Call `pictures.far.needsUpdate` after a few. */
export function portrait(form: FormName, look: number, tree: { wood: Grown; leaves: Grown }, size: { high: number; wide: number }) {
  const W = FAR.wide * 2, H = FAR.high * 2, half = size.wide / 2, rgb = new Uint8Array(W * H * 4), depth = new Float32Array(W * H).fill(-1e9), sx = W / 2 / FAR.side, trunk = FAR.trunk * H, tall = (H - trunk) / FAR.over, a = look * 1.7, c = Math.cos(a), s = Math.sin(a)
  const X = (g: Grown, i: number, k: number) => { const x = g.at[i * 3] + (g.arm[i * 3] * k) / half, z = g.at[i * 3 + 2] + (g.arm[i * 3 + 2] * k) / half; return [W / 2 + (x * c + z * s) * sx, -x * s + z * c] }, Y = (g: Grown, i: number, k: number) => { const y = g.at[i * 3 + 1]; return y < 0 ? trunk * (1 + y) + ((g.arm[i * 3 + 1] * k) / size.high) * tall : trunk + (y + (g.arm[i * 3 + 1] * k) / size.high) * tall }
  const fill = (g: Grown, k: number, dot: (u: number, v: number, i: number, o: number) => boolean) => {
    for (let t = 0; t < g.ids.length; t += 3) {
      const [i, j, l] = [g.ids[t], g.ids[t + 1], g.ids[t + 2]], [x0, z0] = X(g, i, k), [x1, z1] = X(g, j, k), [x2, z2] = X(g, l, k), y0 = Y(g, i, k), y1 = Y(g, j, k), y2 = Y(g, l, k), area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
      if (Math.abs(area) < 0.01) continue
      for (let y = Math.max(0, Math.floor(Math.min(y0, y1, y2))); y <= Math.min(H - 1, Math.max(y0, y1, y2)); y++) for (let x = Math.max(0, Math.floor(Math.min(x0, x1, x2))); x <= Math.min(W - 1, Math.max(x0, x1, x2)); x++) {
        const b = ((x + 0.5 - x0) * (y2 - y0) - (x2 - x0) * (y + 0.5 - y0)) / area, d = ((x1 - x0) * (y + 0.5 - y0) - (x + 0.5 - x0) * (y1 - y0)) / area; if (b < 0 || d < 0 || b + d > 1) continue
        const z = z0 + (z1 - z0) * b + (z2 - z0) * d, o = y * W + x; if (z <= depth[o]) continue
        if (dot(g.uv[i * 2] + (g.uv[j * 2] - g.uv[i * 2]) * b + (g.uv[l * 2] - g.uv[i * 2]) * d, g.uv[i * 2 + 1] + (g.uv[j * 2 + 1] - g.uv[i * 2 + 1]) * b + (g.uv[l * 2 + 1] - g.uv[i * 2 + 1]) * d, i, o * 4)) depth[o] = z
      }
    }
  }
  fill(tree.wood, 0.17, (_u, _v, _i, o) => { rgb.set([112, 0, 128, 255], o); return true })
  fill(tree.leaves, 1, (u, v, i, o) => { const p = shrunk(tree.leaves.more[i * 4]), q = (Math.min(31, Math.floor((1 - v) * 32)) * 32 + Math.min(31, Math.floor(u * 32))) * 4; if (p[q + 3] < 70) return false; const deep = tree.leaves.more[i * 4 + 1]; rgb.set([p[q] * (0.5 + 0.5 * deep), p[q + 1], p[q + 2], 255], o); return true })
  const out = pictures.far.image.data as Uint8Array, base = farLayer(form, look) * FAR.wide * FAR.high * 4, mean = [0, 0, 0, 0]
  for (let i = 0; i < rgb.length; i += 4) if (rgb[i + 3]) { mean[0] += rgb[i]; mean[1] += rgb[i + 1]; mean[2] += rgb[i + 2]; mean[3]++ }
  for (let y = 0; y < FAR.high; y++) for (let x = 0; x < FAR.wide; x++) { let r = 0, g = 0, b = 0, n = 0; for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const o = ((y * 2 + j) * W + x * 2 + i) * 4; if (rgb[o + 3]) { r += rgb[o]; g += rgb[o + 1]; b += rgb[o + 2]; n++ } } out.set(n ? [r / n, g / n, b / n, n * 63.75] : [mean[0] / mean[3], mean[1] / mean[3], mean[2] / mean[3], 0], base + (y * FAR.wide + x) * 4) }
}

/** Where one level of detail gives way to the next, metres from the rider. They melt into each other over `BAND`, dot by dot, so nothing pops. */
export interface Edges { near: N; mid: N; reach: N }
export const edges = (near: number, mid: number, reach: number): Edges => ({ near: uniform(near), mid: uniform(mid), reach: uniform(reach) })
export const BAND = 5
type Level = 'near' | 'mid' | 'far'
/** What each copy brings: [x, foot, z, turn], [half width, crown height, bare trunk, trunk radius], [how far turned, how bare, size of its sprays, far picture], [green, lean x], [turned, lean z]. */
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
const spray = (layer: N): N => (texture(pictures.sprays, vec2((uv() as N).x, float(1).sub((uv() as N).y))) as N).depth(layer.add(0.5).toInt())
/** Drops single leaves of a tree that is losing them. */
const hangs = (id: N): N => id.lessThan(0.06).or(id.sub(0.1).greaterThan((varying(own(2).y) as N).mul(0.55)))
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
  const c: N = (texture(pictures.bark, uv()) as N).depth(layer).rgb
  m.colorNode = mix(vec3(dot(c, vec3(0.3, 0.6, 0.1))).mul(vec3(1.06, 1, 0.9)), c, 0.8).mul(0.95).mul(more.y)
  if (level === 'near') {
    const lean: N = (texture(pictures.slope, uv()) as N).depth(layer).xy.mul(2).sub(1), at: N = uv(), p: N = positionWorld, dx: N = dFdx(p), dy: N = dFdy(p), mx: N = dFdx(at), my: N = dFdy(at), a: N = cross(dy, n), b: N = cross(n, dx), t = a.mul(mx.x).add(b.mul(my.x)), u = a.mul(mx.y).add(b.mul(my.y)), big = t.dot(t).max(u.dot(u)).max(1e-12).inverseSqrt()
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
