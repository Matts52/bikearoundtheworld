// Does memory grow? Crosses the map and comes back at 45 m/s, faster than anyone rides, and every 15 s reads script memory after a forced collection,
// the memory behind number arrays (which `performance.memory` and perf-tiles do not count), and what the renderer says it holds.
// Usage: node scripts/probes/memory.ts [--minutes 6] [--speed 45] [--tell-slabs]
// --tell-slabs tries a suspected fix inside the page, without changing the game: when a piece of sidewalk is dropped, the renderer is told to forget its mesh.
import { flag, has, load, open, page as newPage } from './browser.ts'

const minutes = Number(flag('minutes', '6')), speed = Number(flag('speed', '45'))
const { browser, base, close } = await open(), { page, context, ready } = await newPage(browser), cdp = await context.newCDPSession(page)
await ready(`${base}?seed=1&ride=wiggle`)
// The ride runs in the page; this script only reads.
await page.evaluate(async ({ speed, tell }) => {
  const g = (window as any).game, v = g.view
  if (tell) { const drop = v.slabs.drop; v.slabs.drop = function (k: string) { const mesh = this.chunks.get(k)?.mesh; drop.call(this, k); mesh?.dispose?.() } }
  const route = g.router.find([g.local([-122.42178, 37.7646]), g.router.aim(g.local([-122.5085, 37.7655])).p], 'calm')
  await g.begin(route, 'memory'); g.ridePilot()
  const line = g.guide.line; let s = 2, dir = 1, was = performance.now(); (window as any).ridden = 0
  const tick = (now: number) => {
    const d = (speed * Math.min(100, now - was)) / 1000; s += dir * d; (window as any).ridden += d; was = now
    if (s > line.length - 40) dir = -1; if (s < 40) dir = 1
    const q = line.place(s); g.bike.p = [...q.p]; g.bike.heading = q.heading + (dir < 0 ? Math.PI : 0); g.bike.v = 9; g.guide.s = s
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
}, { speed, tell: has('tell-slabs') })
const rows: Record<string, number>[] = []
for (let t = 0; t <= minutes * 60; t += 15) {
  await cdp.send('HeapProfiler.collectGarbage')
  const heap = (await cdp.send('Runtime.getHeapUsage')) as unknown as { usedSize: number; backingStorageSize?: number }
  const m = await page.evaluate(() => { const g = (window as any).game, v = g.view, i = v.renderer.info.memory; let objects = 0; v.scene.traverse(() => objects++); return { 'km ridden': +((window as any).ridden / 1000).toFixed(1), 'tiles open': v.tiles.size, 'ground pictures': v.land.tiles.size, 'sidewalk pieces': v.slabs.chunks.size, 'shapes in renderer': i.geometries, 'textures MB': Math.round(i.texturesSize / 1e6), 'renderer in all MB': Math.round(i.total / 1e6), 'objects in scene': objects, 'traffic paths kept': g.traffic.legs.size } })
  rows.push({ s: t, 'script memory MB': Math.round(heap.usedSize / 1e6), 'number arrays MB': Math.round((heap.backingStorageSize ?? 0) / 1e6), ...m })
  await page.waitForTimeout(15_000)
}
console.log(JSON.stringify({ load: load(), minutes, speed, sidewalksTold: has('tell-slabs') })); console.table(rows)
await close(); process.exit(0)
