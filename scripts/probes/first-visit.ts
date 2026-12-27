// A visit as the player has it: open the page, wait for the title screen, press the main button, wait until riding. Then the same again with the browser's cache full.
// The line is held to 50 Mbit/s with 40 ms each way, as in perf:load. Usage: node scripts/probes/first-visit.ts [--city saskatoon] [--runs 3]
import { flag, load, open } from './browser.ts'

const city = flag('city', 'sf-wiggle'), runs = Number(flag('runs', '3'))
const { browser, base, close } = await open(), rows: Record<string, number | string>[] = []
for (let run = 0; run < runs; run++) {
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 }) // a new context has an empty cache
  for (const visit of ['first', 'second']) {
    const page = await context.newPage(), wire = await context.newCDPSession(page)
    await wire.send('Network.enable'); await wire.send('Network.emulateNetworkConditions', { offline: false, latency: 40, downloadThroughput: (50 * 1e6) / 8, uploadThroughput: (50 * 1e6) / 8 })
    let bytes = 0, files = 0
    wire.on('Network.loadingFinished', (e) => { bytes += e.encodedDataLength; files++ })
    await page.addInitScript(() => {
      const seen = { blocks: [] as { at: number; ms: number }[], title: 0, stages: [] as [string, number][] }
      ;(window as any).seen = seen
      new PerformanceObserver((l) => { for (const e of l.getEntries()) seen.blocks.push({ at: e.startTime, ms: e.duration }) }).observe({ type: 'longtask', buffered: true })
      new MutationObserver(() => { const text = document.querySelector('.loading p')?.textContent; if (text && text !== seen.stages.at(-1)?.[0]) seen.stages.push([text, performance.now()]); if (document.documentElement?.dataset.ready === 'yes' && !seen.title) seen.title = performance.now() }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-ready'] })
    })
    await page.goto(`${base}?city=${city}`)
    await page.waitForFunction(() => (window as any).seen?.title > 0, undefined, { timeout: 120_000 })
    await page.waitForTimeout(1500)
    const seen = await page.evaluate(() => (window as any).seen as { blocks: { at: number; ms: number }[]; title: number; stages: [string, number][] }), toTitle = { bytes, files }
    // Press the main button: time until the ride is live and has drawn a frame.
    const press = await page.evaluate(() => new Promise<{ ms: number; blocks: number[] }>((done) => {
      const g = (window as any).game, t0 = performance.now(), n0 = (window as any).seen.blocks.length
      ;(document.querySelector('button.main') as HTMLButtonElement).click()
      const tick = () => { if (g.state === 'riding' && !g.busy) requestAnimationFrame(() => done({ ms: performance.now() - t0, blocks: (window as any).seen.blocks.slice(n0).map((b: { ms: number }) => b.ms) })); else requestAnimationFrame(tick) }
      requestAnimationFrame(tick)
    }))
    const early = seen.blocks.filter((b) => b.at < seen.title).map((b) => b.ms)
    rows.push({ visit, 'title s': +(seen.title / 1000).toFixed(2), 'longest block before it ms': Math.round(Math.max(0, ...early)), 'blocked before it s': +(early.reduce((a, b) => a + b, 0) / 1000).toFixed(2), 'press to riding s': +(press.ms / 1000).toFixed(2), 'longest block after press ms': Math.round(Math.max(0, ...press.blocks)), 'MB to title': +(toTitle.bytes / 1e6).toFixed(2), 'requests to title': toTitle.files })
    if (run === 0 && visit === 'first') console.log('seconds in each step:', seen.stages.map(([t, at], i) => `${t} ${(((seen.stages[i + 1]?.[1] ?? seen.title) - at) / 1000).toFixed(2)}`).join(' | '))
    await page.close()
  }
  await context.close()
}
console.log(JSON.stringify({ city, load: load() })); console.table(rows)
await close(); process.exit(0)
