// Flat pieces of masonry and glass in one mesh, on the material parked cars use. For sights and city walls.
import * as THREE from 'three/webgpu'
import type { Vec } from '../geo/coords.ts'
import { dist } from '../geo/polyline.ts'
import { finish, STUFF, type Stuff } from './finish.ts'

export type P3 = [number, number, number]
const same = (a: P3, b: P3) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2]
/** A closed outline with a point every `gap` metres. Sharp corners stay; the runs between them are made round. `sharp` marks the corners, which turn by more than `corner`. */
export function rounded(ring: Vec[], gap: number, corner = 0.7): { ring: Vec[]; sharp: boolean[] } {
  let out: Vec[] = []; const sharp: boolean[] = [], n = ring.length
  ring.forEach((b, i) => {
    const a = ring[(i + n - 1) % n], c = ring[(i + 1) % n], turn = Math.abs(Math.atan2((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]), (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]))), k = Math.max(1, Math.round(dist(b, c) / gap))
    for (let j = 0; j < k; j++) { out.push([b[0] + ((c[0] - b[0]) * j) / k, b[1] + ((c[1] - b[1]) * j) / k]); sharp.push(j === 0 && turn > corner) }
  })
  for (let pass = 0; pass < 3; pass++) { const was = out, N = was.length; out = was.map((p, i) => { const a = was[(i + N - 1) % N], b = was[(i + 1) % N]; return sharp[i] ? p : [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4] }) }
  return { ring: out, sharp }
}
/** Flat pieces with a colour and a finish each. Places are east, north and up. */
export class Shell {
  // Lists that grow by doubling: the sights write about a million numbers while the player waits for the city.
  private pos = new Float32Array(1 << 16); private nor = new Float32Array(1 << 16); private col = new Float32Array(1 << 16); private how = new Float32Array(1 << 16); private ids = new Uint32Array(1 << 15); private n = 0; private m = 0
  private room() {
    const more = <T extends Float32Array | Uint32Array>(old: T): T => { const out = new (old.constructor as new (n: number) => T)(old.length * 2); out.set(old); return out }
    if (this.n * 3 + 12 > this.pos.length) { this.pos = more(this.pos); this.nor = more(this.nor); this.col = more(this.col) }
    if (this.n * 2 + 8 > this.how.length) this.how = more(this.how)
    if (this.m + 6 > this.ids.length) this.ids = more(this.ids)
  }
  /** Corners anticlockwise as seen from outside. Two corners in the same place make a triangle. */
  quad(a: P3, b: P3, c: P3, d: P3, colour: THREE.Color, stuff: Stuff = 'cloth') {
    const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], vx = d[0] - b[0], vy = d[1] - b[1], vz = d[2] - b[2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, L = Math.sqrt(nx * nx + ny * ny + nz * nz), k = this.n, [rough, metal] = STUFF[stuff]
    if (L < 1e-6) return
    this.room()
    const { pos, nor, col, how, ids } = this
    for (let i = 0, o = k * 3, h = k * 2; i < 4; i++, o += 3, h += 2) {
      const p = i === 0 ? a : i === 1 ? b : i === 2 ? c : d
      pos[o] = p[0]; pos[o + 1] = p[2]; pos[o + 2] = -p[1]; nor[o] = nx / L; nor[o + 1] = nz / L; nor[o + 2] = -ny / L; col[o] = colour.r; col[o + 1] = colour.g; col[o + 2] = colour.b; how[h] = rough; how[h + 1] = metal
    }
    this.n += 4
    if (!same(a, b) && !same(b, c)) { ids[this.m++] = k; ids[this.m++] = k + 1; ids[this.m++] = k + 2 }
    if (!same(c, d) && !same(d, a)) { ids[this.m++] = k; ids[this.m++] = k + 2; ids[this.m++] = k + 3 }
  }
  /** A flat top. */
  lid(ring: Vec[], z: number, colour: THREE.Color, stuff: Stuff = 'cloth') { for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(ring.map((p) => new THREE.Vector2(...p)), [])) this.quad([...ring[a], z], [...ring[b], z], [...ring[c], z], [...ring[c], z], colour, stuff) }
  /** The ball that holds it all, as three.js would find it, without a visit to every corner through a method. */
  private ball(): THREE.Sphere {
    const { pos } = this, end = this.n * 3; let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity, far = 0
    for (let i = 0; i < end; i += 3) { const x = pos[i], y = pos[i + 1], z = pos[i + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z }
    const x = (x0 + x1) / 2, y = (y0 + y1) / 2, z = (z0 + z1) / 2
    for (let i = 0; i < end; i += 3) far = Math.max(far, (pos[i] - x) ** 2 + (pos[i + 1] - y) ** 2 + (pos[i + 2] - z) ** 2)
    return new THREE.Sphere(new THREE.Vector3(x, y, z), Math.sqrt(far))
  }
  mesh(name: string): THREE.Mesh {
    const g = new THREE.BufferGeometry(), { n } = this, set = (k: string, list: Float32Array, size: number) => g.setAttribute(k, new THREE.BufferAttribute(list.slice(0, n * size), size)), ids = this.ids.subarray(0, this.m)
    set('position', this.pos, 3); set('normal', this.nor, 3); set('color', this.col, 3); set('finish', this.how, 2); g.setIndex(new THREE.BufferAttribute(n < 65536 ? new Uint16Array(ids) : new Uint32Array(ids), 1)); g.boundingSphere = this.ball()
    const m = new THREE.Mesh(g, finish('parked')); m.name = name; m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false
    return m
  }
}
