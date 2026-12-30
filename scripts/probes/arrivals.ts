// What is made around the rider in a second of riding, by kind? For BUG-58: tiles of houses and their meshes, ground pictures first and again, pool refills, sidewalks.
// Counts, so they hold on a busy machine. Usage: npm run build && node scripts/probes/arrivals.ts [--city new-york] [--speeds 6,11.4] [--metres 200] [--quality high]
import { flag, open, page as newPage } from './browser.ts'

const city = flag('city', 'sf-wiggle'), q = city === 'sf-wiggle' ? '' : `city=${city}&`, speeds = flag('speeds', '6,11.4').split(',').map(Number), metres = Number(flag('metres', '200'))
const { browser, base, close } = await open(), rows: Record<string, unknown>[] = []
for (const speed of speeds) {
  const { page, context, ready } = await newPage(browser, flag('quality', 'high'))
  await ready(`${base}?seed=1&${q}ride=wiggle`)
  await page.waitForFunction(() => { const g = (window as any).game; return !g.view.building && !g.nearby.coming.size }, undefined, { timeout: 30_000 }); await page.waitForTimeout(3000)
  await page.evaluate((speed) => {
    const w = window as any, g = w.game, v = g.view; v.pace.add = () => false; g.ridePilot(); const line = g.pilot.line; let was = performance.now(); w.gone = 5
    const p = (w.probe = { on: false, frames: 0, tiles: 0, meshes: [] as number[], triangles: 0, razed: 0, ground: {} as Record<string, number>, workerMs: [] as number[], fills: 0, copies: 0, shapes: 0, pictures: 0, most: 0, had: [0, 0], withNew: 0 })
    // Whose shapes reach the card: three.js sends a shape when it is first drawn, not when it is put in the scene.
    const owners: [string, any][] = [['ground', v.land.group], ['sidewalks', v.slabs.group], ['roofs and trimmings', v.trims.group], ['vehicles and cyclists', v.movers.group], ['people', v.walkers.group], ['trees and street things', v.still.group], ['the rider', v.rider.group], ['the far city', v.far?.group ?? v.skyline?.group]]
    const owner = (o: any) => { for (let x = o; x; x = x.parent) { for (const [n, r] of owners) if (x === r) return n; if (x.parent === v.scene) return [...v.tiles.values()].some((t: any) => t.group === x) ? 'houses, tile by tile' : v.stand.meshes.includes(x) ? 'sights' : `other: ${x.name || x.type}` } return 'not in the scene' }
    const geo = v.renderer._geometries, first = geo.updateForRender.bind(geo); (p as any).by = {}; (p as any).mb = {}; (p as any).frame = {}; (p as any).big = []
    geo.updateForRender = (ro: any) => { if (p.on && !geo.has(ro.geometry)) { const k = owner(ro.object), g = ro.geometry; let b = g.index ? g.index.array.byteLength : 0; for (const a of Object.values(g.attributes) as any[]) b += (a.data?.array ?? a.array).byteLength; (p as any).by[k] = ((p as any).by[k] ?? 0) + 1; (p as any).mb[k] = ((p as any).mb[k] ?? 0) + b / 1e6; const f = ((p as any).frame[k] ??= [0, 0]); f[0]++; f[1] += b / 1e6 } return first(ro) }
    const add = v.scene.add.bind(v.scene); v.scene.add = (...a: any[]) => { if (p.on) for (const o of a) if (o.isGroup && o.children.length && [...v.tiles.values()].some((t: any) => t.group === o)) { p.tiles++; p.meshes.push(o.children.length); for (const m of o.children) p.triangles += ((m.geometry?.index?.count ?? m.geometry?.attributes.position?.count ?? 0) / 3) * (m.count ?? 1) } return add(...a) }
    const raze = v.raze.bind(v); v.raze = (k: string) => { if (p.on && v.tiles.has(k)) p.razed++; return raze(k) }
    const hang = v.land.hang.bind(v.land); v.land.hang = (c: any) => { if (p.on) { const k = `${c.job.size} m ${c.geometry ? 'first' : 'again'}`; p.ground[k] = (p.ground[k] ?? 0) + 1 } return hang(c) }
    for (const pool of v.still.pools.list) { const fill = pool.fill.bind(pool); pool.fill = (...a: any[]) => { if (p.on) { p.fills++; for (const t of pool.tiles.values()) p.copies += t.items?.length ?? 0 } return fill(...a) }; for (const d of [pool.near, pool.far]) if (d?.add) for (const k of ['add', 'remove']) { const f = d[k].bind(d); d[k] = (...a: any[]) => { if (p.on) p.copies++; return f(...a) } } } // builds from before cycle 12 walked every copy of a pool; later ones move only those that change
    const tick = (t: number) => { const s = Math.min(line.length - 30, w.gone + (speed * Math.min(100, t - was)) / 1000); was = t; const at = line.place(s); g.bike.p = [...at.p]; g.bike.z = g.city.ground.height(at.p[0], at.p[1]); g.bike.heading = at.heading; g.bike.v = speed; if (g.guide) g.guide.s = s; w.gone = s
      const m = v.renderer.info.memory; if (p.on) { p.frames++; const n = Math.max(0, m.geometries - p.had[0]); p.shapes += n; p.pictures += Math.max(0, m.textures - p.had[1]); p.most = Math.max(p.most, n); if (n) p.withNew++; const yaw = (Math.atan2(v.camera.matrixWorld.elements[8], v.camera.matrixWorld.elements[10]) * 180) / Math.PI, turns = ((p as any).turns ??= []); turns.push(yaw); if (turns.length > 30) turns.shift(); if (n >= 12) (p as any).big.push({ n, 'camera turned in half a second, degrees': Math.round(Math.abs(((yaw - turns[0] + 540) % 360) - 180)), ...Object.fromEntries(Object.entries((p as any).frame).map(([k, f]: [string, any]) => [k, `${f[0]} shapes, ${f[1].toFixed(1)} MB`])) }) } (p as any).frame = {}; p.had = [m.geometries, m.textures]; requestAnimationFrame(tick) }
    requestAnimationFrame(tick)
  }, speed)
  await page.waitForTimeout(1000); const seconds = (metres - speed) / speed
  await page.evaluate(() => { (window as any).probe.on = true }); await page.waitForTimeout(seconds * 1000)
  const r = await page.evaluate(() => { const p = (window as any).probe, v = (window as any).game.view; p.on = false; return { ...p, worst: v.land.drawers.worst, open: v.tiles.size } }), s = (n: number) => +(n / seconds).toFixed(2), mid = (l: number[]) => l.slice().sort((a, b) => a - b)[l.length >> 1] ?? 0
  rows.push({ 'm/s': speed, seconds: +seconds.toFixed(1), 'tiles of houses put up a second': s(r.tiles), 'taken down': s(r.razed), 'meshes in one, middle': mid(r.meshes), most: Math.max(0, ...r.meshes), 'k triangles in one': Math.round(r.triangles / Math.max(1, r.tiles) / 1000), 'new shapes on the card a second': s(r.shapes), 'most in a frame': r.most, 'frames with any, %': Math.round((100 * r.withNew) / r.frames), 'new pictures a second': s(r.pictures), 'ground pictures a second': s(Object.values(r.ground as Record<string, number>).reduce((a, b) => a + b, 0)), 'pool refills a second': s(r.fills), 'copies walked or moved a second': Math.round(r.copies / seconds), 'slowest ground picture in a worker, ms': Math.round(r.worst), 'tiles open': r.open })
  console.log(`\n${speed} m/s, shapes first sent to the card, a second, and MB a second, by whose they are:`); console.table(Object.fromEntries(Object.entries(r.by as Record<string, number>).sort((a, b) => b[1] - a[1]).map(([k, n]) => [k, { 'shapes a second': s(n), 'MB a second': s(r.mb[k]) }])))
  console.log('The frames that took in the most:'); for (const f of (r.big as any[]).sort((a, b) => b.n - a.n).slice(0, 6)) console.log(' ', JSON.stringify(f))
  console.log(`${speed} m/s, ground pictures in ${seconds.toFixed(0)} s by size: ${JSON.stringify(r.ground)}`)
  await context.close()
}
for (const r of rows) console.table(r)
await close(); process.exit(0)
