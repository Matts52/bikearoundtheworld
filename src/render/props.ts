// Things on the sidewalk that others made (pipeline/stock/steps/props.ts), on one material, and the material of our own posts, lamps and sheds: photographed metal, wood and concrete under painted colours.
import * as THREE from 'three/webgpu'
import { attribute, float, mix, normalGeometry, normalMap, positionGeometry, texture, uv, vec2, vec3 } from 'three/tsl'
import { air, clearOfRider, PART } from './air.ts'
import { leaning, stockUrl, surface, wallLayer, type WallName } from './stock.ts'

type N = any
export type Prop = 'hydrantBlack' | 'hydrantWhite' | 'hydrantYellow' | 'basket' | 'mailbox' | 'bag' | 'planter' | 'plant' | 'bush' | 'carton' | 'crate' | 'chalkboard' | 'cafe' | 'cabinet' | 'can'
interface Shape { corners: number; pos: number; nor: number; uv: number; index: number; count: number }
interface About { size: number; cells: { name: string; metal: number }[]; shapes: Record<Prop, [Shape, Shape]> }
export interface Props { material: THREE.Material; /** The shape for near by and the one for far off. */ shapes: Record<Prop, [THREE.BufferGeometry, THREE.BufferGeometry]> }

async function stack(name: string, size: number, n: number, colour: boolean) {
  const bits = await createImageBitmap(await (await fetch(stockUrl(`props/${name}.webp`))).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), c = new OffscreenCanvas(bits.width, bits.height), g = c.getContext('2d', { willReadFrequently: true })!
  g.drawImage(bits, 0, 0); bits.close(); const t = new THREE.DataArrayTexture(new Uint8Array(g.getImageData(0, 0, c.width, c.height).data.buffer), size, size, n)
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; if (colour) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t
}
let asked: Promise<Props> | null = null
/** Fetches them, once. Rejects when there are none: the ride goes on with plain shapes. */
export const openProps = () => (asked ??= (async () => {
  const about = (await (await fetch(stockUrl('props/props.json'))).json()) as About, n = about.cells.length, [bin, colour, slope] = await Promise.all([fetch(stockUrl('props/props.bin')).then((r) => r.arrayBuffer()), stack('colour', about.size, n, true), stack('slope', about.size, n, false)])
  const shape = (s: Shape) => {
    const g = new THREE.BufferGeometry(), pos = new Int16Array(bin, s.pos, s.corners * 4), nor = new Int8Array(bin, s.nor, s.corners * 4), p = new Float32Array(s.corners * 3), q = new Float32Array(s.corners * 3), layer = new Float32Array(s.corners)
    for (let i = 0; i < s.corners; i++) { for (const a of [0, 1, 2]) { p[i * 3 + a] = pos[i * 4 + a] / 4000; q[i * 3 + a] = nor[i * 4 + a] / 127 } layer[i] = nor[i * 4 + 3] }
    for (const [k, a, m] of [['position', p, 3], ['normal', q, 3], ['part', layer, 1], ['uv', new Float32Array(bin.slice(s.uv, s.uv + s.corners * 8)), 2]] as const) g.setAttribute(k, new THREE.BufferAttribute(a, m))
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(bin.slice(s.index, s.index + s.count * 2)), 1)); g.computeBoundingSphere(); return g
  }
  const material = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide }), layer: N = attribute<'float'>('part', 'float').add(0.5).toInt(), c: N = (texture(colour, uv()) as N).depth(layer), s: N = (texture(slope, uv()) as N).depth(layer), xy: N = s.xy.mul(2).sub(1)
  material.colorNode = c.rgb; material.roughnessNode = s.b.clamp(0.16, 1); material.normalNode = (normalMap as N)(vec3(s.xy, xy.dot(xy).oneMinus().max(0).sqrt().mul(0.5).add(0.5)), vec2(1, -1))
  material.maskNode = clearOfRider(0.12).and(c.a.greaterThan(0.45)) as N; material.maskShadowNode = c.a.greaterThan(0.45) as N
  return { material, shapes: Object.fromEntries(Object.entries(about.shapes).map(([k, [a, b]]) => [k, [shape(a), shape(b)]])) as unknown as Props['shapes'] }
})())

/** The number to give a part of a small model so that it is made of a photographed material. */
export const stuff = (n: WallName) => 10 + wallLayer(n)
let own: THREE.Material | null = null
/** One material for all our own street things. Parts numbered by `stuff` show that photograph, laid on from the side they face most; lamps light up. */
export function streetMaterial(): THREE.Material {
  if (own) return own
  const m = new THREE.MeshStandardNodeMaterial(), part: N = attribute<'float'>('part', 'float'), colour: N = attribute<'vec3'>('color', 'vec3'), p: N = positionGeometry, a: N = (normalGeometry as N).abs()
  const flat: N = a.y.greaterThan(a.x.max(a.z)).select(p.xz, a.x.greaterThan(a.z).select(p.zy, p.xy)), photo: N = part.greaterThan(9.5).select(float(1), float(0)), layer: N = part.sub(9.5).max(0.5), s = surface('walls', layer, flat), grey = (c: N): N => c.dot(vec3(0.3, 0.59, 0.11)), wear: N = grey(s.colour).div(grey(s.mean).max(0.02)).clamp(0.55, 1.4), steel: N = layer.sub(wallLayer('metal') + 0.5).abs().lessThan(0.4).select(photo, float(0))
  m.colorNode = colour.mul(mix(vec3(1), wear, photo.mul(0.85))); m.roughnessNode = mix(float(0.75), (s.rough as N).mul(0.8), photo); m.metalnessNode = steel.mul(0.25); m.normalNode = leaning((s.lean as N).mul(photo), flat, float(0.6))
  m.emissiveNode = colour.mul(part.sub(PART.lamp).abs().lessThan(0.5).select(float(1), float(0))).mul(air.night.mul(3)); m.maskNode = clearOfRider(0.12) as N; m.maskShadowNode = float(1).greaterThan(0) as N
  return (own = m)
}
