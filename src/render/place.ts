// Putting a thing on the ground: local metres and a heading to a matrix.
import * as THREE from 'three/webgpu'

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YZX'), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1)
/** Shared result: clone it to keep it. */
export const pose = (x: number, z: number, y: number, heading: number, pitch = 0, roll = 0, scale = 1) => M.compose(P.set(x, z, -y), Q.setFromEuler(E.set(roll, heading, pitch, 'YZX')), S.setScalar(scale))
export { stand } from '../world/furniture.ts'
