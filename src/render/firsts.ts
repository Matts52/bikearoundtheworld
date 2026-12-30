// First sight, ahead of time. three.js sends a shape and its pictures to the graphics card, and makes its records of a mesh, when it first draws it. What was put up beside and behind the rider
// would all go in the one frame in which the camera turns to it: 37 meshes at a corner of the Wiggle, 20 ms (research 17). So a few new meshes are drawn in each frame wherever the camera looks.
// The same goes for programs. What comes after the start has rehearsed them, as cars and cyclists do, is drawn once as a copy of no size.
import * as THREE from 'three/webgpu'

// What is in view is drawn in any case, and costs nothing here. Only what is out of sight is limited.
/** The most in one frame of what is out of sight: meshes, more when many wait, and bytes of shapes, though one always goes; and never a second one whose material is new. */
const MESHES = 2, MOST = 4, MANY = 60, BYTES = 1.2e6, /** Milliseconds of script in the last frame from which only one goes. */ BUSY = 11
const lists = (g: THREE.BufferGeometry) => { const l = new Set<{ array: THREE.TypedArray }>(); for (const a of Object.values(g.attributes)) l.add((a as THREE.InterleavedBufferAttribute).data ?? a as THREE.BufferAttribute); if (g.index) l.add(g.index); return l }
const weigh = (g: THREE.BufferGeometry) => { let n = 0; for (const a of lists(g)) n += a.array.byteLength; return n }

/** Says that nobody reads or changes the numbers of a shape again once the graphics card has them, so that script lets go of them. Not for shapes that share a list with others: the card forgets a shared list with the first of them. */
export function once<G extends THREE.BufferGeometry>(g: G): G { if (!g.boundingSphere) g.computeBoundingSphere(); g.userData.once = true; return g }
/** three.js asks a list that it has sent only for its kind and its count, and the count is kept apart. What belongs to copies changes, and stays. */
const empty = (g: THREE.BufferGeometry, sent: Sent) => { for (const a of lists(g)) if (sent(a) && !(a as Partial<THREE.InstancedInterleavedBuffer & THREE.InstancedBufferAttribute>).meshPerAttribute) a.array = new (a.array.constructor as new (n: number) => THREE.TypedArray)(0); g.userData.once = false }

/** Whether the graphics card has a list. A frame can be asked for and not drawn: three.js draws the scene once for each turn of the screen, and a second picture in the same turn only copies the first. */
export type Sent = (list: object) => boolean
export const sentBy = (renderer: THREE.WebGPURenderer): Sent => { const b = renderer.backend as unknown as { has: (o: object) => boolean; get: (o: object) => { buffer?: unknown; bufferGPU?: unknown } }; return (l) => b.has(l) && !!(b.get(l).buffer ?? b.get(l).bufferGPU) }
/** Frames after which a mesh that the renderer never draws is given up. */
const TRIES = 8

/** A list of copies that has never held any. Its numbers are all 0, and so is the size of a copy. */
const idle = (m: THREE.Mesh) => !m.visible && (m.geometry as THREE.InstancedBufferGeometry).isInstancedBufferGeometry === true && (m.geometry as THREE.InstancedBufferGeometry).instanceCount === 0

