// Shared by the probes: serves a build, opens hidden Chrome on the real graphics card, and reads flags.
import { existsSync } from 'node:fs'
import { loadavg } from 'node:os'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

export const flag = (name: string, fallback = '') => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? fallback : process.argv[i + 1] ?? fallback }
export const has = (name: string) => process.argv.includes(`--${name}`)
/** The value at a share of a sorted copy of a list: 0.5 is the middle, 1 the largest. */
export const at = (list: number[], share: number) => { const s = list.slice().sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(s.length * share))] ?? 0 }
export const load = () => loadavg().map((x) => +x.toFixed(1))

/** Serves `--dist` (default dist/) and opens Chrome. `free` lifts the screen's 60 Hz limit. Close both with `close`. */
export async function open(free = false) {
  const dist = flag('dist', 'dist')
  if (!existsSync(`${dist}/index.html`)) { console.error(`No build in ${dist}. Run: npm run build`); process.exit(1) }
  const server = await preview({ build: { outDir: dist }, preview: { port: 5390, strictPort: false }, logLevel: 'error' })
  const browser = await chromium.launch({ channel: 'chrome', headless: !has('window'), args: ['--enable-unsafe-webgpu', '--use-angle=metal', '--ignore-gpu-blocklist', '--enable-gpu', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--enable-precise-memory-info', ...(free ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : [])] })
  return { browser, base: server.resolvedUrls!.local[0], close: async () => { await browser.close(); await server.close() } }
}
/** A page at 1920 by 1080 with the picture settings fixed, so runs can be compared. */
export async function page(browser: Awaited<ReturnType<typeof open>>['browser'], quality = 'high', dpr = 1) {
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: dpr }), p = await context.newPage()
  await p.addInitScript((q) => localStorage.setItem('bike-game', JSON.stringify({ version: 1, settings: { quality: q, light: 'day' } })), quality)
  return { page: p, context, ready: async (url: string) => { await p.goto(url); await p.waitForFunction(() => document.documentElement.dataset.ready === 'yes', undefined, { timeout: 120_000 }) } }
}
