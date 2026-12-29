// The ocean and the bay: one level sheet a hand above the sea bed, which the ground keeps at zero. Where the shore rises through it, there is the water's edge.
import * as THREE from 'three/webgpu'
import { cameraPosition, float, positionWorld, vec2 } from 'three/tsl'
import type { City } from '../world/city.ts'
import { outline } from '../world/fronts.ts'
import { dry } from './snow.ts'
import { solidMaterial, Solids } from './facade.ts'
import { dressWater, leanUp, waterColour, waterRough, waves } from './ground.ts'

/** Height of the water, metres above sea level: under anything a rider can stand on (SEA in world/ground.ts), over the bed. */
const LEVEL = 0.4
export function sea(city: City): THREE.Mesh {
  dressWater(city.settings.id)
  const { x, y, stepX, stepY, nx, ny } = city.info.far, m = dry(new THREE.MeshStandardNodeMaterial()), off: any = positionWorld.sub(cameraPosition).length(), slope: any = waves(positionWorld.xz, off, vec2(0)).toVar()
  // The photographed sky does the shining: it is mirrored by how each wave leans.
  m.colorNode = waterColour(slope); m.normalNode = leanUp(slope); m.roughnessNode = waterRough(off); m.metalnessNode = float(0)
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(nx * stepX, ny * stepY).rotateX(-Math.PI / 2).translate(x + (nx * stepX) / 2, LEVEL, -(y + (ny * stepY) / 2)), m)
  mesh.matrixAutoUpdate = false; mesh.receiveShadow = true; mesh.renderOrder = 1; mesh.name = 'sea'
  return mesh
}
/** Piers as solid blocks: the ground's own net is too coarse for their straight edges from afar. Their tops lie just under the painted ground. */
export function piers(city: City): THREE.Mesh | null {
  const m = new Solids(), top = new THREE.Color('#8b867c'), side = new THREE.Color('#625e56'), { ground } = city
  for (const a of city.streets.areas) if (a.kind === 'pier') {
    const ring = outline(a.ring), heights = ring.map((p, i) => { const q = ring[(i + 1) % ring.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, x = (p[0] + q[0]) / 2 - ((q[1] - p[1]) / L) * 3, y = (p[1] + q[1]) / 2 + ((q[0] - p[0]) / L) * 3; return ground.height(x, y) }).sort((x, y) => x - y), z = heights[heights.length >> 1] - 0.06
    if (z < 1.5) continue
    m.flat(ring, [], z, top, 'concrete'); ring.forEach((p, i) => m.wall(p, ring[(i + 1) % ring.length], -0.5, z, side, 'concrete'))
  }
  if (!m.count) return null
  const mesh = new THREE.Mesh(m.geometry(), solidMaterial()); mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; mesh.name = 'piers'
  return mesh
}
