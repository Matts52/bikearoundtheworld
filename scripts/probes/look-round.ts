// How much does the graphics card hold at a place, before and after the rider has looked once all the way round? three.js sends a thing when it is first drawn, so a build that sends what is out of sight ahead of time holds more before, and should hold the same after. For BUG-46 and BUG-58.
// Usage: npm run build && node scripts/probes/look-round.ts [--dist artifacts/base] [--city new-york] [--quality high]
// Counts hold on any machine, so two builds can be read side by side. About 40 seconds.
import { placesOf } from '../scenes.ts'
import { flag, open, page as newPage } from './browser.ts'

const city = flag('city', 'sf-wiggle'), { browser, base, close } = await open()
for (const [name, query] of placesOf(city).scenes.slice(0, 2)) {
  const { page, context, ready } = await newPage(browser, flag('quality', 'high')); await ready(`${base}?seed=1&${city === 'sf-wiggle' ? '' : `city=${city}&`}${query}`)
  await page.waitForFunction(() => { const g = (window as any).game; return !g.view.building && !g.nearby.coming.size }, undefined, { timeout: 60_000 }); await page.waitForTimeout(7000)
  const read = () => page.evaluate(() => { const m = (window as any).game.view.renderer.info.memory; return { shapes: m.geometries, 'shapes MB': Math.round(m.attributesSize / 1e6), pictures: m.textures, 'pictures MB': Math.round(m.texturesSize / 1e6), 'all MB': Math.round(m.total / 1e6) } })
  const before = await read()
  for (let i = 0; i < 12; i++) { await page.evaluate(() => { (window as any).game.bike.heading += Math.PI / 6 }); await page.waitForTimeout(500) }
  console.log(city, name); console.table({ before, 'after a look round': await read() }); await context.close()
}
await close(); process.exit(0)
