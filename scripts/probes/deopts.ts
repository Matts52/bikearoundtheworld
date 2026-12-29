// Which of our functions does the browser keep compiling again? For BUG-58: a tenth of a core goes to its compiler threads at speed, and a thirtieth standing.
// V8 makes fast code for a function from what it has seen it do; when the function then does something else, the fast code is thrown away ("deoptimised") and made again.
// Lists the functions thrown away most often, with V8's reason, standing and at speed. Counts, so they hold on a busy machine.
// Usage: npx vite build --minify false --outDir artifacts/dist-profile && node scripts/probes/deopts.ts --dist artifacts/dist-profile [--city new-york] [--speeds 0,11.4] [--metres 200] [--top 25]
// Chrome runs without its sandbox here, so that V8 can write its log: a local build only.
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { flag } from './browser.ts'

const city = flag('city', 'sf-wiggle'), q = city === 'sf-wiggle' ? '' : `city=${city}&`, speeds = flag('speeds', '0,11.4').split(',').map(Number), metres = Number(flag('metres', '200')), top = Number(flag('top', '25')), dist = flag('dist', 'dist')
if (!existsSync(`${dist}/index.html`)) { console.error(`No build in ${dist}`); process.exit(1) }
const server = await preview({ build: { outDir: dist }, preview: { port: 5391, strictPort: false }, logLevel: 'error' }), base = server.resolvedUrls!.local[0]
const source = new Map<string, string[]>(), lineOf = (file: string, n: number) => { const path = `${dist}/assets/${file}`; if (!source.has(file)) source.set(file, existsSync(path) ? readFileSync(path, 'utf8').split('\n') : []); return (source.get(file)![n - 1] ?? '').trim().slice(0, 90) }
for (const speed of speeds) {
  const dir = resolve(`artifacts/perf/v8-${speed}`); rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true })
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--use-angle=metal', '--ignore-gpu-blocklist', '--enable-gpu', '--disable-renderer-backgrounding', '--no-sandbox', `--js-flags=--log-deopt --logfile=${dir}/v8.log --logfile-per-isolate`] })
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } }), page = await context.newPage()
  await page.addInitScript(() => localStorage.setItem('bike-game', JSON.stringify({ version: 1, settings: { quality: 'high', light: 'day' } })))
  await page.goto(`${base}?seed=1&${q}ride=wiggle`); await page.waitForFunction(() => document.documentElement.dataset.ready === 'yes', undefined, { timeout: 120_000 })
  const quiet = async () => { await page.waitForFunction(() => { const g = (window as any).game; return !g.view.building && !g.nearby.coming.size }, undefined, { timeout: 30_000 }); await page.waitForTimeout(3000) }
  await quiet()
  await page.evaluate(({ speed, metres }) => {
    const w = window as any, g = w.game; g.view.pace.add = () => false; g.ridePilot(); const line = g.pilot.line; let was = performance.now(); w.gone = speed ? 5 : 5 + metres / 2; if (!speed) g.view.cut()
    const tick = (t: number) => { const s = Math.min(line.length - 30, w.gone + (speed * Math.min(100, t - was)) / 1000); was = t; const at = line.place(s); g.bike.p = [...at.p]; g.bike.z = g.city.ground.height(at.p[0], at.p[1]); g.bike.heading = at.heading; g.bike.v = speed; if (g.guide) g.guide.s = s; w.gone = s; requestAnimationFrame(tick) }
    requestAnimationFrame(tick)
  }, { speed, metres })
  if (!speed) await quiet(); else await page.waitForTimeout(1000)
  // V8's clock in the log runs from the start of each thread of script; what is thrown away before this moment is the start and does not count.
  const seconds = speed ? (metres - speed) / speed : 12, from = await page.evaluate(() => performance.now() * 1000)
  await page.waitForTimeout(seconds * 1000); await browser.close()
  // code-deopt,<microseconds>,<size>,<address>,<inlining>,<offset>,<kind>,<where>,<reason>
  const seen = new Map<string, { n: number; why: Map<string, number> }>(); let all = 0, files = 0
  for (const f of readdirSync(dir)) { files++; for (const l of readFileSync(`${dir}/${f}`, 'utf8').split('\n')) { if (!l.startsWith('code-deopt,')) continue; const p = l.split(','), t = Number(p[1]), where = p[7] ?? '?', why = p.slice(8).join(',') || '?'; if (t < from) continue; all++; const m = where.match(/([\w.-]+\.js):(\d+):(\d+)/), key = m ? `${m[1].replace(/-[\w-]{8}\.js$/, '')}:${m[2]}  ${lineOf(m[1], Number(m[2]))}` : where; const e = seen.get(key) ?? { n: 0, why: new Map() }; e.n++; e.why.set(why, (e.why.get(why) ?? 0) + 1); seen.set(key, e) } }
  console.log(`\n## ${speed} m/s: fast code thrown away ${all} times in ${seconds.toFixed(0)} s, ${(all / seconds).toFixed(1)} a second, at ${seen.size} places (${files} logs)`)
  console.table([...seen].sort((a, b) => b[1].n - a[1].n).slice(0, top).map(([where, e]) => ({ times: e.n, where, why: [...e.why].sort((a, b) => b[1] - a[1])[0][0].slice(0, 44) })))
}
await server.close(); process.exit(0)
