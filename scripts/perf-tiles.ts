// Measures the published build: what is downloaded, how long until one can ride, frame times on a fixed long ride, and drawing the whole map.
// Usage: npm run build && npm run perf:tiles -- [--for 60] [--webgl] [--window] [--dist artifacts/baseline/dist] [--url http://...] [--out artifacts/perf-tiles] [--city new-york]
// Only where scripts/scenes.ts has a ride long enough. Another --city is told so, and nothing runs.
// Without --window the numbers come from a hidden browser: good for comparing two builds, not as a player's frame rate.
import { mkdirSync, writeFileSync } from 'node:fs'
import { cpus, loadavg, release } from 'node:os'
import { chromium } from 'playwright-core'
import { city, file, flag, has, open, placesOf } from './scenes.ts'

const { across } = placesOf(city); if (!across) { console.log(`perf:tiles needs a long ride, and scripts/scenes.ts has none for "${city}": nothing was checked.`); process.exit(2) }
const [FROM, TO] = across, out = flag('out', file === 'now' ? 'artifacts/perf-tiles' : `artifacts/perf-tiles-${file}`), seconds = Number(flag('for', '60'))
mkdirSync(out, { recursive: true })
const game = await open(4199)
const browser = await chromium.launch({ channel: 'chrome', headless: !has('window'), args: ['--enable-unsafe-webgpu', '--use-angle=metal', '--ignore-gpu-blocklist', '--enable-gpu', '--enable-precise-memory-info'] })
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 }), problems = new Set<string>()
page.on('pageerror', (e) => problems.add(e.message)); page.on('console', (m) => { if (m.type() === 'error') problems.add(m.text()) })
let bytes = 0, files = 0
page.on('response', async (r) => { const b = await r.body().catch(() => null); if (b) { bytes += b.length; files++ } })
try {
  const t0 = Date.now()
  // Through the Haight and Golden Gate Park to the ocean, faster than anyone rides, so that tiles are asked for at least as quickly as in play.
  await page.goto(game.at('ride=wiggle'))
  await page.waitForFunction(() => document.documentElement.dataset.ready === 'yes', undefined, { timeout: 120_000 })
  const ready = Date.now() - t0, first = { MB: +(bytes / 1e6).toFixed(1), files }
  const ride = await page.evaluate(async ({ seconds, FROM, TO }) => {
    const g = (window as any).game, stops = [g.local(FROM), g.local(TO)]
    await g.begin(stops[0], 'perf'); g.ridePilot(stops)
    const line = g.pilot.line, gaps: number[] = [], heap: number[] = []
    let was = performance.now(), held = 0, s = 2
    const end = was + seconds * 1000, speed = Math.min(45, line.length / seconds)
    await new Promise<void>((done) => { const tick = (now: number) => {
      gaps.push(now - was); s = Math.min(line.length - 30, s + (speed * Math.min(100, now - was)) / 1000); was = now
      const q = line.place(s); g.bike.p = [...q.p]; g.bike.heading = q.heading; g.bike.v = 9
      if (!g.nearby.ready(q.p)) held++
      if (gaps.length % 120 === 0) heap.push(Math.round((performance as any).memory.usedJSHeapSize / 1e6))
      if (now < end) requestAnimationFrame(tick); else done()
    }; requestAnimationFrame(tick) })
    const l = gaps.slice(5).sort((a, b) => a - b), at = (q: number) => +l[Math.min(l.length - 1, Math.floor(l.length * q))].toFixed(1), f = g.frames.slice().sort((a: number, b: number) => a - b)
    return { metres: Math.round(s), speed: +speed.toFixed(1), frameMs: { median: at(0.5), p95: at(0.95), p99: at(0.99), worst: at(1) }, scriptMs: { median: +f[f.length >> 1].toFixed(1), p99: +f[Math.floor(f.length * 0.99)].toFixed(1), worst: +f.at(-1).toFixed(1) }, frames: l.length, framesHeldForTiles: held, heapMB: heap, tilesOpen: g.view.tiles.size, backend: g.view.backend, ...g.view.info }
  }, { seconds, FROM, TO })
  await page.screenshot({ path: `${out}/ride-end.png` })
  const result = { ...game.about, machine: cpus()[0].model, os: release(), load: loadavg()[0].toFixed(1), window: has('window'), readyMs: ready, first, afterRide: { MB: +(bytes / 1e6).toFixed(1), files }, ride, problems: [...problems] }
  writeFileSync(`${out}/log.json`, JSON.stringify(result, null, 1)); console.log(JSON.stringify(result, null, 1))
} finally { await browser.close(); await game.close() }
process.exit()
