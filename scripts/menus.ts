// Uses every menu in Chrome: the world map, a pin, settings, credits, a ride and its pause screen, once by keys and once by a simulated gamepad, then looks for anything cut off or covered in three window sizes.
// Usage: npm run play:menus -- [--out artifacts/menus] [--city saskatoon]    Pictures go there. Stops with an error if a step fails.
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { chromium, type Page } from 'playwright-core'
import { createServer } from 'vite'

const flag = (name: string, fallback: string) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? fallback : process.argv[i + 1] }, out = flag('out', 'artifacts/menus'), city = flag('city', 'saskatoon')
mkdirSync(out, { recursive: true })
// Without watching: a file saved meanwhile must not reload the page under test.
const server = await createServer({ server: { port: 5299, strictPort: false, hmr: false, watch: null }, logLevel: 'error' }); await server.listen()
const base = server.resolvedUrls!.local[0], problems: string[] = [], began = Date.now()
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--use-angle=metal', '--ignore-gpu-blocklist', '--enable-gpu'] })
interface Pad { press(i: number): void }
type Live = Window & { game?: { state: string; id: string; settings: { hour: number; labels: boolean } }; pad: Pad }

async function open([width, height]: [number, number], settings: object = {}): Promise<Page> {
  const page = await (await browser.newContext({ viewport: { width, height } })).newPage(); page.setDefaultTimeout(30_000)
  page.on('pageerror', (e) => problems.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text().slice(0, 300)) })
  await page.addInitScript(({ settings, city }) => {
    if (!localStorage.getItem('bike-game')) localStorage.setItem('bike-game', JSON.stringify({ version: 2, city, settings: { quality: 'low', ...settings } }))
    // A gamepad that a script can press. A button stays down for a few frames, as under a thumb.
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })), pad = { connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons, index: 0, id: 'test' }; let there = false
    navigator.getGamepads = () => (there ? [pad] : []) as unknown as Gamepad[]
    ;(window as unknown as Live).pad = { press(i) { there = true; buttons[i].pressed = true; buttons[i].value = 1; setTimeout(() => { buttons[i].pressed = false; buttons[i].value = 0 }, 70) } }
  }, { settings, city })
  await page.goto(`${base}?seed=1`); await page.waitForFunction(() => document.documentElement.dataset.map === 'yes', undefined, { timeout: 20_000 })
  return page
}
const state = (p: Page, s: string) => p.waitForFunction((x) => (window as unknown as Live).game?.state === x, s, { timeout: 45_000 })
/** The world map has faded and is taken away once the ride is there. */
const gone = (p: Page) => p.locator('.world').waitFor({ state: 'detached' })
const focus = (p: Page) => p.evaluate(() => { const e = document.activeElement as HTMLElement; return e.getAttribute('aria-label') ?? (e.textContent || e.id) })
/** Anything that can be pressed and is cut off by the window or lies under something else. */
async function look(p: Page, name: string) {
  // On a busy machine the menu may still be sliding in.
  await p.waitForTimeout(700); await p.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.getTiming().iterations === Infinity))
  const bad = await p.evaluate(() => [...document.querySelectorAll<HTMLElement>('#ui button, #ui .words b, #ui .speed b')].flatMap((e) => {
    const r = e.getBoundingClientRect(); if (!e.offsetParent || !r.width || e.closest('[inert]') || getComputedStyle(e).visibility === 'hidden') return []
    const what = (e.getAttribute('aria-label') ?? e.textContent ?? '').slice(0, 30), box = e.closest('.scrolls')?.getBoundingClientRect()
    if (box && (r.bottom > box.bottom || r.top < box.top)) return [] // scrolls into view
    if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) return [`${what}: cut off`]
    const top = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2)
    return e.matches('button') && top && !e.contains(top) && !top.contains(e) && !top.closest('.menu.open') /* the open menu lies over the map; the list beside it has the same cities */ ? [`${what}: under ${top.className || top.tagName}`] : []
  }))
  await p.screenshot({ path: `${out}/${name}.png` }); for (const b of bad) problems.push(`${name}: ${b}`)
}
const pad = async (p: Page, ...buttons: number[]) => { for (const b of buttons) { await p.evaluate((i) => (window as unknown as Live).pad.press(i), b); await p.waitForTimeout(160) } }
const KEYS = 'by keys', PAD = 'by gamepad'

