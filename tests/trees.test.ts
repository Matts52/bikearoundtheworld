import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three/webgpu'
import { crownModels, MOST, MOST_TRUNKS, NEAR, BACK, placed, trunkModels } from '../src/render/trees.ts'
import { Grid } from '../src/geo/polyline.ts'
import { isPalm, kerbsBy, parkTrees, reachOver, sampleTree, streetTrees, type Tree, TREE_KINDS, treeKind } from '../src/world/trees.ts'
import { load, skip } from './load.ts'

test('the city\'s names sort into kinds, whatever their spelling, and stumps are no trees', () => {
  const cases: [string, string][] = [
    ['Lophostemon confertus :: Brisbane Box', 'box'], ['Platanus x hispanica :: Sycamore, London Plane', 'sycamore'], ['patanus racemosa :: ', 'sycamore'], ['Prunus cerasifera :: Cherry Plum', 'plum'],
    ["Prunus serrulata 'Kwanzan' :: Kwanzan Flowering Cherry", 'cherry'], ['Prunus caroliniana :: Cherry Laurel', 'evergreen'], ['Phoenix canariensis :: Canary Island Date Palm', 'feather'], ['Cordyline australis :: Dracena Palm', 'fan'],
    ['Corymbia ficifolia :: Red Flowering Gum', 'red'], ['Corymbia citriodora :: Lemon Scented Gum', 'gum'], ['Acacia melanoxylon :: Blackwood Acacia', 'box'], ['Acacia stenophylla :: Shoestring Acacia', 'weeping'], ["Acacia baileyana :: Bailey's Acacia", 'olive'],
    ['Quercus agrifolia :: Coast Live Oak', 'fig'], ['Quercus shumardii :: Shumard Oak', 'elm'], ['Ficus carica :: Edible Fig', 'plain'], ['Stump (use Grinder) :: ', 'none'], ['Planting site :: Planting Site', 'none'], ['Paved Over :: ', 'none'],
    ['Tree(s) ::', 'unnamed'], ['', 'unnamed'], ['Something new :: Never seen', 'plain'],
  ]
  for (const [name, kind] of cases) assert.equal(treeKind(name), kind, name)
})
test('two trees of one kind and one trunk differ in height and in width, and the same tree is always the same', () => {
  for (const kind of TREE_KINDS) {
    const some = Array.from({ length: 200 }, (_, i) => sampleTree([i * 7.3, i * 3.1], kind, 14)), spread = (f: (t: Tree) => number) => { const l = some.map(f); return Math.max(...l) / Math.min(...l) }
    assert.ok(spread((t) => t.h) > 1.2, `${kind} height ${spread((t) => t.h)}`); assert.ok(spread((t) => t.w) > 1.2, `${kind} width ${spread((t) => t.w)}`)
    const mean = (f: (t: Tree) => number) => some.reduce((a, t) => a + f(t), 0) / some.length, h = mean((t) => t.h), w = mean((t) => t.w), sd = (f: (t: Tree) => number, m: number) => Math.sqrt(mean((t) => (f(t) - m) ** 2))
    assert.ok(Math.abs(mean((t) => (t.h - h) * (t.w - w)) / (sd((t) => t.h, h) * sd((t) => t.w, w))) < 0.25, `${kind}: height and width move together`)
    assert.deepEqual(sampleTree([3, 4], kind, 14), sampleTree([3, 4], kind, 14))
    if (!isPalm(kind)) assert.ok(sampleTree([3, 4], kind, 20).h > sampleTree([3, 4], kind, 4).h * 1.3, `${kind} does not grow`)
  }
})
test('models are one metre wide and tall, whole, and cheap enough', () => {
  const size = (g: THREE.BufferGeometry) => { const p = g.attributes.position; let r = 0, lo = 9, hi = -9; for (let i = 0; i < p.count; i++) { r = Math.max(r, Math.hypot(p.getX(i), p.getZ(i))); lo = Math.min(lo, p.getY(i)); hi = Math.max(hi, p.getY(i)) } return { r, lo, hi } }
  for (const m of crownModels()) for (const [level, g, most] of [['near', m.near, 750], ['far', m.far, 260]] as const) {
    const s = size(g), name = `${m.kind} ${m.look} ${level}`
    assert.ok(s.r <= 0.5 + (isPalm(m.kind) ? 0.03 : 1e-6) && s.r > 0.4, `${name}: half as wide as ${s.r}`); assert.ok(s.lo > -0.12 && s.hi < 1.06, `${name}: ${s.lo} to ${s.hi}`)
    if (!isPalm(m.kind)) assert.ok(Math.abs(s.lo) < 1e-6 && Math.abs(s.hi - 1) < 1e-6, name)
    assert.ok(g.attributes.position.count / 3 <= most, `${name}: ${g.attributes.position.count / 3} triangles`)
    for (const a of Object.values(g.attributes) as THREE.BufferAttribute[]) assert.ok((a.array as Float32Array).every(Number.isFinite), `${name}: a broken corner`)
  }
  for (const [k, m] of Object.entries(trunkModels())) assert.ok(m.near.attributes.position.count / 3 <= 120, k)
})
test('the crown sits on the ground it is given, as high as the tree says', () => {
  const t = { ...sampleTree([10, 20], 'elm', 18), lean: 0 }, { crown, trunk } = placed(t, 30), at = (m: THREE.Matrix4, y: number) => new THREE.Vector3(0, y, 0).applyMatrix4(m)
  assert.ok(at(crown, 1).distanceTo(new THREE.Vector3(10, 30 + t.h, -20)) < 1e-4); assert.ok(Math.abs(at(crown, 0).y - 30 - t.clear) < 1e-4); assert.ok(at(trunk, 0).y < 30 && at(trunk, 1).y > 30 + t.clear)
})
test('in the city: every tree has a kind, and none hangs too low or too far over the road', { skip }, () => {
  const city = load(), trees = streetTrees(city), low: string[] = []
  assert.ok(city.data.species.every((s) => treeKind(s) !== 'none'), 'a stump got through')
  assert.equal(new Set(trees.map((t) => t.kind)).size, TREE_KINDS.length)
  let wide = 0
  for (const t of trees) {
    assert.ok([t.h, t.w, t.clear, t.trunk, t.r].every((v) => Number.isFinite(v) && v > 0), JSON.stringify(t)); assert.ok(t.h > t.clear && t.trunk > t.clear && t.trunk < t.h, JSON.stringify(t))
    const { kerbs } = kerbsBy(city, t.p)
    for (const k of kerbs) if (t.w > 1.2 && t.w / 2 - k.gap > reachOver(t, k) + 1e-6) wide++
    if (!isPalm(t.kind) && kerbs.some((k) => k.stop) && t.clear < 3.2) low.push(`${t.kind} at ${t.p}`)
  }
  assert.ok(trees.every((t) => t.kind !== 'red' || t.look === 1 || !kerbsBy(city, t.p).kerbs.some((k) => k.watch)), 'red flowers near a signal')
  assert.equal(wide, 0); assert.deepEqual(low, [])
  // Dolores Street is known for the palms down its middle.
  const dolores = trees.filter((t) => t.kind === 'feather' || t.kind === 'fan').filter((t) => [...city.graph.around(t.p, 12)].some((e) => e.src.name === 'Dolores Street'))
  assert.ok(dolores.length > 60, `${dolores.length} palms on Dolores`)
  const parks = parkTrees(city)
  assert.ok(new Set(parks.map((t) => t.kind)).size >= 5); assert.ok(parks.every((t) => !isPalm(t.kind) && t.kind !== 'plum' && t.kind !== 'cherry' && t.clear >= 3 && t.assumed))
  // No place needs more full models of one kind than there is room for.
  const all = [...trees, ...parks], most = new Map<string, number>(), cell = 60, near = new Grid<Tree>(100)
  for (const t of all) near.add(t, t.p[0], t.p[1])
  for (const key of new Set(all.map((t) => `${Math.floor(t.p[0] / cell)},${Math.floor(t.p[1] / cell)}`))) {
    const [x, y] = key.split(',').map((v) => (Number(v) + 0.5) * cell), here = new Map<string, number>()
    for (const t of near.around([x, y], BACK + cell)) if (Math.hypot(t.p[0] - x, t.p[1] - y) < BACK + cell) for (const k of [`${t.kind} ${t.look}`, isPalm(t.kind) ? 'palm trunks' : t.stems ? 'stems' : t.kind === 'sycamore' ? 'patched' : 'trunks']) here.set(k, (here.get(k) ?? 0) + 1)
    for (const [k, n] of here) most.set(k, Math.max(most.get(k) ?? 0, n))
  }
  assert.ok(NEAR < BACK); for (const [k, n] of most) assert.ok(n <= (k.includes(' ') && k !== 'palm trunks' ? MOST : MOST_TRUNKS), `${k}: ${n}`)
})
