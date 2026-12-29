// The game in Chrome, for the scripts that use its menus (menus.ts) and measure how they look (looks.ts).
import { chromium, type Page } from 'playwright-core'
import { createServer } from 'vite'

interface Pad { press(i: number): void }
export type Live = Window & { game?: { state: string; id: string; settings: { hour: number; labels: boolean } }; pad: Pad }

export async function start(city: string) {
  // Without watching: a file saved meanwhile must not reload the page under test.
  const server = await createServer({ server: { port: 5299, strictPort: false, hmr: false, watch: null }, logLevel: 'error' }); await server.listen()
  const base = server.resolvedUrls!.local[0], problems: string[] = []
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--use-angle=metal', '--ignore-gpu-blocklist', '--enable-gpu'] })
  /** A new window on the world map. `more`: what else its save holds. */
  async function open([width, height]: [number, number], settings: object = {}, more: object = {}): Promise<Page> {
    const page = await (await browser.newContext({ viewport: { width, height } })).newPage(); page.setDefaultTimeout(30_000)
    page.on('pageerror', (e) => problems.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text().slice(0, 300)) })
    await page.addInitScript(({ settings, city, more }) => {
      if (!localStorage.getItem('bike-game')) localStorage.setItem('bike-game', JSON.stringify({ version: 2, city, ...more, settings: { quality: 'low', ...settings } }))
      // A gamepad that a script can press. A button stays down for a few frames, as under a thumb.
      const buttons = Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })), pad = { connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons, index: 0, id: 'test' }; let there = false
      navigator.getGamepads = () => (there ? [pad] : []) as unknown as Gamepad[]
      ;(window as unknown as Live).pad = { press(i) { there = true; buttons[i].pressed = true; buttons[i].value = 1; setTimeout(() => { buttons[i].pressed = false; buttons[i].value = 0 }, 70) } }
    }, { settings, city, more })
    await page.goto(`${base}?seed=1`); await page.waitForFunction(() => document.documentElement.dataset.map === 'yes', undefined, { timeout: 20_000 })
    return page
  }
  return { open, server, browser, problems }
}
export const state = (p: Page, s: string) => p.waitForFunction((x) => (window as unknown as Live).game?.state === x, s, { timeout: 45_000 })
/** The world map has faded and is taken away once the ride is there. */
export const gone = (p: Page) => p.locator('.world').waitFor({ state: 'detached' })
