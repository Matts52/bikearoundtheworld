// What is sent to the graphics card, and when: copies that keep their slots (pool.ts, grove.ts), and new meshes drawn a few in a frame before the camera turns to them (firsts.ts).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three/webgpu'
import { Firsts, once } from '../src/render/firsts.ts'
import { type Item, Pool } from '../src/render/pool.ts'
import { Grove, planted, type Planted } from '../src/render/grove.ts'
import { rng } from '../src/geo/random.ts'

const box = () => new THREE.BoxGeometry(), paint = new THREE.MeshBasicNodeMaterial(), level = (fine: number) => ({ reach: 1, fine }) as never
/** What the graphics card would hold: takes only the ranges it is told of, as three.js does. */
class Card {
  private had = new Map<object, { version: number; data: Float32Array }>()
  read(a: THREE.BufferAttribute | THREE.InterleavedBuffer): Float32Array {
    const mine = this.had.get(a), array = a.array as Float32Array
    if (!mine) { const data = array.slice(); this.had.set(a, { version: a.version, data }); return data }
    if (mine.version !== a.version) { if (a.updateRanges.length) for (const { start, count } of a.updateRanges) mine.data.set(array.subarray(start, start + count), start); else mine.data.set(array); a.clearUpdateRanges(); mine.version = a.version }
    return mine.data
  }
}
test('a pool draws just the copies in reach, each with its own colour, however the rider goes and tiles come and go', () => {
  const c = rng(5), group = new THREE.Group(), pool = new Pool(group, [{ geometry: box(), material: paint, tinted: true }], { reach: 120, far: [{ geometry: box(), material: paint, tinted: true }] }), tiles = new Map<string, Item[]>(), card = new Card(); let id = 0, p: [number, number] = [0, 0], most = 0
  for (let step = 0; step < 400; step++) {
    p = [p[0] + c() * 24 - 8, p[1] + c() * 24 - 12]
    if (c() < 0.3) { const x = p[0] + c() * 300 - 150, y = p[1] + c() * 300 - 150, list = Array.from({ length: 1 + Math.floor(c() * 60) }, (): Item => { const q: [number, number] = [x + c() * 60, y + c() * 60]; return { p: q, m: new THREE.Matrix4().makeTranslation(q[0], ++id, q[1]), c: new THREE.Color().setRGB((id % 97) / 97, 0, 0) } }), key = `${Math.floor(c() * 30)}`; tiles.set(key, list); pool.put(key, list) }
    if (c() < 0.1 && tiles.size) { const key = [...tiles.keys()][Math.floor(c() * tiles.size)]; tiles.delete(key); pool.drop(key) }
    const fine = c() < 0.02 ? 20 : 60; pool.fill(p, level(fine))
    if (c() < 0.2) continue // two fillings before the next picture
    const want = { near: new Map<number, number>(), far: new Map<number, number>() }; for (const l of tiles.values()) for (const it of l) { const d = Math.hypot(it.p[0] - p[0], it.p[1] - p[1]); if (d <= 120) (d < fine ? want.near : want.far).set(it.m.elements[13], it.c!.r) }
    const { near, far } = pool as unknown as Record<'near' | 'far', { meshes: THREE.InstancedMesh[] }>
    for (const [k, d] of [['near', near], ['far', far]] as const) {
      const [m] = d.meshes; if (!m) { assert.equal(want[k].size, 0); continue }
      assert.equal(m.visible, m.count > 0); const at = card.read(m.instanceMatrix), hue = card.read(m.instanceColor!), got = new Map(Array.from({ length: m.count }, (_, i) => [at[i * 16 + 13], hue[i * 3]]))
      assert.equal(got.size, m.count, 'a copy is drawn twice'); assert.equal(m.count, want[k].size); for (const [n, r] of want[k]) assert.ok(Math.abs((got.get(n) ?? -1) - r) < 1e-6, `copy ${n}`); most = Math.max(most, m.count)
    }
  }
  assert.ok(most > 100, 'too few copies to prove anything')
})
test('a rider who goes 9 m has few copies sent, not all of them', () => {
  const pool = new Pool(new THREE.Group(), [{ geometry: box(), material: paint }], { reach: 300 })
  for (let t = 0; t < 40; t++) pool.put(`${t}`, Array.from({ length: 50 }, (_, i): Item => { const p: [number, number] = [t * 25 - 500 + (i % 10) * 2.5, Math.floor(i / 10) * 20 - 50]; return { p, m: new THREE.Matrix4().makeTranslation(p[0], 0, p[1]) } }))
  pool.fill([0, 0], level(60)); const m = (pool as unknown as { near: { meshes: THREE.InstancedMesh[] } }).near.meshes[0].instanceMatrix; m.clearUpdateRanges()
  pool.fill([9, 0], level(60)); const sent = m.updateRanges.reduce((n, r) => n + r.count / 16, 0); assert.ok(sent > 0 && sent < 200, `${sent} of 1200 copies sent`)
  const { version } = m; pool.fill([9, 0], level(60)); assert.equal(m.version, version, 'nothing changed, and yet something was sent')
})
test('the flat pictures of far trees are just those between the two distances', () => {
  const c = rng(9), group = new THREE.Group(), grove = new Grove(group, { near: 30, mid: 105, reach: 400, far: true }), tiles = new Map<string, Planted[]>(), card = new Card(), g = grove as unknown as { edge: { near: { value: number }; mid: { value: number }; reach: { value: number } }; away: { meshes: THREE.Mesh<THREE.InstancedBufferGeometry>[]; buffer: THREE.InstancedInterleavedBuffer } }; let id = 0, most = 0
  const tree = (x: number, y: number) => planted({ form: 'round' as never, look: 0, p: [x, y], foot: ++id, wide: 4, high: 6, clear: 2, r: 0.2, turn: 0, lean: [0, 0], gone: 0, bare: 0, green: new THREE.Color(), turned: new THREE.Color() })
  let p: [number, number] = [0, 0]
  for (let step = 0; step < 60; step++) {
    p = [p[0] + 9, p[1] + c() * 10 - 5]; const key = `${step % 25}`, x = p[0] + c() * 800 - 400, y = p[1] + c() * 800 - 400, list = Array.from({ length: 40 }, () => tree(x + c() * 80, y + c() * 80)).filter((s) => Math.hypot(s.p[0] - p[0], s.p[1] - p[1]) > 170) // near ones would have to be grown, which this is not about
    if (list.length) { tiles.set(key, list); grove.put(key, list) } else { tiles.delete(key); grove.drop(key) }
    if (step % 7 === 3) { const k = [...tiles.keys()][0]; tiles.delete(k); grove.drop(k) }
    for (const [k, l] of [...tiles]) if (l.some((s) => Math.hypot(s.p[0] - p[0], s.p[1] - p[1]) < 140)) { tiles.delete(k); grove.drop(k) }
    grove.fill(p, level(90)); const want = new Set<number>(), box = (l: Planted[]) => [Math.min(...l.map((s) => s.p[0])), Math.min(...l.map((s) => s.p[1])), Math.max(...l.map((s) => s.p[0])), Math.max(...l.map((s) => s.p[1]))]
    for (const l of tiles.values()) { const [w, s, e, n] = box(l); if (Math.hypot(Math.max(w - p[0], 0, p[0] - e), Math.max(s - p[1], 0, p[1] - n)) > g.edge.reach.value) continue; for (const t of l) { const d = Math.hypot(t.p[0] - p[0], t.p[1] - p[1]); if (d < g.edge.reach.value + 13) want.add(t.own[1]) } }
    const [m] = g.away.meshes; if (!m) { assert.equal(want.size, 0); continue }
    const data = card.read(g.away.buffer), n = m.geometry.instanceCount, got = new Set(Array.from({ length: n }, (_, i) => data[i * 20 + 1])); assert.equal(got.size, n); assert.deepEqual([...got].sort((a, b) => a - b), [...want].sort((a, b) => a - b)); most = Math.max(most, n)
  }
  assert.ok(most > 200, 'too few trees to prove anything')
})

