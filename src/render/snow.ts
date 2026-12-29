// Snow that lies: white on whatever faces up. One hook in three's lit material puts it on everything at once, new things too, so no material has to know of it.
// INVENTED: how much lies where. Lanes keep their lines, wheels keep most of the road bare, and water, people and the rider's own bike stay as they are. It looks only at which way a surface faces, so it lies under bridges and trees too.
import * as THREE from 'three/webgpu'
import { diffuseColor, float, If, mix, normalWorld, positionWorld, smoothstep, texture, vec3 } from 'three/tsl'
import { air, noise } from './air.ts'

type N = any // a node of three's shading language
type Lit = THREE.MeshStandardNodeMaterial & { setupDiffuseColor(builder: unknown): void }
/** What snow gives back of the light, a little blue. */
export const SNOW: [number, number, number] = [0.8, 0.83, 0.88]
/** How well snow holds on a material, 0 to 1 or a node; 1 where nothing is said. */
const held = new WeakMap<THREE.Material, number | N>()
export function holds<T extends THREE.Material>(m: T, share: number | N): T {
  held.set(m, share)
  // Two materials that differ in nothing else must not share a program.
  const key = m.customProgramCacheKey.bind(m); m.customProgramCacheKey = () => `${key()} ${typeof share === 'number' ? share : 'own'}`
  return m
}
export const dry = <T extends THREE.Material>(m: T): T => holds(m, 0)

const lit = THREE.MeshStandardNodeMaterial.prototype as Lit, plain = lit.setupDiffuseColor
if (typeof plain !== 'function') throw new Error('three has renamed setupDiffuseColor: snow.ts needs it')
lit.setupDiffuseColor = function (this: Lit, builder: unknown) {
  plain.call(this, builder)
  const share = held.get(this) ?? 1; if (share === 0) return
  If(air.white.greaterThan(0), () => {
    const at: N = positionWorld, ragged: N = (texture(noise, at.xz.add(at.y.mul(0.7)).mul(0.19)) as N).level(0).toVar(), up: N = (normalWorld as N).y.add(ragged.g.sub(0.5).mul(0.3))
    const lies: N = smoothstep(0.42, 0.78, up).mul(share).mul(smoothstep(0.05, 0.35, air.white.sub(ragged.r.mul(0.55)).add(0.25))).clamp(0, 1)
    const c = diffuseColor as N; c.rgb.assign(mix(c.rgb, vec3(...SNOW).mul(float(0.93).add(ragged.r.mul(0.1))), lies))
  })
}
