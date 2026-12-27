// Flat pieces of masonry and glass in one mesh, on the material parked cars use. For sights and city walls.
import * as THREE from 'three/webgpu'
import type { Vec } from '../geo/coords.ts'
import { finish, STUFF, type Stuff } from './finish.ts'

export type P3 = [number, number, number]
const same = (a: P3, b: P3) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2]
/** Flat pieces with a colour and a finish each. Places are east, north and up. */
export class Shell {
  private pos: number[] = []; private nor: number[] = []; private col: number[] = []; private how: number[] = []; private ids: number[] = []
  /** Corners anticlockwise as seen from outside. Two corners in the same place make a triangle. */
  quad(a: P3, b: P3, c: P3, d: P3, colour: THREE.Color, stuff: Stuff = 'cloth') {
    const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], vx = d[0] - b[0], vy = d[1] - b[1], vz = d[2] - b[2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, L = Math.sqrt(nx * nx + ny * ny + nz * nz), k = this.pos.length / 3, [rough, metal] = STUFF[stuff]
    if (L < 1e-6) return
    for (let i = 0; i < 4; i++) { const p = i === 0 ? a : i === 1 ? b : i === 2 ? c : d; this.pos.push(p[0], p[2], -p[1]); this.nor.push(nx / L, nz / L, -ny / L); this.col.push(colour.r, colour.g, colour.b); this.how.push(rough, metal) }
    if (!same(a, b) && !same(b, c)) this.ids.push(k, k + 1, k + 2)
    if (!same(c, d) && !same(d, a)) this.ids.push(k, k + 2, k + 3)
  }
  /** A flat top. */
  lid(ring: Vec[], z: number, colour: THREE.Color, stuff: Stuff = 'cloth') { for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(ring.map((p) => new THREE.Vector2(...p)), [])) this.quad([...ring[a], z], [...ring[b], z], [...ring[c], z], [...ring[c], z], colour, stuff) }
  mesh(name: string): THREE.Mesh {
    const g = new THREE.BufferGeometry(), set = (k: string, list: number[], n: number) => g.setAttribute(k, new THREE.Float32BufferAttribute(list, n))
    set('position', this.pos, 3); set('normal', this.nor, 3); set('color', this.col, 3); set('finish', this.how, 2); g.setIndex(this.ids); g.computeBoundingSphere()
    const m = new THREE.Mesh(g, finish('parked')); m.name = name; m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false
    return m
  }
}
