// Measures the real time per frame, with the 60 Hz limit of the screen lifted, on fixed places and one fixed ride. About a minute: three still places and one ride. Tests one thing: is riding smooth?
// Usage: npm run perf -- [--only valencia,market] [--all: every place of the city, a minute and a half more] [--city saskatoon] [--dist artifacts/baseline/dist] [--url http://...] [--quality low|medium|high] [--light day|golden|dusk] [--weather own|clear|cloud|fog|snow|dust] [--webgl] [--window] [--label name]
// Measures the production build in dist/ (run npm run build first), or the one in the folder after --dist, or the one at --url, for comparing two builds.
// The places are in scripts/scenes.ts, a list for each city.
// Numbers from one run move with whatever else the machine is doing: alternate the two builds and repeat before comparing.
import { mkdirSync, writeFileSync } from 'node:fs'
import { cpus, loadavg } from 'node:os'
import { chromium } from 'playwright-core'
import { city, file, flag, has, inCity, label, open, placesOf } from './scenes.ts'

const { scenes } = placesOf(city), game = await open(5299)
const browser = await chromium.launch({ channel: 'chrome', headless: !has('window'), args: ['--enable-unsafe-webgpu', '--use-angle=metal', '--ignore-gpu-blocklist', '--enable-gpu', '--disable-gpu-vsync', '--disable-frame-rate-limit', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'] })
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 }), problems = new Set<string>()
page.on('pageerror', (e) => problems.add(e.message)); page.on('console', (m) => { if (m.type() === 'error') problems.add(m.text()) })
const quality = flag('quality', 'high'), light = flag('light', 'day'), weather = flag('weather', 'own')
await page.addInitScript((s) => localStorage.setItem('bike-game', JSON.stringify({ version: 1, settings: s })), { quality, light, much: 1, weatherIn: { [city]: weather } })
const rows: Record<string, unknown>[] = []
let backend = ''
const only = flag('only').split(',').filter(Boolean)
const still = scenes.filter(([, q]) => !q.includes('auto')).slice(0, 3), ride = scenes.filter(([, q]) => q.includes('auto')).slice(0, 1), few = has('all') || only.length ? scenes : [...still, ...ride]
for (const [name, query, seconds] of few.filter(([n]) => !only.length || only.includes(n))) {
  await page.goto(game.at(query))
  await page.waitForFunction(() => document.documentElement.dataset.ready === 'yes', undefined, { timeout: 90_000 })
  await inCity(page)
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
const about = { label, ...game.about, machine: cpus()[0].model, load: +loadavg()[0].toFixed(1), backend, quality, light, weather, window: has('window'), size: '1920x1080' }
console.log(JSON.stringify(about)); console.table(rows); if (problems.size) console.log([...problems].join('\n'))
mkdirSync('artifacts/perf', { recursive: true }); writeFileSync(`artifacts/perf/${file}-${backend.replace(/\W/g, '')}-${quality}-${light}.json`, JSON.stringify({ about, rows, problems: [...problems] }, null, 1))
await browser.close(); await game.close()
process.exit(problems.size ? 1 : 0)
