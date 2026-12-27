// Putting a thing on the ground: local metres and a heading to a matrix.
import * as THREE from 'three/webgpu'
import type { Vec } from '../geo/coords.ts'
import type { City } from '../world/city.ts'
import { pavementOf } from '../world/pavement.ts'

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YZX'), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1)
/** Shared result: clone it to keep it. */
export const pose = (x: number, z: number, y: number, heading: number, pitch = 0, roll = 0, scale = 1) => M.compose(P.set(x, z, -y), Q.setFromEuler(E.set(roll, heading, pitch, 'YZX')), S.setScalar(scale))
/** A place for something that stands on the sidewalk: clear of the road if there is room, and as high as the slab. On a bridge, given by its street, it stays where it is, on the deck. */
export const stand = (city: City, at: Vec, edge?: number): { p: Vec; z: number } => {
  if (edge !== undefined && city.ground.decks.has(edge)) return { p: at, z: city.ground.on(edge, at) }
  const walk = pavementOf(city), p = walk.clear(at) ?? at
  return { p, z: city.ground.height(...p) + walk.lift(...p) }
}
