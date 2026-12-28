// The ocean and the bay: one level sheet a hand above the sea bed, which the ground keeps at zero. Where the shore rises through it, there is the water's edge.
import * as THREE from 'three/webgpu'
import { cameraPosition, float, Fn, mix, positionWorld, smoothstep, texture, time, vec2, vec3 } from 'three/tsl'
import type { City } from '../world/city.ts'
import { outline } from '../world/fronts.ts'
import { air, mirrored, noise } from './air.ts'
import { Mesher } from './buildings.ts'

/** Height of the water, metres above sea level: under anything a rider can stand on (SEA in world/ground.ts), over the bed. */
const LEVEL = 0.4
export function sea(city: City): THREE.Mesh {
  const { x, y, stepX, stepY, nx, ny } = city.info.far, m = new THREE.MeshStandardNodeMaterial(), p = positionWorld
  const drift = time.mul(0.35).mul(air.sway.min(1)), a = texture(noise, vec2(p.x.mul(0.021).add(drift.mul(0.03)), p.z.mul(0.034))), b = texture(noise, vec2(p.x.mul(0.0043), p.z.mul(0.0061).sub(drift.mul(0.004))))
  // Ripples fade with distance, where they would only shimmer.
  const near = float(1).sub(smoothstep(60, 700, p.sub(cameraPosition).length()))
  m.colorNode = Fn(() => mix(vec3(0.075, 0.13, 0.15), vec3(0.13, 0.2, 0.215), b.r.mul(0.7).add(a.g.sub(0.5).mul(near).mul(0.9))))()
  m.emissiveNode = mirrored().mul(a.g.sub(0.5).mul(near).mul(0.5).add(0.36)).mul(float(1).sub(air.night.mul(0.35)))
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(nx * stepX, ny * stepY).rotateX(-Math.PI / 2).translate(x + (nx * stepX) / 2, LEVEL, -(y + (ny * stepY) / 2)), m)
  mesh.matrixAutoUpdate = false; mesh.receiveShadow = true; mesh.renderOrder = 1; mesh.name = 'sea'
  return mesh
}
/** Piers as solid blocks: the ground's own net is too coarse for their straight edges from afar. Their tops lie just under the painted ground. */
export function piers(city: City): THREE.Mesh | null {
  const m = new Mesher(), top = new THREE.Color('#9b978d'), side = new THREE.Color('#77736a'), { ground } = city
  for (const a of city.streets.areas) if (a.kind === 'pier') {
    const ring = outline(a.ring), heights = ring.map((p, i) => { const q = ring[(i + 1) % ring.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, x = (p[0] + q[0]) / 2 - ((q[1] - p[1]) / L) * 3, y = (p[1] + q[1]) / 2 + ((q[0] - p[0]) / L) * 3; return ground.height(x, y) }).sort((x, y) => x - y), z = heights[heights.length >> 1] - 0.06
    if (z < 1.5) continue
    m.flat(ring, [], z, top); ring.forEach((p, i) => m.quad(p, ring[(i + 1) % ring.length], -0.5, z, side, 1, 1))
  }
  if (!m.pos.length) return null
  const mesh = new THREE.Mesh(m.geometry(), new THREE.MeshStandardNodeMaterial({ vertexColors: true })); mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; mesh.name = 'piers'
  return mesh
}
