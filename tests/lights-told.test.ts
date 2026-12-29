// The light on the screen is the one that the rider goes towards, and no other (BUG-15, part 2).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Game } from '../src/app/game.ts'
import { Store } from '../src/app/save.ts'
import { REST } from '../src/sim/bike.ts'
import { noLight } from '../src/world/mouths.ts'
import { pack } from './load.ts'

for (const id of ['sf-wiggle', 'saskatoon'] as const) test(`${id}: a light is told on its street and its sidewalk, not from beside it, nor to who crosses`, { skip: pack(id).skip }, () => {
  Object.assign(globalThis, { window: { addEventListener() {} } })
  const own = pack(id), g = new Game(own.load(), new Store({ getItem: () => null, setItem() {} } as unknown as Storage), 1, own.tile), { graph } = g.city
  g.view = { setLabels() {} } as unknown as Game['view']; g.nearby.ready = () => true; g.nearby.update = () => {}
  let on = 0, off = 0, over = 0
  for (const e of graph.edges.filter((e) => e.src.kind === 'street' && !e.inner && !e.src.bridge && e.line.length > 90).filter((_, i) => i % (id === 'saskatoon' ? 3 : 40) === 0)) {
    const ap = graph.approachOf(e.id, 1), j = ap && graph.junctions[ap.junction]; if (ap?.control !== 'signal' || !j || j.approaches.length < 3 || noLight(graph, ap)) continue
    const s = e.line.length - e.trimB - 30, wide = Math.max(e.section.left + e.section.sidewalkL, e.section.right + e.section.sidewalkR)
    const told = (side: number, turn = 0) => { const q = e.line.place(s, side); g.bike.p = [...q.p]; g.bike.heading = q.heading + turn; g.bike.v = 0; g.bike.z = g.city.ground.on(e.id, q.p); for (let i = 0; i < 6; i++) g.step(REST); return g.on?.edge === e ? !!g.hud.signal : null }
    if (told(-1) === true) on++
    const beside = told(-(wide + 4)); if (beside !== null) { off++; assert.equal(beside, false, `${e.src.name}: told from the grass`) }
    const across = told(-1, Math.PI / 2); if (across !== null) { over++; assert.equal(across, false, `${e.src.name}: told to who crosses`) }
  }
  assert.ok(on > 5 && over > 5 && off > 2, `${on} told, ${over} crossing, ${off} beside`)
})
