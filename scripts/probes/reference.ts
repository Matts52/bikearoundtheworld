// What a web game asks of the browser: downloads, draw calls, passes and memory, counted from outside. Made to measure the game in docs/research/12.
// Usage: node scripts/probes/reference.ts [url] [--shots dir]     About 45 s. Pictures of other people's games stay out of the repository.
import { mkdirSync } from 'node:fs'
import { loadavg } from 'node:os'
import { chromium } from 'playwright-core'

const args = process.argv.slice(2), at = args.indexOf('--shots'), shots = at < 0 ? '' : args[at + 1], url = args.find((a) => /^https?:/.test(a)) ?? 'https://bikenyc.netlify.app/'
if (shots) mkdirSync(shots, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--use-angle=metal', '--ignore-gpu-blocklist', '--enable-gpu'] })
const page = await (await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 })).newPage(), wire = await page.context().newCDPSession(page)
let bytes = 0, files = 0
await wire.send('Network.enable'); wire.on('Network.loadingFinished', (e) => { bytes += e.encodedDataLength; files++ })
await page.addInitScript(() => {
  const w = globalThis as any, s = (w.seen = { draws: 0, indirect: 0, passes: 0, compute: 0, textures: 0, buffers: 0, gaps: [] as number[] })
  const wrap = (type: any, names: string[], see: (a: any[]) => void) => { if (type) for (const k of names) { const real = type.prototype[k]; if (real) type.prototype[k] = function (...a: any[]) { see(a); return real.apply(this, a) } } }
  wrap(w.GPURenderPassEncoder, ['draw', 'drawIndexed'], () => { s.draws++ }); wrap(w.GPURenderPassEncoder, ['drawIndirect', 'drawIndexedIndirect'], () => { s.indirect++ })
  wrap(w.GPUCommandEncoder, ['beginRenderPass'], () => { s.passes++ }); wrap(w.GPUCommandEncoder, ['beginComputePass'], () => { s.compute++ })
  /** Bytes a dot, near enough: 1 for the common compressed kinds, though BC1 and BC4 take half. */
  const dot = (f: string) => { const parts = /^rgba/.test(f) ? 4 : /^rg/.test(f) ? 2 : 1; return /^(bc|etc|eac|astc)/.test(f) ? (/^bc[14]/.test(f) ? 0.5 : 1) : /32/.test(f) ? 4 * parts : /16/.test(f) ? 2 * parts : /8/.test(f) ? parts : 4 }
  const keep = (name: string, tally: 'textures' | 'buffers', size: (d: any) => number) => { const type = w.GPUDevice?.prototype; if (!type) return; const real = type[name]; type[name] = function (d: any) { const made = real.call(this, d), n = size(d), drop = made.destroy; let held = true; s[tally] += n; made.destroy = function () { if (held) { held = false; s[tally] -= n } return drop.call(this) }; return made } }
  keep('createBuffer', 'buffers', (d) => d.size)
  keep('createTexture', 'textures', (d) => { const z = d.size[Symbol.iterator] ? [...d.size] : [d.size.width, d.size.height, d.size.depthOrArrayLayers]; return z[0] * (z[1] ?? 1) * (z[2] ?? 1) * dot(d.format) * (d.sampleCount ?? 1) * ((d.mipLevelCount ?? 1) > 1 ? 4 / 3 : 1) })
  let was = 0; const tick = (t: number) => { if (was) s.gaps.push(t - was); was = t; requestAnimationFrame(tick) }; requestAnimationFrame(tick)
})
const rows: Record<string, string | number>[] = [], began = Date.now()
const look = async (moment: string) => {
  const s = await page.evaluate(() => { const s = (globalThis as any).seen, copy = { ...s, gaps: [...s.gaps] }; s.draws = s.indirect = s.passes = s.compute = 0; s.gaps = []; return copy }), n = Math.max(1, s.gaps.length), g = s.gaps.sort((a: number, b: number) => a - b), each = (x: number) => +(x / n).toFixed(1)
  rows.push({ moment, s: Math.round((Date.now() - began) / 1000), 'sent MB': +(bytes / 1e6).toFixed(1), files, draws: each(s.draws), indirect: each(s.indirect), passes: each(s.passes), compute: each(s.compute), 'textures MB': Math.round(s.textures / 1e6), 'buffers MB': Math.round(s.buffers / 1e6), 'frame ms': +(g[g.length >> 1] ?? 0).toFixed(1), '99th': +(g[Math.floor(g.length * 0.99)] ?? 0).toFixed(1) })
  if (shots) await page.screenshot({ path: `${shots}/${moment}.jpg`, type: 'jpeg', quality: 70 })
}
await page.goto(url, { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(3000); await look('opening'); await page.waitForTimeout(6000); await look('loading')
await page.keyboard.press('Enter'); await page.waitForTimeout(8000); await look('pressed'); await page.mouse.click(960, 800); await page.waitForTimeout(6000); await look('clicked')
await page.keyboard.down('w'); await page.waitForTimeout(8000); await look('riding'); await page.waitForTimeout(6000); await look('riding-on')
console.table(rows); console.log(`Load ${loadavg()[0].toFixed(0)}. Counts hold; times do not on a busy machine.`)
await browser.close()
