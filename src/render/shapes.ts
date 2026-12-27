// Small hand-made models of things that stand still, each merged into one coloured mesh. x forward, y up, z to the right. All of them are our own work.
import * as THREE from 'three/webgpu'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { PART } from './air.ts'

type P3 = [number, number, number]
export const paint = (g: THREE.BufferGeometry, colour: string, part: number = PART.matt) => {
  const flat = g.index ? g.toNonIndexed() : g, c = new THREE.Color(colour), n = flat.attributes.position.count, a = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3)
  flat.setAttribute('color', new THREE.BufferAttribute(a, 3)); flat.setAttribute('part', new THREE.BufferAttribute(new Float32Array(n).fill(part), 1)); flat.deleteAttribute('uv')
  return flat
}
export const box = (l: number, h: number, w: number, x: number, y: number, z: number, colour: string, part?: number) => paint(new THREE.BoxGeometry(l, h, w).translate(x, y, z), colour, part)
/** A round bar from a to b; it may narrow towards b. */
export const rod = (a: P3, b: P3, r: number, colour: string, sides = 6, end = r, part?: number) => {
  const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), d = q.clone().sub(p), g = new THREE.CylinderGeometry(end, r, d.length(), sides)
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2)
  return paint(g, colour, part)
}
export const ball = (r: number, x: number, y: number, z: number, colour: string, sx = 1, sy = 1, sz = 1, detail = 2, part?: number) => paint(new THREE.IcosahedronGeometry(r, detail).scale(sx, sy, sz).translate(x, y, z), colour, part)
export const merge = (parts: THREE.BufferGeometry[]) => { const g = mergeGeometries(parts); g.computeBoundingSphere(); return g }

/** White, so that each instance can bring its own colour. */
const BODY = '#ffffff'
/** Someone on foot, 1.75 m tall, in parts that take their own colours. Legs and arms hang from their joint, to swing. */
export const HIP = 0.88, SHOULDER = 1.42
export const walker = () => ({
  top: merge([rod([0, 0.86, 0], [0.01, 1.4, 0], 0.15, BODY, 8), ball(0.17, 0, 1.4, 0, BODY, 0.85, 0.6, 1.25, 1), ball(0.155, 0, 0.9, 0, BODY, 0.95, 0.8, 1.1, 1)]),
  head: merge([rod([0, 1.44, 0], [0.01, 1.56, 0], 0.05, BODY), ball(0.105, 0.02, 1.64, 0, BODY, 1, 1.18, 0.9, 1)]),
  hair: ball(0.112, -0.015, 1.68, 0, BODY, 1.02, 0.98, 0.98, 1),
  leg: merge([rod([0, 0, 0], [0, -0.82, 0], 0.07, BODY, 7), box(0.25, 0.08, 0.1, 0.05, -0.84, 0, '#3a3a3c')]),
  arm: rod([0, 0, 0], [0.03, -0.56, 0], 0.045, BODY),
})

// ---------- Street furniture
export const lampPost = () => merge([rod([0, 0, 0], [0, 0.7, 0], 0.13, '#5f666a', 8, 0.1), rod([0, 0.7, 0], [0, 7.6, 0], 0.075, '#6f777b', 8, 0.05), rod([0, 7.5, 0], [1.7, 7.95, 0], 0.04, '#6f777b', 6), box(0.62, 0.1, 0.24, 1.9, 7.95, 0, '#5f666a'), box(0.5, 0.03, 0.18, 1.92, 7.89, 0, '#ffe2ae', PART.lamp)])
export const utilityPole = () => merge([rod([0, 0, 0], [0, 9.4, 0], 0.15, '#6d5844', 8, 0.11), box(0.11, 0.12, 2.1, 0, 8.7, 0, '#6d5844'), ...[-0.95, 0, 0.95].map((z) => rod([0, 8.76, z], [0, 8.94, z], 0.04, '#b9b2a2', 6))])
export const bin = () => merge([rod([0, 0, 0], [0, 0.95, 0], 0.29, '#3f5a4a', 12, 0.31), rod([0, 0.95, 0], [0, 1.08, 0], 0.32, '#2e4237', 12, 0.2)])
export const hydrant = () => merge([rod([0, 0, 0], [0, 0.58, 0], 0.11, '#e9e6dc', 10, 0.1), ball(0.115, 0, 0.6, 0, '#e9e6dc', 1, 0.75, 1), rod([0, 0.42, -0.19], [0, 0.42, 0.19], 0.055, '#d8d4c8', 8), rod([0, 0.4, 0], [0.18, 0.4, 0], 0.065, '#d8d4c8', 8)])
