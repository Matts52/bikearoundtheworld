// Curtain walls that mirror the sky, for towers with a model of their own: panes edge to edge with thin dark joints, a paler strip at every floor, each pane hung a little askew. After dark some of the offices behind are lit.
// INVENTED: the shades of single panes, what stands in the glass low down, and which offices are lit.
import * as THREE from 'three/webgpu'
import { attribute, cameraViewMatrix, float, floor, Fn, fract, fwidth, hash as chanceOf, max, mix, smoothstep, step, texture, uv, vec2, vec3 } from 'three/tsl'
import { air, noise } from './air.ts'
import { line } from './flames.ts'

type N = any // a node of three's shading language

let made: THREE.MeshStandardNodeMaterial | null = null
/** One material for all of them. Its meshes are `Walls` (facade.ts): metres along and up in `uv`, the size of a pane in `cell`, its colour in `tint`. */
export function mirror(): THREE.MeshStandardNodeMaterial {
  if (made) return made
  const m = made = new THREE.MeshStandardNodeMaterial(), size: N = (attribute('cell', 'vec4') as N).mul(65.535), at: N = (uv() as N).div(size.xy), cell: N = floor(at.add(0.0001)), seed: N = cell.x.mul(131).add(cell.y.mul(17)).add((attribute('open', 'vec4') as N).z.mul(65535))
  const n: N = (attribute('normal', 'vec4') as N).xyz.normalize(), some: N = chanceOf(seed), clear: N = float(1).sub(smoothstep(0.3, 0.9, max(fwidth(at.x), fwidth(at.y)))), high: N = (uv() as N).y
  const joints: N = max(line(at.x, 0.02), line(at.y, 0.016)), floors: N = step(fract(at.y), 0.2).mul(clear), cloud: N = (texture(noise, vec2((uv() as N).x.mul(0.013), high.mul(0.011))) as N).r
  // Low down the houses over the way stand in the glass, higher up only the sky.
  const foot: N = float(1).sub(smoothstep(8, 40, high.add(cloud.sub(0.5).mul(34)))), tint: N = (attribute('tint', 'vec4') as N).rgb.pow(2)
  m.colorNode = Fn(() => {
    const pane = tint.mul(cloud.mul(0.5).add(0.78)).mul(some.sub(0.5).mul(0.16).mul(clear).add(1)).mul(floors.mul(0.12).add(1))
    return mix(pane.mul(float(1).sub(foot.mul(0.55))), vec3(0.03, 0.04, 0.05), joints.mul(0.75)).mul(float(1).sub(air.night.mul(0.72)))
  })()
  m.metalnessNode = float(0.85).mul(float(1).sub(joints.mul(0.7))); m.roughnessNode = mix(mix(float(0.07), float(0.25), air.night), float(0.5), joints.mul(0.6))
  const tilt: N = vec3(some, chanceOf(seed.add(17)), chanceOf(seed.add(41))).sub(0.5).mul(0.02).mul(clear)
  // The light that glass gives back near the level is the haze and the ground of the far plain; real panes this high show the sky, so theirs is taken from a little higher.
  m.normalNode = (n.add(tilt).add(vec3(0, 0.11, 0)).normalize() as N).transformDirection(cameraViewMatrix)
  // Offices are lit by stretches of a floor, not pane by pane.
  const room: N = chanceOf(floor(cell.x.div(4)).mul(37).add(cell.y.mul(211)).add(7)), lit: N = step(0.78, room).mul(fract(room.mul(53)).mul(0.75).add(0.25)).mul(chanceOf(seed.add(5)).mul(0.6).add(0.4)).mul(mix(float(0.8), float(1).sub(floors), clear))
  m.emissiveNode = vec3(1, 0.8, 0.5).mul(lit).mul(float(1).sub(joints)).mul(smoothstep(0.35, 0.9, air.night)).mul(0.42)
  return m
}
