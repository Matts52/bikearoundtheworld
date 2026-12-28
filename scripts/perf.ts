// Measures the real time per frame, with the 60 Hz limit of the screen lifted, on fixed places and one fixed ride. About 35 seconds.
// Usage: npm run perf -- [--only valencia,market] [--url http://...] [--quality low|medium|high] [--light day|golden|fog|dusk] [--webgl] [--window] [--label name] [--city new-york]
// Measures the production build in dist/ (run npm run build first) unless --url names another one, for comparing two builds.
// Numbers from one run move with whatever else the machine is doing: alternate the two builds and repeat before comparing.
import { mkdirSync, writeFileSync } from 'node:fs'
import { cpus, loadavg } from 'node:os'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const flag = (name: string, fallback = '') => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? fallback : process.argv[i + 1] ?? '' }
const has = (name: string) => process.argv.includes(`--${name}`)
/** Dense streets first, then the Wiggle ridden by the pilot, which also loads new ground. */
const SCENES: [string, string, number][] = flag('city') === 'new-york' ? [
  ['chrystie', 'ride=-73.9934,40.7199&look=240', 4], ['2nd-av', 'ride=-73.9907,40.7235&look=60', 4], ['bridge', 'ride=-73.9720,40.7135&look=160', 4], ['own-ride', 'ride=own&auto', 10],
] : [
  ['valencia', 'ride=-122.42178,37.7646&look=265', 4], ['market', 'ride=-122.4238,37.7715&look=40', 4], ['scott', 'ride=-122.4354,37.7731&look=85', 4], ['wiggle', 'ride=wiggle&auto', 10],
  ['montgomery', 'ride=-122.4022,37.7887&look=40', 4], ['embarcadero', 'ride=-122.38791,37.78459&look=95', 4], ['chinatown', 'ride=-122.4061,37.7942&look=90', 4], ['bayside', 'ride=embarcadero&auto', 10],
]
const server = flag('url') ? null : await preview({ preview: { port: 5299, strictPort: false }, logLevel: 'error' }), base = flag('url') || server!.resolvedUrls!.local[0]
const browser = await chromium.launch({ channel: 'chrome', headless: !has('window'), args: ['--enable-unsafe-webgpu', '--use-angle=metal', '--ignore-gpu-blocklist', '--enable-gpu', '--disable-gpu-vsync', '--disable-frame-rate-limit', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'] })
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 }), problems = new Set<string>()
page.on('pageerror', (e) => problems.add(e.message)); page.on('console', (m) => { if (m.type() === 'error') problems.add(m.text()) })
const quality = flag('quality', 'high'), light = flag('light', 'day')
await page.addInitScript((s) => localStorage.setItem('bike-game', JSON.stringify({ version: 1, settings: s })), { quality, light })
const rows: Record<string, unknown>[] = []
let backend = ''
const only = flag('only').split(',').filter(Boolean)
for (const [name, query, seconds] of SCENES.filter(([n]) => !only.length || only.includes(n))) {
  await page.goto(`${base}?seed=1${flag('city') && `&city=${flag('city')}`}&${query}${has('webgl') ? '&webgl' : ''}`)
  await page.waitForFunction(() => document.documentElement.dataset.ready === 'yes', undefined, { timeout: 90_000 })
  await page.waitForTimeout(1500)
  const r = await page.evaluate((ms) => new Promise<{ gaps: number[]; script: number[]; calls: number; triangles: number; backend: string }>((done) => {
    const g = (window as any).game, gaps: number[] = [], end = performance.now() + ms
    let was = performance.now(), calls = 0, triangles = 0
    g.frames.length = 0
    const tick = (now: number) => { gaps.push(now - was); was = now; calls = Math.max(calls, g.view.info.calls); triangles = Math.max(triangles, g.view.info.triangles); if (now < end) requestAnimationFrame(tick); else done({ gaps: gaps.slice(3), script: g.frames.slice(), calls, triangles, backend: g.view.backend }) }
    requestAnimationFrame(tick)
  }), seconds * 1000)
  const at = (l: number[], q: number) => { const s = l.slice().sort((a, b) => a - b); return +(s[Math.min(s.length - 1, Math.floor(s.length * q))] ?? 0).toFixed(1) }
  backend = r.backend
  rows.push({ scene: name, mean: +(r.gaps.reduce((a, b) => a + b, 0) / r.gaps.length).toFixed(1), median: at(r.gaps, 0.5), p95: at(r.gaps, 0.95), p99: at(r.gaps, 0.99), worst: at(r.gaps, 1), script: at(r.script, 0.5), calls: r.calls, triangles: r.triangles })
}
const about = { label: flag('label', 'now'), machine: cpus()[0].model, load: +loadavg()[0].toFixed(1), backend, quality, light, window: has('window'), size: '1920x1080' }
console.log(JSON.stringify(about)); console.table(rows); if (problems.size) console.log([...problems].join('\n'))
mkdirSync('artifacts/perf', { recursive: true }); writeFileSync(`artifacts/perf/${about.label}-${backend.replace(/\W/g, '')}-${quality}-${light}.json`, JSON.stringify({ about, rows, problems: [...problems] }, null, 1))
await browser.close(); await server?.close()
process.exit(problems.size ? 1 : 0)
