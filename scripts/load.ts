// Measures starting the game with nothing cached, on a line held to 50 Mbit/s: time to first pedal, what was downloaded, and what kept the page busy.
// Usage: npm run perf:load -- [--url http://...] [--runs 3] [--mbit 50] [--quality low|medium|high] [--webgl] [--window] [--label name] [--city new-york]
// Measures the production build in dist/ (run npm run build first) unless --url names another one, for comparing two builds.
// Downloads are the same every run. Times move with whatever else the machine is doing: alternate the two builds before comparing.
import { mkdirSync, writeFileSync } from 'node:fs'
import { cpus, loadavg } from 'node:os'
import { gzipSync } from 'node:zlib'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const flag = (name: string, fallback = '') => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? fallback : process.argv[i + 1] ?? '' }
const has = (name: string) => process.argv.includes(`--${name}`)
/** From docs/prd/02-quality.md. */
const BUDGET = { seconds: 10, megabytes: 30 }
/** Milliseconds for a request to get there and back. ASSUMED: the budget names only the line's speed. */
const LATENCY = 40
const runs = Number(flag('runs', '3')), mbit = Number(flag('mbit', '50')), quality = flag('quality', 'high')
if (!(runs >= 1 && mbit > 0)) throw new Error('--runs and --mbit need a number above zero')
interface Seen { stages: [string, number][]; ready: number; drawn: number; blocks: number[]; gaps: number[] }

const server = flag('url') ? null : await preview({ preview: { port: 5298, strictPort: false }, logLevel: 'error' }), base = flag('url') || server!.resolvedUrls!.local[0]
const browser = await chromium.launch({ channel: 'chrome', headless: !has('window'), args: ['--enable-unsafe-webgpu', '--use-angle=metal', '--ignore-gpu-blocklist', '--enable-gpu', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'] })
const problems = new Set<string>(), rows: Record<string, number>[] = [], stages: Record<string, number>[] = []
let files = new Map<string, number>(), backend = ''
for (let run = 0; run < runs; run++) {
  // A new context has an empty cache, as on a first visit.
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 }), page = await context.newPage(), wire = await context.newCDPSession(page)
  page.on('pageerror', (e) => problems.add(e.message)); page.on('console', (m) => { if (m.type() === 'error') problems.add(m.text()) })
  const urls = new Map<string, string>(), got = new Map<string, number>()
  wire.on('Network.responseReceived', (e) => { if (e.response.url.startsWith('http')) urls.set(e.requestId, e.response.url) })
  wire.on('Network.loadingFinished', (e) => { const u = urls.get(e.requestId); if (u) got.set(u, (got.get(u) ?? 0) + e.encodedDataLength) })
  await wire.send('Network.enable')
  await wire.send('Network.emulateNetworkConditions', { offline: false, latency: LATENCY, downloadThroughput: (mbit * 1e6) / 8, uploadThroughput: (mbit * 1e6) / 8 })
  await page.addInitScript((q) => {
    localStorage.setItem('bike-game', JSON.stringify({ version: 1, settings: { quality: q } }))
    const seen: Seen = { stages: [], ready: 0, drawn: 0, blocks: [], gaps: [] }
    ;(window as any).seen = seen
    new PerformanceObserver((l) => { for (const e of l.getEntries()) seen.blocks.push(e.duration) }).observe({ type: 'longtask', buffered: true })
    const watch = new MutationObserver(() => {
      const now = performance.now(), text = document.querySelector('.loading p')?.textContent
      if (text && text !== seen.stages.at(-1)?.[0]) seen.stages.push([text, now])
      if (document.documentElement?.dataset.ready !== 'yes') return
      watch.disconnect(); seen.ready = now
      // The first picture is on its way once the game has drawn a frame and the page gets its turn back.
      let was = 0
      const tick = () => {
        const t = performance.now()
        if (seen.drawn) seen.gaps.push(t - was); else if ((window as any).game.frames.length) seen.drawn = t
        was = t; requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    })
    watch.observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-ready'] })
  }, quality)
  await page.goto(`${base}?seed=1${flag('city') && `&city=${flag('city')}`}&ride=wiggle${has('webgl') ? '&webgl' : ''}`)
  await page.waitForFunction(() => (window as any).seen.drawn > 0, undefined, { timeout: 120_000 })
  await page.waitForTimeout(3000)
  const r = await page.evaluate(() => ({ seen: (window as any).seen as Seen, backend: (window as any).game.view.backend as string }))
  await wire.send('HeapProfiler.collectGarbage')
  const heap = (await wire.send('Runtime.getHeapUsage')).usedSize, s = r.seen
  backend = r.backend; files = got
  const seconds = (ms: number) => +(ms / 1000).toFixed(2)
  rows.push({ 'first pedal s': seconds(s.drawn), 'longest block ms': Math.round(Math.max(0, ...s.blocks)), 'blocked s': seconds(s.blocks.reduce((a, b) => a + b, 0)), 'worst early frame ms': Math.round(Math.max(0, ...s.gaps)), 'script memory MB': Math.round(heap / 1e6) })
  stages.push(Object.fromEntries([['Page and code', s.stages[0]?.[1] ?? 0], ...s.stages.map(([text, at], i) => [text, (s.stages[i + 1]?.[1] ?? s.ready) - at]), ['First frame', s.drawn - s.ready]].map(([text, ms]) => [text, seconds(ms as number)])))
  await context.close()
}
// The local server compresses text but not .bin files, and other hosts differ, so both sizes are given. The times are for the size as sent.
const sizes = await Promise.all([...files].map(async ([url, sent]) => ({ file: new URL(url).pathname, 'sent MB': +(sent / 1e6).toFixed(2), 'gzip MB': +(gzipSync(Buffer.from(await (await fetch(url)).arrayBuffer())).length / 1e6).toFixed(2) })))
sizes.sort((a, b) => b['sent MB'] - a['sent MB'])
const middle = (l: number[]) => { const s = l.slice().sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2 }
const about = { label: flag('label', 'now'), machine: cpus()[0].model, load: +loadavg()[0].toFixed(1), backend, quality, window: has('window'), mbit, latency: LATENCY }
const sent = [...files.values()].reduce((a, b) => a + b, 0) / 1e6, pedal = middle(rows.map((r) => r['first pedal s'])), word = (ok: boolean) => ok ? 'within' : 'OVER'
console.log(JSON.stringify(about)); console.table(rows); console.log('Seconds in each step'); console.table(stages); console.table(sizes)
console.log(`First pedal: middle run ${pedal.toFixed(2)} s, ${word(pedal <= BUDGET.seconds)} the budget of ${BUDGET.seconds} s${mbit === 50 ? '' : ' (which is for 50 Mbit/s)'}`)
console.log(`First download: ${sent.toFixed(1)} MB, ${word(sent <= BUDGET.megabytes)} the budget of ${BUDGET.megabytes} MB`)
if (about.load > cpus().length) console.log(`The machine is busy (load ${about.load} on ${cpus().length} cores): do not record these times as its speed.`)
if (problems.size) console.log([...problems].join('\n'))
mkdirSync('artifacts/perf', { recursive: true }); writeFileSync(`artifacts/perf/load-${about.label}-${backend.replace(/\W/g, '')}-${quality}.json`, JSON.stringify({ about, rows, stages, sizes, problems: [...problems] }, null, 1))
await browser.close(); await server?.close()
process.exit(problems.size ? 1 : 0)
