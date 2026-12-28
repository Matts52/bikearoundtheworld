// The start the player really gets since the world map came: open the page, see the map, press the chosen city, ride.
// The line is held to 50 Mbit/s with 40 ms each way. Two presses are timed: at once, and after six idle seconds,
// when the quiet prefetch (src/ui/main.ts, `soon`) has had time to fetch the game's code and the city's first files.
// Usage: node scripts/probes/player-start.ts [--city sf-wiggle] [--runs 3] [--window]
import { flag, load, open } from './browser.ts'

const city = flag('city', 'sf-wiggle'), runs = Number(flag('runs', '3'))
const { browser, base, close } = await open(), rows: Record<string, number | string>[] = []
for (let run = 0; run < runs; run++) {
  for (const wait of [0, 6000]) {
    const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 }) // empty cache
    const page = await context.newPage(), wire = await context.newCDPSession(page)
    await wire.send('Network.enable')
    await wire.send('Network.emulateNetworkConditions', { offline: false, latency: 40, downloadThroughput: (50 * 1e6) / 8, uploadThroughput: (50 * 1e6) / 8 })
    let bytes = 0, files = 0
    wire.on('Network.loadingFinished', (e) => { bytes += e.encodedDataLength; files++ })
    await page.addInitScript(() => {
      const seen = { blocks: [] as { at: number; ms: number }[], map: 0 }
      ;(window as any).seen = seen
      new PerformanceObserver((l) => { for (const e of l.getEntries()) seen.blocks.push({ at: e.startTime, ms: e.duration }) }).observe({ type: 'longtask', buffered: true })
      new MutationObserver(() => { if (!seen.map && (document.documentElement?.dataset.map === 'yes' || document.querySelector('main.world.plain'))) seen.map = performance.now() }).observe(document, { subtree: true, childList: true, attributes: true })
    })
    await page.goto(`${base}?city=${city}`)
    await page.waitForFunction(() => (window as any).seen?.map > 0, undefined, { timeout: 60_000 })
    const toMap = { bytes, files }
    if (wait) await page.waitForTimeout(wait)
    // Press the chosen city's pin. `ready`: play() has returned and the loading bar is gone. `riding`: the arrival flight is down.
    const press = await page.evaluate(() => new Promise<{ ready: number; riding: number; blocks: number[] }>((done) => {
      const t0 = performance.now(), n0 = (window as any).seen.blocks.length, out = { ready: 0, riding: 0, blocks: [] as number[] }
      ;(document.querySelector('button.pin.on') as HTMLButtonElement).click()
      const tick = () => {
        const g = (window as any).game
        if (!out.ready && document.documentElement.dataset.ready === 'yes') out.ready = performance.now() - t0
        if (g?.state === 'riding' && !g.busy) { out.riding = performance.now() - t0; out.blocks = (window as any).seen.blocks.slice(n0).map((b: { ms: number }) => b.ms); requestAnimationFrame(() => done(out)) } else requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    }))
    const early = await page.evaluate(() => (window as any).seen.blocks as { at: number; ms: number }[])
    rows.push({
      press: wait ? 'after 6 s idle' : 'at once', 'map s': +((await page.evaluate(() => (window as any).seen.map)) / 1000).toFixed(2),
      'press to ready s': +(press.ready / 1000).toFixed(2), 'press to riding s': +(press.riding / 1000).toFixed(2),
      'longest block ms': Math.round(Math.max(0, ...press.blocks)), 'MB to map': +(toMap.bytes / 1e6).toFixed(2), 'MB in all': +(bytes / 1e6).toFixed(2), requests: files,
    })
    await page.close(); await context.close()
  }
}
console.log(JSON.stringify({ city, load: load() }))
console.table(rows)
await close(); process.exit(0)
