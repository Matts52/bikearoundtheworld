// Which objects does the renderer hand to the graphics card anew in a frame, and why? For BUG-58.
// three.js asks of every object in every pass whether anything about it changed. "Whole" means its own numbers are written and sent again; "shared" and "none" cost next to nothing.
// Standing and at speed on the same stretch as near-and-fast.ts. Counts, so they hold on a busy machine.
// Usage: npx vite build --minify false --outDir artifacts/dist-profile && node scripts/probes/refresh.ts --dist artifacts/dist-profile [--city new-york] [--speeds 0,11.4] [--metres 200] [--quality high] [--skip]
// `--skip` tells three.js that materials made of nodes do not change by themselves, so that the next reason shows. The picture may then be wrong: it is for counting.
// It reaches into three.js's renderer by name, so it may break when three.js is updated.
import { flag, has, open, page as newPage } from './browser.ts'

const city = flag('city', 'sf-wiggle'), q = city === 'sf-wiggle' ? '' : `city=${city}&`, speeds = flag('speeds', '0,11.4').split(',').map(Number), metres = Number(flag('metres', '200'))
const { browser, base, close } = await open()
for (const speed of speeds) {
  const { page, context, ready } = await newPage(browser, flag('quality', 'high'))
  await ready(`${base}?seed=1&${q}ride=wiggle`)
  const quiet = async () => { await page.waitForFunction(() => { const g = (window as any).game; return !g.view.building && !g.nearby.coming.size }, undefined, { timeout: 30_000 }); await page.waitForTimeout(3000) }
  await quiet()
  await page.evaluate(({ speed, metres, skip }) => {
    const w = window as any, g = w.game, v = g.view, nodes = v.renderer._nodes; v.pace.add = () => false; g.ridePilot(); const line = g.pilot.line; let was = performance.now(); w.gone = speed ? 5 : 5 + metres / 2; if (!speed) v.cut()
    const owners: [string, any][] = [['ground', v.land.group], ['sidewalks', v.slabs.group], ['roofs and trimmings', v.trims.group], ['vehicles and cyclists', v.movers.group], ['people', v.walkers.group], ['trees and street things', v.still.group], ['the rider', v.rider.group], ['the far city', v.far?.group ?? v.skyline?.group]]
    const owner = (o: any) => { for (let x = o; x; x = x.parent) { for (const [n, r] of owners) if (x === r) return n; if (x.parent === v.scene) return [...v.tiles.values()].some((t: any) => t.group === x) ? 'houses, tile by tile' : v.stand.meshes.includes(x) ? 'sights' : `other: ${x.name || x.type}` } return 'not in the scene' }
    const p = (w.probe = { on: false, frames: 0, kinds: [0, 0, 0], why: {} as Record<string, number>, who: {} as Record<string, number>, worst: 0, now: 0, passes: {} as Record<string, number> })
    const needs = nodes.needsRefresh.bind(nodes)
    nodes.needsRefresh = (ro: any) => {
      const m = ro.getMonitor(); if (skip) m.hasNode = false
      const first = !m.renderObjects.has(ro), d = first ? null : m.getRenderObjectData(ro), moved = d && !d.worldMatrix.equals(ro.object.matrixWorld), was = d && { material: d.materialVersion, shape: d.geometryVersion, id: d.geometryId, matrix: d.instanceMatrixVersion, target: d.outputTarget, sky: d.environmentVersion, drawn: d.outputTargetVersion }
      const r = needs(ro); if (!p.on) return r
      p.kinds[r]++
      if (r === 2) {
        p.now++; const now = m.getRenderObjectData(ro)
        const why = m.hasNode ? 'its material reads something that changes every frame' : m.hasAnimation ? 'it has bones' : m.hasDynamicInstancing(ro.object) ? 'copies marked as always changing' : first ? 'first time in this pass' : moved ? 'it moved' : was!.target !== now.outputTarget ? 'drawn to another picture' : was!.material !== now.materialVersion ? 'its material changed' : was!.id !== now.geometryId || was!.shape !== now.geometryVersion ? 'its shape changed' : was!.matrix !== now.instanceMatrixVersion ? 'its copies were refilled' : was!.drawn !== now.outputTargetVersion ? 'what it is drawn to changed' : was!.sky !== now.environmentVersion ? "the sky's light was written again" : 'a lamp or its shadow map changed, or something else'
        p.why[why] = (p.why[why] ?? 0) + 1; const who = `${owner(ro.object)}: ${why}`; p.who[who] = (p.who[who] ?? 0) + 1
      }
      return r
    }
    const tick = (t: number) => { const s = Math.min(line.length - 30, w.gone + (speed * Math.min(100, t - was)) / 1000); was = t; const at = line.place(s); g.bike.p = [...at.p]; g.bike.z = g.city.ground.height(at.p[0], at.p[1]); g.bike.heading = at.heading; g.bike.v = speed; if (g.guide) g.guide.s = s; w.gone = s; if (p.on) { p.frames++; p.worst = Math.max(p.worst, p.now) } p.now = 0; requestAnimationFrame(tick) }
    requestAnimationFrame(tick)
  }, { speed, metres, skip: has('skip') })
  if (!speed) await quiet(); else await page.waitForTimeout(1000)
  await page.evaluate(() => { (window as any).probe.on = true }); await page.waitForTimeout(speed ? ((metres - speed) / speed) * 1000 : 8000)
  const r = await page.evaluate(() => { const p = (window as any).probe; p.on = false; return p as { frames: number; kinds: number[]; why: Record<string, number>; who: Record<string, number>; worst: number } })
  const each = (n: number) => +(n / r.frames).toFixed(1)
  console.log(`\n## ${speed} m/s, ${r.frames} frames. Objects asked about in a frame, all passes: none ${each(r.kinds[0])}, shared ${each(r.kinds[1])}, whole ${each(r.kinds[2])}; the most whole in one frame ${r.worst}`)
  console.log('Whole, for each frame, by reason:'); console.table(Object.fromEntries(Object.entries(r.why).sort((a, b) => b[1] - a[1]).map(([k, n]) => [k, each(n)])))
  console.log('And by whose it is:'); console.table(Object.fromEntries(Object.entries(r.who).sort((a, b) => b[1] - a[1]).slice(0, 24).map(([k, n]) => [k, each(n)])))
  await context.close()
}
await close(); process.exit(0)
