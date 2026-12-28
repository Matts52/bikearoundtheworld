// Does memory grow on a long ride? Carries the bike to and fro at 45 m/s for 50 seconds and reads memory every 10, after a forced collection. About a minute. Tests one thing: a leak.
// Usage: npm run build && npm run perf:memory -- [--minutes 30] [--city new-york] [--dist folder] [--limit 40]
// The first lap opens new city, so only the readings after the first fifth count. At this speed the city loads five times faster than in play: good for finding a leak, not for saying how long a player could ride.
import { cpus, loadavg } from 'node:os'
import { carry, openPage } from './carry.ts'
import { city, flag, inCity, open, placesOf } from './scenes.ts'

const { across, scenes } = placesOf(city), minutes = Number(flag('minutes', '0')), every = minutes ? 30 : 10, n = minutes ? minutes * 2 : 5, limit = Number(flag('limit', '40'))
if (!across) { console.log(`perf:memory needs two far places, and scripts/scenes.ts has none for "${city}": nothing was checked.`); process.exit(2) }
const game = await open(4198), { page, problems, start, close, memory } = await openPage()
try {
  await start(game.at(scenes[0][1])); await inCity(page)
  // Half the crossing, so that the whole way there and back fits several times in a minute.
  const [a, b] = across, k = minutes ? 1 : Math.min(1, 700 / 111_000 / Math.hypot((b[0] - a[0]) * 0.77, b[1] - a[1]))
  await carry(page, a, [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], 45)
  const rows: Record<string, number>[] = []
  for (let i = 0; i <= n; i++) { if (i) await page.waitForTimeout(every * 1000); rows.push({ s: i * every, km: +(await page.evaluate(() => (window as any).carried.metres / 1000)).toFixed(1), ...(await memory()), tiles: await page.evaluate(() => (window as any).game.view.tiles.size) }) }
  // A straight line through the later readings: MB for each km.
  const late = rows.slice(Math.max(1, Math.floor(rows.length / 3))), slope = (key: string) => { const x = late.map((r) => r.km), y = late.map((r) => r[key]), mx = x.reduce((p, q) => p + q) / x.length, my = y.reduce((p, q) => p + q) / y.length; return +(x.reduce((s, v, i) => s + (v - mx) * (y[i] - my), 0) / x.reduce((s, v) => s + (v - mx) ** 2, 0)).toFixed(1) }
  const grows = { script: slope('script'), arrays: slope('arrays'), graphics: slope('graphics') }, bad = Object.entries(grows).filter(([, v]) => v > limit)
  console.log(JSON.stringify({ ...game.about, machine: cpus()[0].model, load: +loadavg()[0].toFixed(1), minutes: minutes || +((n * every) / 60).toFixed(1) })); console.table(rows)
  console.log('MB for each km at 45 m/s:', JSON.stringify(grows), bad.length ? `GROWS: ${bad.map(([k]) => k).join(', ')} over ${limit} MB a km.` : `no more than ${limit} MB a km.`, minutes < 30 ? 'A short run finds a large leak only; --minutes 30 tests the budget.' : '')
  if (problems.size) console.log([...problems].join('\n'))
  process.exitCode = bad.length || problems.size ? 1 : 0
} finally { await close(); await game.close() }
process.exit()
