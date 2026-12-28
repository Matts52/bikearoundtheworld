// Do tiles come in time, and without a stall? Carries the bike across the city at 45 m/s for 25 seconds. About 45 seconds. Tests one thing: the city opening round a rider.
// Usage: npm run build && npm run perf:tiles -- [--for 25] [--webgl] [--window] [--dist artifacts/baseline/dist] [--url http://...] [--city new-york]
// Read `held` first: frames that waited for a tile, which must be 0. Without --window the times come from a hidden browser: good for comparing two builds, not as a player's frame rate.
import { mkdirSync, writeFileSync } from 'node:fs'
import { cpus, loadavg } from 'node:os'
import { at, carry, openPage } from './carry.ts'
import { city, file, flag, has, inCity, open, placesOf } from './scenes.ts'

const { across } = placesOf(city); if (!across) { console.log(`perf:tiles needs a long ride, and scripts/scenes.ts has none for "${city}": nothing was checked.`); process.exit(2) }
const seconds = Number(flag('for', '25')), game = await open(4199), { page, problems, start, close, memory } = await openPage()
let bytes = 0, files = 0
page.on('response', async (r) => { const b = await r.body().catch(() => null); if (b) { bytes += b.length; files++ } })
try {
  const t0 = Date.now(); await start(game.at(`ride=${across[0]}`)); await inCity(page)
  const ready = Date.now() - t0, first = +(bytes / 1e6).toFixed(1), before = await memory()
  await carry(page, across[0], across[1], 45); await page.waitForTimeout(seconds * 1000)
  const r = await page.evaluate(() => ({ ...(window as any).carried, script: (window as any).game.frames.slice() as number[], tiles: (window as any).game.view.tiles.size as number, backend: (window as any).game.view.backend as string })), gaps = r.gaps.slice(5)
  const about = { ...game.about, machine: cpus()[0].model, load: +loadavg()[0].toFixed(1), backend: r.backend, window: has('window') }
  const result = { 'ready ms': ready, 'MB first': first, 'MB after': +(bytes / 1e6).toFixed(1), files, metres: Math.round(r.metres), held: r.held, 'tiles open': r.tiles, 'frame ms': { middle: at(gaps, 0.5), p99: at(gaps, 0.99), worst: at(gaps, 1) }, 'script ms': { middle: at(r.script, 0.5), p99: at(r.script, 0.99), worst: at(r.script, 1) }, 'over 33 ms': gaps.filter((g: number) => g > 33).length, 'memory MB before': before, 'memory MB after': await memory(), problems: [...problems] }
  console.log(JSON.stringify(about)); console.log(JSON.stringify(result, null, 1))
  mkdirSync('artifacts/perf', { recursive: true }); writeFileSync(`artifacts/perf/tiles-${file}.json`, JSON.stringify({ about, result }, null, 1))
  if (r.held) { console.log(`FAIL: ${r.held} frames waited for a tile.`); process.exitCode = 1 }
} finally { await close(); await game.close() }
process.exit()
