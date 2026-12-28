import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three/webgpu'
import { FORM_NAMES, FORMS, grow } from '../src/render/grow.ts'
import { planted } from '../src/render/grove.ts'
import { SEASONS } from '../src/render/season.ts'
import { MODEL, turnOf } from '../src/render/street-trees.ts'
import { isPalm, kerbsBy, reachOver, sampleTree, streetTrees, type Tree, STREET_KINDS, treeKind } from '../src/world/street-trees.ts'
import { everything, load, newYork, paved, saskatoon, skip } from './load.ts'

test('the city\'s names sort into kinds, whatever their spelling, and stumps are no trees', () => {
  const cases: [string, string][] = [
    ['Lophostemon confertus :: Brisbane Box', 'box'], ['Platanus x hispanica :: Sycamore, London Plane', 'sycamore'], ['patanus racemosa :: ', 'sycamore'], ['Prunus cerasifera :: Cherry Plum', 'plum'],
    ["Prunus serrulata 'Kwanzan' :: Kwanzan Flowering Cherry", 'cherry'], ['Prunus caroliniana :: Cherry Laurel', 'evergreen'], ['Phoenix canariensis :: Canary Island Date Palm', 'feather'], ['Cordyline australis :: Dracena Palm', 'fan'],
    ['Corymbia ficifolia :: Red Flowering Gum', 'red'], ['Corymbia citriodora :: Lemon Scented Gum', 'gum'], ['Acacia melanoxylon :: Blackwood Acacia', 'box'], ['Acacia stenophylla :: Shoestring Acacia', 'weeping'], ["Acacia baileyana :: Bailey's Acacia", 'olive'],
    ['Quercus agrifolia :: Coast Live Oak', 'fig'], ['Quercus shumardii :: Shumard Oak', 'oak'], ['Ficus carica :: Edible Fig', 'plain'], ['Stump (use Grinder) :: ', 'none'], ['Planting site :: Planting Site', 'none'], ['Paved Over :: ', 'none'],
    ['Tree(s) ::', 'unnamed'], ['', 'unnamed'], ['Something new :: Never seen', 'plain'],
  ]
  for (const [name, kind] of cases) assert.equal(treeKind(name), kind, name)
})
test('two trees of one kind and one trunk differ in height and in width, and the same tree is always the same', () => {
  for (const kind of STREET_KINDS) {
    const some = Array.from({ length: 200 }, (_, i) => sampleTree([i * 7.3, i * 3.1], kind, 14)), spread = (f: (t: Tree) => number) => { const l = some.map(f); return Math.max(...l) / Math.min(...l) }
    assert.ok(spread((t) => t.h) > 1.2, `${kind} height ${spread((t) => t.h)}`); assert.ok(spread((t) => t.w) > 1.2, `${kind} width ${spread((t) => t.w)}`)
    const mean = (f: (t: Tree) => number) => some.reduce((a, t) => a + f(t), 0) / some.length, h = mean((t) => t.h), w = mean((t) => t.w), sd = (f: (t: Tree) => number, m: number) => Math.sqrt(mean((t) => (f(t) - m) ** 2))
    assert.ok(Math.abs(mean((t) => (t.h - h) * (t.w - w)) / (sd((t) => t.h, h) * sd((t) => t.w, w))) < 0.25, `${kind}: height and width move together`)
    assert.deepEqual(sampleTree([3, 4], kind, 14), sampleTree([3, 4], kind, 14))
    if (!isPalm(kind)) assert.ok(sampleTree([3, 4], kind, 20).h > sampleTree([3, 4], kind, 4).h * 1.3, `${kind} does not grow`)
  }
})
test('every kind has a model that fills its own outline, whole, and cheap enough', () => {
  for (const name of FORM_NAMES) {
    const t = grow(name), f = FORMS[name]
    for (const [level, most] of [['near', 17000], ['mid', 2000]] as const) for (const g of [t[level].wood, t[level].leaves]) {
      assert.ok(g.ids.length / 3 <= most, `${name} ${level}: ${g.ids.length / 3} triangles`)
      for (const a of [g.at, g.arm, g.face, g.uv, g.more]) assert.ok(a.every(Number.isFinite), `${name} ${level}: a broken corner`)
      assert.ok(g.ids.every((i) => i < g.at.length / 3), `${name} ${level}: a corner that is not there`)
    }
    if (f.many < 400) continue
    const { at, arm } = t.near.leaves; let out = 0, top = 0
    for (let i = 0; i < at.length; i += 3) { out = Math.max(out, Math.hypot(at[i] * (f.wide / 2) + arm[i], at[i + 2] * (f.wide / 2) + arm[i + 2]) / (f.wide / 2)); top = Math.max(top, at[i + 1] + arm[i + 1] / f.high) }
    assert.ok(out > 0.85 && out < 1.25, `${name}: ${out} times its width`); assert.ok(top > 0.85 && top < 1.1, `${name}: ${top} times its height`)
  }
  assert.deepEqual(grow('plane').near.leaves.at, grow('plane').near.leaves.at)
})
test('every kind has a model and a season in every city', () => {
  for (const kind of STREET_KINDS) { assert.ok(MODEL[kind] in FORMS, kind); for (const s of Object.values(SEASONS)) { const t = turnOf(s, kind); assert.ok(t.turned.length && t.gone[0] <= t.gone[1] && t.bare[1] <= 1, kind) } }
})
test('a tree is drawn as wide, as high and as thick as its record says', () => {
  const { own } = planted({ form: 'elm', look: 0, p: [10, 20], foot: 30, wide: 8, high: 9, clear: 3, r: 0.25, turn: 1, lean: [0, 0], gone: 0.5, bare: 0.1, green: new THREE.Color(), turned: new THREE.Color() })
  assert.deepEqual([...own.slice(0, 8)], [10, 30, -20, 1, 4, 9, 3, 0.25]); assert.equal(own.length, 20)
})
test('in the city: every tree has a kind, and none hangs too low or too far over the road', { skip }, () => {
  const city = load(), trees = streetTrees(city, everything().trees), low: string[] = []
  assert.ok(city.data.species.every((s) => treeKind(s) !== 'none'), 'a stump got through')
  assert.equal(new Set(trees.map((t) => t.kind)).size, STREET_KINDS.length)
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
})
test('in Saskatoon: heights are the survey\'s, only assumed kinds stand for nameless trees, and no tree reaches too far over the road', { skip: saskatoon.skip }, () => {
  const city = saskatoon.load(), rows = saskatoon.everything().trees, trees = streetTrees(city, rows)
  assert.equal(city.data.treeHeights, true); assert.ok(trees.every((t) => ['elm', 'ash', 'maple', 'linden', 'spruce', 'narrow'].includes(t.kind)))
  let lowered = 0, wide = 0
  trees.forEach((t, i) => {
    const h = rows[i][2]
    assert.ok([t.h, t.w, t.clear, t.trunk, t.r].every((v) => Number.isFinite(v) && v > 0) && t.h > t.clear && t.trunk > t.clear && t.trunk < t.h, JSON.stringify(t))
    if (t.h < h - 0.01) lowered++
    for (const k of kerbsBy(city, t.p).kerbs) if (t.w > 1.2 && t.w / 2 - k.gap > reachOver(t, k) + 1e-6) wide++
  })
  assert.equal(wide, 0); assert.ok(lowered / trees.length < 0.1, `${lowered} of ${trees.length} trees drawn lower than measured`)
})
for (const [name, pack] of [['San Francisco', { load, skip, paved, everything }], ['Saskatoon', saskatoon], ['New York', newYork]] as const) test(`in ${name}: no tree stands on a street, a path or a track, nor in the middle of a junction`, { skip: pack.skip }, () => {
  const city = pack.load(), pavement = pack.paved(), bad: string[] = []
  for (const t of streetTrees(city, pack.everything().trees)) {
    // Asked of the lane graph too, so that a slip in the pavement would show.
    const s = pavement.at(...t.p), on = [...city.graph.around(t.p, 0)].find((e) => e.src.kind !== 'freeway' && !city.ground.decks.has(e.id) && e.line.nearest(t.p).d < e.section.left)
    if (on || s.road < 0.25 || s.open) bad.push(`${t.p} on ${on?.src.name || 'a road'}`)
  }
  assert.deepEqual(bad, [])
})
