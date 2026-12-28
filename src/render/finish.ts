// One material for riders and vehicles. Colour, roughness and metalness sit on the vertices, so a whole car is one draw.
import * as THREE from 'three/webgpu'
import { attribute, float } from 'three/tsl'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { air, clearOfRider, outOfView } from './air.ts'

export type P3 = [number, number, number]
/** Roughness and metalness: how each stuff catches the light. */
export const STUFF = { paint: [0.24, 0.1], glass: [0.06, 0.35], metal: [0.3, 0.85], plastic: [0.55, 0], rubber: [0.88, 0], cloth: [0.92, 0], skin: [0.62, 0], /** Lights up at dusk. */ lamp: [0.12, 0.05], /** Looks like a lamp but never lights by itself: indicators, and cloth that only throws light back. */ lens: [0.13, 0.05] } as const
export type Stuff = keyof typeof STUFF

export function coat(g: THREE.BufferGeometry, colour: string, stuff: Stuff): THREE.BufferGeometry {
  const c = new THREE.Color(colour), n = g.attributes.position.count, a = new Float32Array(n * 3), f = new Float32Array(n * 2)
  for (let i = 0; i < n; i++) { a.set([c.r, c.g, c.b], i * 3); f.set(STUFF[stuff], i * 2) }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.setAttribute('finish', new THREE.BufferAttribute(f, 2)); g.deleteAttribute('uv')
  if (!g.index) g.setIndex(Array.from({ length: n }, (_, i) => i))
  return g
}
export const join = (parts: THREE.BufferGeometry[]) => { const g = mergeGeometries(parts); for (const p of parts) p.dispose(); g.computeBoundingSphere(); return g }

/** A smooth surface through rows of points. */
export function sheet(rows: P3[][], colour: string, stuff: Stuff): THREE.BufferGeometry {
  const n = rows[0].length, ids: number[] = [], g = new THREE.BufferGeometry()
  for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < n - 1; i++) { const a = r * n + i, b = a + 1, c = a + n, d = c + 1; ids.push(a, b, d, a, d, c) }
  g.setAttribute('position', new THREE.Float32BufferAttribute(rows.flat(2), 3)); g.setIndex(ids); g.computeVertexNormals()
  return coat(g, colour, stuff)
}
/** A tube with an oval cut, closed at both ends. Rings are [y, half depth, half width, shift forward]; `square` above 2 makes corners fuller. */
export function tube(rings: [number, number, number, number?][], colour: string, stuff: Stuff, sides = 14, square = 2): THREE.BufferGeometry {
  const pos: number[] = [], ids: number[] = [], bend = (v: number) => Math.sign(v) * Math.abs(v) ** (2 / square), closed = [[rings[0][0], 0.001, 0.001, rings[0][3]] as [number, number, number, number?], ...rings, [rings[rings.length - 1][0], 0.001, 0.001, rings[rings.length - 1][3]] as [number, number, number, number?]]
  for (const [y, d, w, x = 0] of closed) for (let i = 0; i < sides; i++) { const a = (i / sides) * Math.PI * 2; pos.push(x + bend(Math.cos(a)) * d, y, bend(Math.sin(a)) * w) }
  for (let r = 0; r < closed.length - 1; r++) for (let i = 0; i < sides; i++) { const a = r * sides + i, b = r * sides + ((i + 1) % sides), c = a + sides, d = b + sides; ids.push(a, d, b, a, c, d) }
  const up = closed[0][0] < closed[closed.length - 1][0], g = new THREE.BufferGeometry()
  if (!up) for (let i = 0; i < ids.length; i += 3) [ids[i], ids[i + 1]] = [ids[i + 1], ids[i]]
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ids); g.computeVertexNormals()
  return coat(g, colour, stuff)
}
/** A rounded block: half sizes, and how square it is (2 is an egg, 6 nearly a box). */
export function blob([hx, hy, hz]: P3, [x, y, z]: P3, colour: string, stuff: Stuff, square = 3, detail = 12): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, detail, Math.max(4, Math.round(detail * 0.6))), p = g.attributes.position
  for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), c = p.getZ(i), k = (Math.abs(a) ** square + Math.abs(b) ** square + Math.abs(c) ** square) ** (-1 / square); p.setXYZ(i, x + a * k * hx, y + b * k * hy, z + c * k * hz) }
  g.computeVertexNormals()
  return coat(g, colour, stuff)
}
export function bar(a: P3, b: P3, r: number, colour: string, stuff: Stuff, sides = 8, r2 = r): THREE.BufferGeometry {
  const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), d = q.clone().sub(p), g = new THREE.CylinderGeometry(r2, r, d.length(), sides)
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2)
  return coat(g, colour, stuff)
}
/** Turned on a lathe about the axle, which points sideways. The outline is [radius, sideways]. */
export const turned = (outline: [number, number][], colour: string, stuff: Stuff, sides: number) => coat(new THREE.LatheGeometry(outline.map(([r, z]) => new THREE.Vector2(r, z)), sides).rotateX(Math.PI / 2), colour, stuff)