/** A camera that looks away from all of it, and one that has it in view. */
const away = new THREE.PerspectiveCamera(60, 1, 1, 100), at = new THREE.PerspectiveCamera(60, 1, 1, 100); away.position.z = -50; at.position.z = 50
const scene = () => { const root = new THREE.Scene(), card = new Set<object>(), firsts = new Firsts(root, (l) => card.has(l)), group = new THREE.Group(); root.add(group); firsts.watch(group); return { root, firsts, group, draw: (...all: THREE.Mesh[]) => { for (const m of all) if (m.visible && !m.frustumCulled) for (const a of [...Object.values(m.geometry.attributes), m.geometry.index!]) if (a) card.add((a as THREE.InterleavedBufferAttribute).data ?? a) } } }
type Scene = ReturnType<typeof scene>
/** Draws a frame and says which meshes went whatever the camera sees. */
const frame = ({ firsts: f, draw }: Pick<Scene, 'firsts' | 'draw'>, all: THREE.Mesh[], last = 0) => { f.before(away, last); draw(...all); const out = all.filter((m) => m.visible && !m.frustumCulled); f.after(); return out }
test('new meshes are drawn a few in a frame, each once, and are culled again after', () => {
  const s = scene(), { firsts, group } = s, all = Array.from({ length: 30 }, () => new THREE.Mesh(box(), paint)); for (const m of all) group.add(m)
  const seen: THREE.Mesh[] = []; let frames = 0; while (firsts.left && frames < 100) { const now = frame(s, all); assert.ok(now.length > 0 && now.length <= 4); seen.push(...now); frames++ }
  assert.equal(seen.length, 30); assert.equal(new Set(seen).size, 30); assert.ok(all.every((m) => m.frustumCulled))
})
test('what is hidden waits for its turn, what is taken down is forgotten, and two new materials never share a frame', () => {
  const s = scene(), { firsts, group } = s, hidden = new THREE.Mesh(box(), paint), gone = new THREE.Mesh(box(), paint), a = new THREE.Mesh(box(), new THREE.MeshBasicNodeMaterial()), b = new THREE.Mesh(box(), new THREE.MeshBasicNodeMaterial()), all = [hidden, gone, a, b]
  hidden.visible = false; group.add(...all); group.remove(gone)
  assert.deepEqual(frame(s, all), [a]); assert.deepEqual(frame(s, all), [b]); assert.deepEqual(frame(s, all), []); assert.equal(firsts.left, 1)
  hidden.visible = true; assert.deepEqual(frame(s, all), [hidden]); assert.equal(firsts.left, 0)
})
test('script lets go of the numbers of a shape only once it was drawn, and what three.js still asks stays true', () => {
  const s = scene(), { group } = s, g = once(box()), m = new THREE.Mesh(g, paint), shared = new THREE.Mesh(box(), paint), { count } = g.attributes.position, corners = g.index!.count; m.visible = false; group.add(m, shared); frame(s, [m])
  assert.ok(g.attributes.position.array.length > 0, 'let go before it was drawn'); m.visible = true; frame(s, [m])
  assert.equal(g.attributes.position.array.length, 0); assert.ok(g.attributes.position.array instanceof Float32Array && g.index!.array instanceof Uint16Array); assert.equal(g.attributes.position.count, count); assert.equal(g.index!.count, corners); assert.ok(g.boundingSphere!.radius > 0); assert.ok(shared.geometry.attributes.position.array.length > 0)
})
test('a list of copies that never held any is drawn once with none to see, and one in use is left alone', () => {
  const list = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); g.instanceCount = 0; const m = new THREE.Mesh(g, paint); m.frustumCulled = false; m.visible = false; return m }, s = scene(), { firsts, group } = s, idle = list(), used = list(); group.add(idle, used)
  used.visible = true; used.geometry.instanceCount = 7; firsts.before(away); assert.deepEqual([idle.visible, idle.geometry.instanceCount, used.geometry.instanceCount], [true, 1, 7]); s.draw(idle, used); firsts.after(); assert.deepEqual([idle.visible, idle.geometry.instanceCount, used.visible, used.geometry.instanceCount], [false, 0, true, 7]); assert.equal(firsts.left, 0)
})
test('copies that are culled like any mesh stay in sight after their first frame', () => {
  const s = scene(), { group } = s, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); g.instanceCount = 5; const m = new THREE.Mesh(g, paint); group.add(m); frame(s, [m]); assert.ok(m.visible && m.frustumCulled); assert.equal(g.instanceCount, 5)
})
test('what is in view goes at once, beside the few that are not, and after a heavy frame only one of those goes', () => {
  const s = scene(), { firsts, group } = s, all = Array.from({ length: 12 }, () => new THREE.Mesh(box(), paint)); for (const m of all.slice(6)) { m.position.z = 200; m.updateMatrix() } group.add(...all)
  firsts.before(at, 20); s.draw(...all); assert.deepEqual(all.map((m) => !m.frustumCulled), all.map((_, i) => i < 7)); firsts.after(); assert.equal(firsts.left, 5); assert.equal(frame(s, all, 20).length, 1)
})
test('a mesh out of sight casts no shadow in its first frame unless its material is new, and does after', () => {
  const s = scene(), { firsts, group } = s, a = new THREE.Mesh(box(), new THREE.MeshBasicNodeMaterial()), b = new THREE.Mesh(box(), a.material); a.castShadow = b.castShadow = true; group.add(a, b)
  firsts.before(away); assert.deepEqual([a.frustumCulled, a.castShadow], [false, true]); s.draw(a); firsts.after(); firsts.before(away); assert.deepEqual([b.frustumCulled, b.castShadow], [false, false]); s.draw(b); firsts.after(); assert.ok(a.castShadow && b.castShadow && b.frustumCulled)
})
test('a frame that was asked for and never drawn lets go of nothing, and the mesh has its turn again', () => {
  const s = scene(), { firsts, group } = s, g = once(box()), m = new THREE.Mesh(g, paint), size = g.attributes.position.array.length; group.add(m)
  firsts.before(away); firsts.after(); assert.equal(g.attributes.position.array.length, size, 'let go, and the card has nothing'); assert.equal(firsts.left, 1); assert.ok(m.frustumCulled)
  frame(s, [m]); assert.equal(g.attributes.position.array.length, 0); assert.equal(firsts.left, 0)
})
test('a mesh that the renderer never draws does not wait for ever', () => {
  const { firsts, group } = scene(); group.add(new THREE.Mesh(box(), paint)); let n = 0; while (firsts.left && n < 100) { firsts.before(away); firsts.after(); n++ } assert.ok(n > 1 && n < 20)
})
test('a shadow that lies on the street already stays there while its mesh has its turn', () => {
  const s = scene(), { firsts, group } = s, a = new THREE.Mesh(box(), paint), b = new THREE.Mesh(box(), paint); b.castShadow = true; group.add(a); frame(s, [a]); group.add(b)
  b.frustumCulled = false; s.draw(b); b.frustumCulled = true // a ring of shadows drew it, out of the camera's sight
  firsts.before(away); assert.deepEqual([b.frustumCulled, b.castShadow], [false, true]); firsts.after()
})
test('a kind of tree whose numbers were let go of can still grow, and keeps its size for sorting', () => {
  const group = new THREE.Group(), s = scene(); s.group.add(group); const grove = new Grove(group, { near: 30, mid: 105, reach: 400, far: false })
  const trees = (n: number) => Array.from({ length: n }, (_, i) => planted({ form: 'round' as never, look: 0, p: [i % 10, Math.floor(i / 10)], foot: 0, wide: 4, high: 6, clear: 2, r: 0.2, turn: 0, lean: [0, 0], gone: 0, bare: 0, green: new THREE.Color(), turned: new THREE.Color() }))
  const meshes = () => group.children as THREE.Mesh<THREE.InstancedBufferGeometry>[]
  grove.put('a', trees(5)); grove.fill([300, 0], level(90)); grove.fill([150, 0], level(90)); grove.fill([145, 0], level(90)); s.firsts.add(group); for (let i = 0; i < 20; i++) frame(s, meshes()) // made ahead, at no size
  assert.ok(meshes().some((m) => m.geometry.attributes.arm && m.geometry.attributes.position.array.length === 0), 'nothing was let go of, so this proves nothing')
  grove.put('b', trees(100)); grove.fill([0, 0], level(90)); const grown = meshes().filter((m) => m.geometry.instanceCount >= 100); assert.ok(grown.length > 0); for (const m of grown) assert.ok(m.geometry.boundingSphere!.radius > 0)
})
test('a list of a shape that no program has asked for stays with script', () => {
  const root = new THREE.Scene(), g = once(box()), firsts = new Firsts(root, (l) => l === g.attributes.position), m = new THREE.Mesh(g, paint); root.add(m); firsts.add(m); firsts.before(away); firsts.after()
  assert.equal(g.attributes.position.array.length, 0); assert.ok(g.attributes.uv.array.length > 0 && g.index!.array.length > 0)
})
