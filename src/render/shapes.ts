// Small hand-made models of things that stand still, each merged into one coloured mesh. x forward, y up, z to the right.
import * as THREE from 'three/webgpu'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export const paint = (g: THREE.BufferGeometry, colour: string) => {
  const flat = g.index ? g.toNonIndexed() : g, c = new THREE.Color(colour), n = flat.attributes.position.count, a = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3)
  flat.setAttribute('color', new THREE.BufferAttribute(a, 3)); flat.deleteAttribute('uv')
  return flat
}
export const box = (l: number, h: number, w: number, x: number, y: number, z: number, colour: string) => paint(new THREE.BoxGeometry(l, h, w).translate(x, y, z), colour)
export const rod = (a: [number, number, number], b: [number, number, number], r: number, colour: string, sides = 6) => {
  const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), d = q.clone().sub(p), g = new THREE.CylinderGeometry(r, r, d.length(), sides)
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2)
  return paint(g, colour)
}
export const ball = (r: number, x: number, y: number, z: number, colour: string, sx = 1, sy = 1, sz = 1, detail = 1) => paint(new THREE.IcosahedronGeometry(r, detail).scale(sx, sy, sz).translate(x, y, z), colour)
export const merge = (parts: THREE.BufferGeometry[]) => { const g = mergeGeometries(parts); g.computeBoundingSphere(); return g }

/** White, so that each instance can bring its own colour. */
const BODY = '#ffffff'
/** Someone on foot, 1.75 m tall, in parts that take their own colours. Legs and arms hang from their joint, to swing. */
export const HIP = 0.88, SHOULDER = 1.42
export const walker = () => ({
  top: merge([rod([0, 0.86, 0], [0.01, 1.4, 0], 0.15, BODY, 8), ball(0.17, 0, 1.4, 0, BODY, 0.85, 0.6, 1.25), ball(0.155, 0, 0.9, 0, BODY, 0.95, 0.8, 1.1)]),
  head: merge([rod([0, 1.44, 0], [0.01, 1.56, 0], 0.05, BODY), ball(0.105, 0.02, 1.64, 0, BODY, 1, 1.18, 0.9)]),
  hair: ball(0.112, -0.015, 1.68, 0, BODY, 1.02, 0.98, 0.98),
  leg: merge([rod([0, 0, 0], [0, -0.82, 0], 0.07, BODY, 7), box(0.25, 0.08, 0.1, 0.05, -0.84, 0, '#3a3a3c')]),
  arm: rod([0, 0, 0], [0.03, -0.56, 0], 0.045, BODY),
})

export const treeShapes = (): THREE.BufferGeometry[] => [
  merge([rod([0, 0, 0], [0, 2.6, 0], 0.13, '#6b5846'), ball(1.75, 0, 4, 0, '#6d8f4b', 1.1, 0.95, 1.1), ball(1.2, 0.9, 3.5, 0.5, '#5f8042'), ball(1.15, -0.8, 4.5, -0.6, '#7b9c56')]),
  merge([rod([0, 0, 0], [0, 2.4, 0], 0.13, '#6b5846'), ball(1.3, 0, 3.7, 0, '#5a7a45', 1, 1.25, 1), ball(1.05, 0.1, 5.2, 0.1, '#668850', 1, 1.3, 1)]),
  merge([rod([0, 0, 0], [0.1, 6.6, 0], 0.17, '#8a7660'), ...Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * Math.PI * 2; return paint(new THREE.ConeGeometry(0.28, 2.3, 4).scale(1, 1, 0.35).rotateZ(-Math.PI / 2 - 0.45).translate(1.05, 6.4, 0).rotateY(a).translate(0.1, 0, 0), i % 2 ? '#6f8a4a' : '#5d7a3f') })]),
  merge([rod([0, 0, 0], [0, 2.2, 0], 0.1, '#5f4d42'), ball(1.4, 0, 3.3, 0, '#8a9a5e', 1.1, 0.9, 1.1), ball(0.9, 0.7, 2.9, 0.4, '#b98f94'), ball(0.85, -0.6, 3.6, -0.5, '#c4a0a0')]),
]