/** What shiny things reflect: sky, a line of house fronts, and the road. The same everywhere, not the real street. */
function surroundings(): THREE.Texture {
  const W = 256, H = 128, data = new Float32Array(W * H * 4), c = new THREE.Color(), haze = new THREE.Color('#dfe6e6'), sky = new THREE.Color('#6fa6d6'), road = new THREE.Color('#55565a'), wall = new THREE.Color('#b3a795')
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const up = ((y + 0.5) / H - 0.5) * 180, roof = 9 + 5 * Math.sin((x / W) * Math.PI * 14) * Math.sin((x / W) * Math.PI * 6)
    if (up < 0) c.copy(road).lerp(wall, Math.max(0, 0.3 + up / 30)); else if (up < roof) c.copy(wall).multiplyScalar(0.75); else c.copy(haze).lerp(sky, Math.min(1, (up - roof) / 45)).multiplyScalar(1.5)
    data.set([c.r, c.g, c.b, 1], (y * W + x) * 4)
  }
  const t = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.FloatType); t.mapping = THREE.EquirectangularReflectionMapping; t.needsUpdate = true
  return t
}
const made = new Map<string, THREE.MeshStandardNodeMaterial>()
/** `leaving`: dissolving, by a `fade` that each instance brings. `parked`: nobody is in it, so its lamps stay dark. `moving`: half of it fades where it stands between the camera and the rider, and half stays, so nobody forgets that it is there. Only a vehicle that the camera is inside goes altogether. */
export function finish(use: 'rider' | 'parked' | 'moving' | 'leaving' = 'rider'): THREE.MeshStandardNodeMaterial {
  let m = made.get(use)
  if (m) return m
  m = new THREE.MeshStandardNodeMaterial({ vertexColors: true, color: '#c4c4c4', side: THREE.DoubleSide, envMap: (around ??= surroundings()), envMapIntensity: SHINE })
  const f = attribute<'vec2'>('finish', 'vec2'); m.roughnessNode = f.x; m.metalnessNode = f.y
  if (use !== 'parked') m.emissiveNode = attribute<'vec3'>('color', 'vec3').mul(f.x.sub(STUFF.lamp[0]).abs().lessThan(0.004).select(float(1), float(0))).mul(air.night.mul(1.5))
  if (use === 'moving') { m.maskNode = clearOfRider(0.5).and(outOfView()); m.maskShadowNode = float(1).greaterThan(0) }
  if (use === 'leaving') { m.opacityNode = attribute('fade', 'float'); m.alphaHash = true }
  made.set(use, m)
  return m
}
const SHINE = 0.55
let around: THREE.Texture | null = null
/** The reflected sky is a day sky: it dims with the light. */
export function shineAt(night: number) { for (const use of ['rider', 'parked', 'moving', 'leaving'] as const) finish(use).envMapIntensity = SHINE * (1 - night * 0.65) }