/** By keys: settings and credits on the map, one press to ride, pause, the plain way back. */
async function byKeys() {
  const p = await open([1280, 720]), name = await focus(p); assert.match(name, /^Ride in /, 'the last city has the focus')
  await look(p, 'map')
  await p.keyboard.press('ArrowRight'); assert.notEqual(await focus(p), name, 'an arrow goes to another city')
  await p.getByRole('button', { name: 'Menu' }).focus(); await p.keyboard.press('Enter'); await p.waitForFunction(() => { const e = document.getElementById('hour'); e?.focus(); return e && document.activeElement === e }) /* not before the menu has begun to open */
  const before = await p.locator('output[for=hour]').innerText(); await p.keyboard.press('ArrowRight'); assert.notEqual(await p.locator('output[for=hour]').innerText(), before, 'the clock moves'); await look(p, 'settings')
  await p.locator('#menu-credits').focus(); await p.keyboard.press('Enter'); await p.waitForFunction(() => document.querySelectorAll('.made li').length > 12); assert.match(await p.locator('.menu').innerText(), /Figtree[\s\S]*NASA/); await look(p, 'credits')
  await p.locator('#menu-about').focus(); await p.keyboard.press('Enter'); assert.match(await p.locator('.menu').innerText(), /What is invented/)
  await p.keyboard.press('Escape'); assert.equal(await p.locator('.menu.open').count(), 0, 'Escape folds the menu')
  await p.locator(`.pin[data-city=${city}]`).focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(1500); await p.screenshot({ path: `${out}/flight.png` }).catch(() => {}) /* the page is busy with the city */
  await state(p, 'riding'); assert.equal(await p.evaluate(() => (window as unknown as Live).game!.settings.hour), 14.75); await gone(p); await look(p, 'ride')
  await p.keyboard.press('h'); await p.waitForTimeout(150); assert.equal(await p.evaluate(() => (window as unknown as Live).game!.settings.labels), false); await p.keyboard.press('h')
  await p.keyboard.press('Escape'); await state(p, 'paused'); assert.equal(await focus(p), 'Ride on'); await look(p, 'paused')
  await p.keyboard.press('Enter'); await state(p, 'riding')
  await p.keyboard.press('m'); await state(p, 'map'); await p.waitForTimeout(500); await p.screenshot({ path: `${out}/city-map.png` }); await p.keyboard.press('m'); await state(p, 'riding')
  await p.context().close(); console.log(`ok   ${KEYS}: map, menu, credits, ride, hide, pause, city map`)
}
/** By gamepad alone, from the map to a ride, its pause screen, the menu there, and back to the world. */
async function byPad() {
  const p = await open([1280, 720]); await pad(p, 15, 14)
  await pad(p, 5); assert.equal(await focus(p), 'Menu', 'the shoulder goes to the menu'); await pad(p, 0); assert.equal(await p.locator('.menu.open').count(), 1); await pad(p, 1); assert.equal(await p.locator('.menu.open').count(), 0)
  await p.locator(`.pin[data-city=${city}]`).focus(); await pad(p, 0); await state(p, 'riding'); await gone(p)
  await pad(p, 9); await state(p, 'paused'); await p.getByRole('button', { name: 'Menu' }).focus(); await pad(p, 0); await look(p, 'paused-menu'); await pad(p, 1); assert.equal(await p.locator('.menu.open').count(), 0); await pad(p, 1); await state(p, 'riding')
  await pad(p, 9); await state(p, 'paused'); await p.getByRole('button', { name: 'Another city' }).focus(); await pad(p, 0); await p.waitForFunction(() => document.documentElement.dataset.map === 'yes' && !(window as unknown as Live).game)
  await p.context().close(); console.log(`ok   ${PAD}: map, menu, ride, pause, back to the world`)
}
async function small() {
  for (const [name, size, more] of [['phone', [390, 844], {}], ['wide-large-text', [1920, 1080], { bigText: true }]] as const) {
    const p = await open([...size], more); await look(p, `${name}-map`); await p.getByRole('button', { name: 'Menu' }).click(); await look(p, `${name}-menu`); await p.keyboard.press('Escape')
    await p.locator(`.cities [data-city=${city}]`).click(); await state(p, 'riding'); await gone(p); await look(p, `${name}-ride`); await p.getByRole('button', { name: 'Pause' }).click(); await state(p, 'paused'); await look(p, `${name}-paused`); await p.context().close()
    console.log(`ok   ${name}: nothing cut off`)
  }
}
let failed = ''
try { await byKeys(); await byPad(); await small() } catch (e) { failed = (e as Error).stack ?? String(e) }
await browser.close(); await server.close()
if (problems.length) console.error([...new Set(problems)].join('\n')); if (failed) console.error(failed)
console.log(`Pictures in ${out}, ${((Date.now() - began) / 1000).toFixed(0)} s`)
process.exit(problems.length || failed ? 1 : 0)
