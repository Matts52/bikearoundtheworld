// Shared by the measuring commands that need a long ride: opens the built game in Chrome, and carries the bike in a straight line across the map and back, faster than anyone rides.
// Nobody steers and houses are no obstacle, so this says nothing about riding: it only makes the city come and go.
import { chromium, type Page } from 'playwright-core'
import { has } from './scenes.ts'

export async function openPage(quality = 'high') {
  const browser = await chromium.launch({ channel: 'chrome', headless: !has('window'), args: ['--enable-unsafe-webgpu', '--use-angle=metal', '--ignore-gpu-blocklist', '--enable-gpu', '--enable-precise-memory-info', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'] })
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 }), page = await context.newPage(), wire = await context.newCDPSession(page), problems = new Set<string>()
  page.on('pageerror', (e) => problems.add(e.message)); page.on('console', (m) => { if (m.type() === 'error') problems.add(m.text()) })
  await page.addInitScript((q) => localStorage.setItem('bike-game', JSON.stringify({ version: 1, settings: { quality: q } })), quality)
  const start = async (url: string) => { await page.goto(url); await page.waitForFunction(() => document.documentElement.dataset.ready === 'yes', undefined, { timeout: 90_000 }) }
  /** Three kinds of memory after a forced collection, MB: script, the arrays behind it (which the first leaves out), and what the renderer says it holds. */
  const memory = async () => {
    await wire.send('HeapProfiler.collectGarbage')
    const h = (await wire.send('Runtime.getHeapUsage')) as unknown as { usedSize: number; backingStorageSize?: number }, held = await page.evaluate(() => (window as any).game.view.renderer.info.memory.total as number)
    return { script: Math.round(h.usedSize / 1e6), arrays: Math.round((h.backingStorageSize ?? 0) / 1e6), graphics: Math.round(held / 1e6) }
  }
  return { page, wire, problems, start, memory, close: () => browser.close() }
}
/** Sets off. `window.carried` counts metres, frames held back for tiles, the milliseconds between frames and those of script in each. */
export const carry = (page: Page, from: [number, number], to: [number, number], speed: number) => page.evaluate(({ from, to, speed }) => {
  const g = (window as any).game, a = g.local(from), b = g.local(to), L = Math.hypot(b[0] - a[0], b[1] - a[1]), h = Math.atan2(b[1] - a[1], b[0] - a[0])
  const c = ((window as any).carried = { metres: 0, held: 0, gaps: [] as number[] })
  let s = 0, dir = 1, was = performance.now()
  g.frames.length = 0
  const tick = (now: number) => {
    const d = (speed * Math.min(100, now - was)) / 1000
    c.gaps.push(now - was); was = now; c.metres += d; s += dir * d
    if (s > L) dir = -1; if (s < 0) dir = 1
    const p = [a[0] + Math.cos(h) * s, a[1] + Math.sin(h) * s]
    g.bike.p = p; g.bike.z = g.city.ground.height(p[0], p[1]); g.bike.heading = dir > 0 ? h : h + Math.PI; g.bike.v = 9
    if (!g.nearby.ready(p)) c.held++
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
}, { from, to, speed })
export const at = (list: number[], share: number) => { const s = list.slice().sort((a, b) => a - b); return +(s[Math.min(s.length - 1, Math.floor(s.length * share))] ?? 0).toFixed(1) }
