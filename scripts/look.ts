// Looks at places with a camera of its own: node scripts/look.ts <out> <city> <light> name:lon,lat,degrees (1000 and more: from the way the street runs)[,ahead,left,up,pitch,fov] ... For judging fronts; no words on the screen.
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const [out, city, light, ...views] = process.argv.slice(2); mkdirSync(out, { recursive: true })
const server = await createServer({ server: { port: 5260, strictPort: false, hmr: false }, logLevel: 'error' }); await server.listen()
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--use-angle=metal', '--ignore-gpu-blocklist', '--enable-gpu'] })
try {
  const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 })).newPage(), said = new Set<string>()
  page.on('pageerror', (e) => said.add(`error: ${e.message}`)); page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) said.add(m.text().slice(0, 700)) })
  await page.addInitScript((l) => localStorage.setItem('bike-game', JSON.stringify({ version: 1, settings: { light: l, quality: 'high', cars: 'off', people: 'off', bikes: 'off' } })), light)
  for (const v of views) {
    const [name, rest] = v.split(':'), [lon, lat, look, ahead = 0, left = 0, up = 1.7, pitch = 0, fov = 62] = rest.split(',').map(Number)
    await page.goto(`${server.resolvedUrls!.local[0]}?city=${city}&seed=1&ride=${lon},${lat}&look=${look % 1000}${process.env.WEBGL ? '&webgl' : ''}`)
    await page.waitForFunction(() => document.documentElement.dataset.ready === 'yes', undefined, { timeout: 120_000 }).catch(() => said.add('never ready'))
    await page.addStyleTag({ content: 'body * { visibility: hidden !important } #view, body > canvas { visibility: visible !important }' })
    await page.evaluate(({ look, ahead, left, up, pitch, fov }) => {
      const g = (window as any).game, r = g.view.renderer, render = r.render.bind(r), h = look >= 1000 ? g.bike.heading + ((look - 1000) * Math.PI) / 180 : (look * Math.PI) / 180, p = [...g.bike.p], x = p[0] + Math.cos(h) * ahead - Math.sin(h) * left, y = p[1] + Math.sin(h) * ahead + Math.cos(h) * left, z = g.city.ground.height(p[0], p[1]) + up, e = (pitch * Math.PI) / 180
      r.render = (scene: any, camera: any) => { if (scene === g.view.scene) { g.view.rider.group.visible = false; camera.position.set(x, z, -y); camera.fov = fov; camera.updateProjectionMatrix(); camera.lookAt(x + Math.cos(h) * Math.cos(e) * 10, z + Math.sin(e) * 10, -(y + Math.sin(h) * Math.cos(e) * 10)) } return render(scene, camera) }
    }, { look, ahead, left, up, pitch, fov })
    await page.waitForTimeout(4500); await page.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 88 })
    console.log(name, JSON.stringify(await page.evaluate(() => { const g = (window as any).game; return { ...g.view.info, backend: g.view.backend } })))
  }
  if (said.size) console.log([...said].slice(0, 12).join('\n'))
} finally { await browser.close(); await server.close() }
process.exit()
