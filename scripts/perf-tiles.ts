// Measures the published build: what is downloaded, how long until one can ride, frame times on a fixed long ride, and drawing the whole map.
// Usage: npm run build && npm run perf:tiles -- [--for 60] [--webgl] [--window] [--out artifacts/perf-tiles] [--city new-york]
// Without --window the numbers come from a hidden browser: good for comparing two builds, not as a player's frame rate.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { cpus, loadavg, release } from 'node:os'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const has = (name: string) => process.argv.includes(`--${name}`), flag = (name: string, fallback: string) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? fallback : process.argv[i + 1] ?? fallback }
if (!existsSync('dist/index.html')) { console.error('No build. Run: npm run build'); process.exit(1) }
/** From end to end of the city, then two far places for the map. */
const city = flag('city', 'sf-wiggle'), [FROM, TO, A, B] = (city === 'new-york' ? [[-74.005, 40.733], [-73.957, 40.7], [-74.005, 40.71], [-73.957, 40.715]] : [[-122.4425, 37.773], [-122.5085, 37.7655], [-122.42723, 37.76935], [-122.505, 37.765]]) as [number, number][]
const out = flag('out', 'artifacts/perf-tiles'), seconds = Number(flag('for', '60'))
mkdirSync(out, { recursive: true })
const server = await preview({ preview: { port: 4199, strictPort: false }, logLevel: 'error' })
const browser = await chromium.launch({ channel: 'chrome', headless: !has('window'), args: ['--enable-unsafe-webgpu', '--use-angle=metal', '--ignore-gpu-blocklist', '--enable-gpu', '--enable-precise-memory-info'] })
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 }), problems = new Set<string>()
page.on('pageerror', (e) => problems.add(e.message)); page.on('console', (m) => { if (m.type() === 'error') problems.add(m.text()) })
let bytes = 0, files = 0
page.on('response', async (r) => { const b = await r.body().catch(() => null); if (b) { bytes += b.length; files++ } })
try {
  const t0 = Date.now()
  // Through the Haight and Golden Gate Park to the ocean, faster than anyone rides, so that tiles are asked for at least as quickly as in play.
  await page.goto(`${server.resolvedUrls!.local[0]}?city=${city}&ride=wiggle${has('webgl') ? '&webgl' : ''}`)
  await page.waitForFunction(() => document.documentElement.dataset.ready === 'yes', undefined, { timeout: 120_000 })
  const ready = Date.now() - t0, first = { MB: +(bytes / 1e6).toFixed(1), files }
  const ride = await page.evaluate(async ({ seconds, FROM, TO }) => {
    const g = (window as any).game, to = g.router.aim(g.local(TO)).p, from = g.local(FROM), route = g.router.find([from, to], 'calm')
    await g.begin(route, 'perf'); g.ridePilot()
    const line = g.guide.line, gaps: number[] = [], heap: number[] = []
    let was = performance.now(), held = 0, s = 2
    const end = was + seconds * 1000, speed = Math.min(45, line.length / seconds)
    await new Promise<void>((done) => { const tick = (now: number) => {
      gaps.push(now - was); s = Math.min(line.length - 30, s + (speed * Math.min(100, now - was)) / 1000); was = now
      const q = line.place(s); g.bike.p = [...q.p]; g.bike.heading = q.heading; g.bike.v = 9; g.guide.s = s
      if (!g.nearby.ready(q.p)) held++
      if (gaps.length % 120 === 0) heap.push(Math.round((performance as any).memory.usedJSHeapSize / 1e6))
      if (now < end) requestAnimationFrame(tick); else done()
    }; requestAnimationFrame(tick) })
    const l = gaps.slice(5).sort((a, b) => a - b), at = (q: number) => +l[Math.min(l.length - 1, Math.floor(l.length * q))].toFixed(1), f = g.frames.slice().sort((a: number, b: number) => a - b)
    return { metres: Math.round(s), speed: +speed.toFixed(1), frameMs: { median: at(0.5), p95: at(0.95), p99: at(0.99), worst: at(1) }, scriptMs: { median: +f[f.length >> 1].toFixed(1), p99: +f[Math.floor(f.length * 0.99)].toFixed(1), worst: +f.at(-1).toFixed(1) }, frames: l.length, framesHeldForTiles: held, heapMB: heap, tilesOpen: g.view.tiles.size, backend: g.view.backend, ...g.view.info }
  }, { seconds, FROM, TO })
  await page.screenshot({ path: `${out}/ride-end.png` })
  await page.keyboard.press('KeyM'); await page.waitForTimeout(300)
  const map = await page.evaluate(async ({ A, B }) => {
    // Frame times while the map is dragged about.
    const s = (window as any).scout, r = (window as any).game, pan = () => new Promise<number>((done) => { const gaps: number[] = []; let was = performance.now(); const tick = (now: number) => { gaps.push(now - was); was = now; s.cam.x += (gaps.length % 40 < 20 ? 4 : -4) / s.cam.k; if (gaps.length < 90) requestAnimationFrame(tick); else done(+gaps.slice(5).sort((a, b) => a - b)[42].toFixed(1)) }; requestAnimationFrame(tick) })
    const near = await pan(); s.zoom(0.01); const whole = await pan(); const a = r.local(A), b = r.local(B), t = performance.now(); s.open([a, b]); return { panNearMs: near, panWholeMs: whole, threeRoutesMs: Math.round(performance.now() - t) } }, { A, B })
  await page.waitForTimeout(300); await page.screenshot({ path: `${out}/map-whole.png` })
  const result = { machine: cpus()[0].model, os: release(), load: loadavg()[0].toFixed(1), window: has('window'), readyMs: ready, first, afterRide: { MB: +(bytes / 1e6).toFixed(1), files }, ride, map, problems: [...problems] }
  writeFileSync(`${out}/log.json`, JSON.stringify(result, null, 1)); console.log(JSON.stringify(result, null, 1))
} finally { await browser.close(); await server.close() }
process.exit()
