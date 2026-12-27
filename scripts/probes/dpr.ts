// The same fixed place at one and at two screen dots per CSS pixel, and at each picture level, with the 60 Hz limit off.
// If the time between frames stays beside script time while four times the dots are drawn, this way of timing cannot see the graphics card: read it so.
// Usage: node scripts/probes/dpr.ts [--webgl]
import { at, has, load, open, page as newPage } from './browser.ts'

const { browser, base, close } = await open(true), rows: Record<string, unknown>[] = []
for (const round of [1, 2]) for (const [dpr, quality] of [[1, 'high'], [2, 'high'], [2, 'medium'], [2, 'low'], [1, 'low']] as const) {
  const { page, context, ready } = await newPage(browser, quality, dpr)
  await ready(`${base}?seed=1&ride=-122.42178,37.7646&look=265${has('webgl') ? '&webgl' : ''}`)
  await page.waitForTimeout(5000)
  const r = await page.evaluate((ms) => new Promise<{ gaps: number[]; script: number[]; calls: number; triangles: number; backend: string; w: number; h: number; samples: number }>((done) => {
    const g = (window as any).game, gaps: number[] = [], end = performance.now() + ms; let was = performance.now(); g.frames.length = 0
    const tick = (now: number) => { gaps.push(now - was); was = now; if (now < end) requestAnimationFrame(tick); else { const c = g.view.renderer.domElement; done({ gaps: gaps.slice(3), script: g.frames.slice(), calls: g.view.info.calls, triangles: g.view.info.triangles, backend: g.view.backend, w: c.width, h: c.height, samples: g.view.renderer.samples }) } }
    requestAnimationFrame(tick)
  }), 6000)
  rows.push({ round, 'dots per pixel': dpr, quality, backend: r.backend, drawn: `${r.w}x${r.h}`, 'samples per dot': r.samples, 'frame ms': +at(r.gaps, 0.5).toFixed(1), 'script ms': +at(r.script, 0.5).toFixed(1), 'frame minus script': +(at(r.gaps, 0.5) - at(r.script, 0.5)).toFixed(1), calls: r.calls, triangles: r.triangles, load: load()[0] })
  await context.close()
}
console.table(rows)
await close(); process.exit(0)