export class Firsts {
  private waiting: THREE.Mesh[] = []
  private drawn: THREE.Mesh[] = []; private shaded: THREE.Mesh[] = []; private shown: THREE.Mesh<THREE.InstancedBufferGeometry>[] = []
  private met = new WeakSet<object>(); private known = new WeakSet<THREE.Object3D>(); private round = new WeakMap<THREE.Object3D, THREE.Sphere>()
  private frustum = new THREE.Frustum(); private view = new THREE.Matrix4()
  private root: THREE.Object3D
  private sent: Sent; private tries = new WeakMap<THREE.Object3D, number>()
  constructor(root: THREE.Object3D, sent: Sent) { this.root = root; this.sent = sent }
  /** It has been drawn, in the picture or in a ring of shadows. */
  private has(m: THREE.Mesh) { for (const l of lists(m.geometry)) if (this.sent(l)) return true; return false }
  /** Takes note of everything in a group that was just put up. */
  add(o: THREE.Object3D) { o.traverse((m) => { if ((m as THREE.Mesh).geometry && !this.known.has(m) && (m.frustumCulled || idle(m as THREE.Mesh))) { this.known.add(m); this.waiting.push(m as THREE.Mesh) } }) }
  /** The same for all that is ever put into a group. */
  watch(group: THREE.Object3D) { this.add(group); group.addEventListener('childadded', ({ child }) => this.add(child)) }
  /** How many have not been drawn yet. */
  get left() { return this.waiting.length }
  /** 1 when all above it are shown too, 0 when not, -1 when it was taken down. */
  private stands(from: THREE.Object3D | null): number { let shown = 1; for (let o = from; o; o = o.parent) { if (o === this.root) return shown; if (!o.visible) shown = 0 } return -1 }
  /** Whether the camera sees it. Being wrong at the edge does no harm: what is taken here is drawn, whatever the renderer thinks. */
  private sees(m: THREE.Mesh) {
    let b = this.round.get(m); if (!b) { if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere(); m.updateWorldMatrix(true, false); b = m.geometry.boundingSphere!.clone().applyMatrix4(m.matrixWorld); this.round.set(m, b) }
    return this.frustum.intersectsSphere(b)
  }
  /** Call just before the frame is drawn, with the milliseconds of script that the last one took. What is hidden waits until it is shown. */
  before(camera: THREE.Camera, last = 0) {
    if (!this.waiting.length) return
    camera.updateMatrixWorld(); this.frustum.setFromProjectionMatrix(this.view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem, camera.reversedDepth)
    const most = last > BUSY ? 1 : Math.min(MOST, MESHES + Math.floor(this.waiting.length / MANY)); let bytes = 0, kept = 0, some = 0, full = false
    for (const m of this.waiting) {
      const copies = !m.frustumCulled
      // In use by now: it was drawn with what it holds, and what it held must not be shown again.
      if (copies && !idle(m)) continue
      const stands = this.stands(copies ? m.parent : m); if (stands < 0) continue
      if (stands && !copies && this.sees(m)) { this.met.add(m.material); m.frustumCulled = false; this.drawn.push(m); continue }
      const n = stands ? weigh(m.geometry) : 0, fresh: boolean = stands > 0 && !this.met.has(m.material)
      if (!stands || full || (some && (fresh || bytes + n > BYTES))) { this.waiting[kept++] = m; continue }
      bytes += n; this.met.add(m.material); some++; full = fresh || some >= most
      if (copies) { const l = m as THREE.Mesh<THREE.InstancedBufferGeometry>; l.visible = true; l.geometry.instanceCount = 1; this.shown.push(l) } else {
        m.frustumCulled = false; this.drawn.push(m)
        // Only in the picture, not in each ring of shadows as well: those follow the rider, not the camera, and meet it in their own time. A new material still needs its program for them, and a mesh that a ring has drawn already must not lose its shadow.
        if (!fresh && m.castShadow && !this.has(m)) { m.castShadow = false; this.shaded.push(m) }
      }
    }
    this.waiting.length = kept
  }
  /** Call just after. */
  after() {
    // What was not drawn after all waits for its next turn, and script keeps its numbers.
    const done = (m: THREE.Mesh) => { if (this.has(m)) { if (m.geometry.userData.once) empty(m.geometry, this.sent); return } const n = (this.tries.get(m) ?? 0) + 1; this.tries.set(m, n); if (n < TRIES) this.waiting.push(m) }
    for (const m of this.drawn) { m.frustumCulled = true; done(m) }
    for (const m of this.shown) { m.visible = false; m.geometry.instanceCount = 0; done(m) }
    for (const m of this.shaded) m.castShadow = true
    this.drawn.length = this.shown.length = this.shaded.length = 0
  }
}
