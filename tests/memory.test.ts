// BUG-17: three.js keeps a record of every mesh it has drawn, and with it all the mesh's arrays, until the mesh or its material is disposed. Freeing the shape is not enough. So whatever leaves the scene during a ride has to say so.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three/webgpu'
import { Land } from '../src/render/land.ts'
import { Slabs } from '../src/render/pavement.ts'
import { Pool } from '../src/render/pool.ts'
import { View } from '../src/render/view.ts'
import { load, skip, tile } from './load.ts'

/** Watches the meshes of a group: those that left it, and whether the renderer was told and the shape freed. */
function watch(group: THREE.Object3D) {
  const seen = new Map<THREE.Mesh, { told: boolean; freed: boolean }>()
  return {
    look() { for (const m of group.children as THREE.Mesh[]) if (!seen.has(m)) { const s = { told: false, freed: false }; seen.set(m, s); m.addEventListener('dispose' as never, () => { s.told = true }); m.geometry.addEventListener('dispose', () => { s.freed = true }) } },
    gone() { return [...seen].filter(([m]) => m.parent !== group).map(([, s]) => s) },
    here() { return [...seen].filter(([m]) => m.parent === group).map(([, s]) => s) },
  }
}
const check = (w: ReturnType<typeof watch>, least: number, what: string, shapes = true) => {
  const gone = w.gone(); assert.ok(gone.length >= least, `only ${gone.length} ${what} left the scene`)
  assert.equal(gone.filter((s) => !s.told).length, 0, `the renderer still holds ${what}`); if (shapes) assert.equal(gone.filter((s) => !s.freed).length, 0, `the shapes of ${what} are still held`)
  assert.ok(w.here().every((s) => !s.told), `${what} still in the scene are disposed`)
}

test('BUG-17: a sidewalk that is left behind, or built again, is forgotten by the renderer', { skip }, () => {
  const slabs = new Slabs(load()), w = watch(slabs.group), at = (x: number, most: number) => { slabs.update(x, 0, () => slabs.group.children.length >= most); w.look() }
  for (const k of ['-1,-1', '-1,0', '0,-1', '0,0']) slabs.open(k, tile(k))
  at(0, 8); assert.equal(slabs.group.children.length, 8)
  slabs.open('0,0', tile('0,0')); w.look(); assert.ok(w.gone().length > 0, 'nothing was taken down to be built again'); at(0, 8)
  at(450, 1); check(w, 8, 'sidewalks')
})
test('BUG-17: everything on a tile that is taken down is forgotten, and shapes that others share stay', () => {
  const tileGroup = new THREE.Group(), scene = new THREE.Scene(), shared = new THREE.BoxGeometry(), paint = new THREE.MeshBasicNodeMaterial(); shared.userData.shared = true; let freed = false; shared.addEventListener('dispose', () => { freed = true })
  tileGroup.add(new THREE.Mesh(new THREE.BoxGeometry(), paint), new THREE.InstancedMesh(new THREE.BoxGeometry(), paint, 3), new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicNodeMaterial())); const own = watch(tileGroup); own.look()
  const parked = new THREE.InstancedMesh(shared, paint, 2); tileGroup.add(parked); let told = false; parked.addEventListener('dispose' as never, () => { told = true })
  const drop = { drop() {}, close() {}, delete() {} }, view = Object.assign(Object.create(View.prototype) as object, { work: new Map(), tiles: new Map([['0,0', { group: tileGroup }]]), scene, land: drop, slabs: drop, trims: drop, bounce: drop, signals: drop, still: drop, skyline: null }) as unknown as { raze(key: string): void }; scene.add(tileGroup)
  view.raze('0,0'); assert.equal(tileGroup.parent, null); for (const s of own.here()) assert.ok(s.told && s.freed); assert.ok(told && !freed)
})
test('BUG-17: a pool that grows forgets its smaller meshes', () => {
  const group = new THREE.Group(), pool = new Pool(group, [{ geometry: new THREE.BoxGeometry(), material: new THREE.MeshBasicNodeMaterial() }], { reach: 100 }), w = watch(group), level = { reach: 1, detail: 1, fine: 60 } as never
  for (const [i, n] of [10, 100, 400].entries()) { pool.put(`${i}`, Array.from({ length: n }, (_, k) => ({ p: [k % 20, 0] as [number, number], m: new THREE.Matrix4() }))); pool.fill([0, 0], level); w.look() }
  check(w, 2, 'pool meshes', false)
})
test('BUG-17: painted ground that is left behind is forgotten, with its picture', { skip }, () => {
  const before = (globalThis as { document?: unknown }).document; Object.assign(globalThis, { document: { createElement: () => ({ getContext: () => ({}) }) } })
  try {
    const land = new Land(load(), 1); Object.assign(land.painter, { paint() {} }); const w = watch(land.group)
    for (let x = -600; x <= 1500; x += 150) { while (land.update(x, 0, 50)) w.look(); w.look() }
    check(w, 40, 'pieces of ground')
  } finally { Object.assign(globalThis, { document: before }) }
})
