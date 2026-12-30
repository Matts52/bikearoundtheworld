// What does each ring of sun shadows cost? The rings are drawn anew on a beat (presets.ts: at `high` every frame, every 3rd and every 12th), so frames differ by which of them were drawn. Standing still, 20 seconds. For the question of keeping shadows between frames, cycle 12.
// Usage: npm run build && node scripts/probes/rings.ts [--city new-york] [--quality high]
import { placesOf } from '../scenes.ts'
import { flag, open, page as newPage } from './browser.ts'

const city = flag('city', 'sf-wiggle'), { browser, base, close } = await open()
for (const [name, query] of placesOf(city).scenes.slice(0, 2)) {
  const { page, context, ready } = await newPage(browser, flag('quality', 'high')); await ready(`${base}?seed=1&${city === 'sf-wiggle' ? '' : `city=${city}&`}${query}`)
  await page.waitForFunction(() => { const g = (window as any).game; return !g.view.building && !g.nearby.coming.size }, undefined, { timeout: 60_000 }); await page.waitForTimeout(8000)
  const rows = await page.evaluate(async () => { const v = (window as any).game.view, out: number[][] = []; for (let i = 0; i < 480; i++) { await new Promise(requestAnimationFrame); out.push([v.info.calls, v.info.triangles, v.beat.script]) } return out })
  // The beat repeats after 12 frames: put frames into 12 groups and take the middle of each.
  const mid = (l: number[]) => l.sort((a, b) => a - b)[l.length >> 1], beats = Array.from({ length: 12 }, (_, b) => { const l = rows.filter((_, i) => i % 12 === b); return { calls: mid(l.map((r) => r[0])), 'M triangles': +(mid(l.map((r) => r[1])) / 1e6).toFixed(2), 'script ms': +mid(l.map((r) => r[2])).toFixed(1) } })
  console.log(city, name); console.table(beats); await context.close()
}
await close(); process.exit(0)
