// What does the machine do when the player stops? Pictures drawn a second and how busy the computer is, on each screen where nothing moves, and whether riding on after a pause is smooth. About a minute. Tests one thing: rest.
// Usage: npm run build && npm run perf:still -- [--city new-york] [--dist folder] [--quality low|medium|high] [--seconds 6] [--webgl] [--window]
// Fails when a stopped screen goes over its share of the page's thread. The other columns are printed and not judged:
//   page thread   the share of one core that the page's own thread is busy
//   whole page    the same for the whole process of the page, so with the worker that draws the earth
//   graphics      the process that talks to the graphics card. The card itself is not measured
import { mkdirSync, writeFileSync } from 'node:fs'
import { cpus, loadavg } from 'node:os'
import { type CDPSession, chromium, type Page } from 'playwright-core'
import { file, flag, has, inCity, label, open } from './scenes.ts'

/** Most of the page's thread, in percent (docs/frq/frq-58-no-work-the-player-cannot-see.md). */
const MOST: Record<string, number> = { paused: 5, 'plain map': 5, 'world map': 2 }
const seconds = Number(flag('seconds', '6')), quality = flag('quality', 'high'), game = await open(4198), problems = new Set<string>(), over: string[] = [], rows: Record<string, unknown>[] = []
const browser = await chromium.launch({ channel: 'chrome', headless: !has('window'), args: ['--enable-unsafe-webgpu', '--use-angle=metal', '--ignore-gpu-blocklist', '--enable-gpu', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'] })
const whole = await browser.newBrowserCDPSession(), context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 })
await context.addInitScript((q) => localStorage.setItem('bike-game', JSON.stringify({ version: 2, settings: { quality: q } })), quality)

async function fresh(): Promise<[Page, CDPSession]> {
  const page = await context.newPage(); page.on('pageerror', (e) => problems.add(e.message)); page.on('console', (m) => { if (m.type() === 'error') problems.add(m.text()) })
  const cdp = await context.newCDPSession(page); await cdp.send('Performance.enable'); return [page, cdp]
}
/** Seconds of work so far: the page's thread, all processes of pages, and the graphics process. */
async function work(cdp: CDPSession) {
  const [{ metrics }, { processInfo }] = await Promise.all([cdp.send('Performance.getMetrics'), whole.send('SystemInfo.getProcessInfo')]), sum = (type: string) => processInfo.filter((p) => p.type === type).reduce((s, p) => s + p.cpuTime, 0)
  return { at: performance.now() / 1000, thread: metrics.find((m) => m.name === 'TaskDuration')!.value, page: sum('renderer'), graphics: sum('GPU') }
}
/** `count`: how many pictures there have been. */
async function sample(name: string, page: Page, cdp: CDPSession, count: () => Promise<number>) {
  const n = await count(), a = await work(cdp); await page.waitForTimeout(seconds * 1000)
  const b = await work(cdp), m = await count(), wall = b.at - a.at, share = (k: 'thread' | 'page' | 'graphics') => +(((b[k] - a[k]) / wall) * 100).toFixed(1), most = MOST[name], thread = share('thread')
  rows.push({ screen: name, 'pictures a second': +((m - n) / wall).toFixed(1), 'page thread %': thread, 'at most': most ?? '-', 'whole page %': share('page'), 'graphics %': share('graphics') })
  if (most !== undefined && thread > most) over.push(`${name}: the page's thread is ${thread}% busy, at most ${most}%`)
}

let backend = '', settled = 0, resumed: { ordinary: number; first: number; worst: number } | null = null
try {
  {
    const [page, cdp] = await fresh(), state = (s: string) => page.evaluate((s) => (window as any).game.setState(s), s)
    await page.goto(game.at('ride=wiggle')); await page.waitForFunction(() => document.documentElement.dataset.ready === 'yes', undefined, { timeout: 90_000 }); await inCity(page)
    // Counts by standing in front of what draws: the view for the city, and the ground colour that the plain map lays down first.
    await page.evaluate(() => {
      const w = window as any, v = w.game.view, draw = v.draw.bind(v), c = CanvasRenderingContext2D.prototype, fill = c.fillRect; w.pictures = w.maps = 0
      v.draw = (...a: unknown[]) => { w.pictures++; draw(...a) }; c.fillRect = function (...a) { if (this.canvas.closest('.plain')) w.maps++; fill.apply(this, a) }
    })
    const city3d = () => page.evaluate(() => (window as any).pictures as number), both = () => page.evaluate(() => (window as any).pictures + (window as any).maps as number)
    backend = await page.evaluate(() => (window as any).game.view.backend); await page.waitForTimeout(2000)
    await sample('standing in a ride', page, cdp, city3d)
    // Tiles still on their way when the pause began are finished first. That ends, so it is told apart from rest.
    const stopped = performance.now(); await state('paused'); await page.waitForFunction(() => !(window as any).game.view.work.size, undefined, { timeout: 30_000 }); settled = +((performance.now() - stopped) / 1000).toFixed(1); await page.waitForTimeout(3000); await sample('paused', page, cdp, city3d)
    // Riding on: how long the first pictures take, beside those of the same ride a moment later.
    resumed = await page.evaluate(() => new Promise((done) => {
      const g = (window as any).game, gaps: number[] = []; let was = performance.now(); g.setState('riding')
      const tick = () => { const now = performance.now(); gaps.push(now - was); was = now; if (gaps.length < 90) requestAnimationFrame(tick); else { const later = gaps.slice(30).sort((a, b) => a - b); done({ ordinary: +later[30].toFixed(1), first: +gaps[0].toFixed(1), worst: +Math.max(...gaps.slice(0, 30)).toFixed(1) }) } }
      requestAnimationFrame(tick)
    }))
    await state('map'); await page.waitForTimeout(1000); await sample('plain map', page, cdp, both)
    await state('riding')
    if (await page.evaluate(async () => { const { game, sky } = window as any; return await game.sky.fetch() && sky.open() })) { await page.waitForTimeout(6500); await sample('over the city', page, cdp, city3d) }
    await page.close()
  }
  {
    const [page, cdp] = await fresh(); await page.goto(game.at('')); await page.waitForFunction(() => document.documentElement.dataset.map === 'yes', undefined, { timeout: 20_000 })
    // The earth is drawn in a worker, or on the page where the browser cannot.
    const [worker] = page.workers(), count = () => { const w = globalThis as any; if (w.pictures === undefined) { const p = WebGL2RenderingContext.prototype, draw = p.drawArrays; w.pictures = 0; p.drawArrays = function (...a) { w.pictures++; draw.apply(this, a) } } return w.pictures as number }
    await page.waitForTimeout(10_000) /* until what is fetched ahead for the city has come */; await sample('world map', page, cdp, () => (worker ? worker.evaluate(count) : page.evaluate(count)))
  }
} finally { await browser.close(); await game.close() }
const about = { label, ...game.about, machine: cpus()[0].model, load: +loadavg()[0].toFixed(1), backend, quality, window: has('window'), size: '1920x1080', seconds }
console.log(JSON.stringify(about)); console.table(rows); console.log(`The last tiles were built ${settled} s into the pause. Riding on after the pause, milliseconds: ${JSON.stringify(resumed)}. The graphics card's own work is not measured.`); if (problems.size) console.log([...problems].join('\n'))
mkdirSync('artifacts/perf', { recursive: true }); writeFileSync(`artifacts/perf/still-${file}.json`, JSON.stringify({ about, rows, settled, resumed, over, problems: [...problems] }, null, 1))
console.log(over.length ? `TOO BUSY:\n${over.join('\n')}` : 'Every stopped screen is within its budget.')
process.exit(over.length || problems.size ? 1 : 0)
