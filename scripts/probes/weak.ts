// How does the game run on a weak computer? Slows the page's thread with Chrome's own brake and rides at each level, dots drawn as the game itself chooses. For the target of 2026-12-29: relatively smooth on a modest Windows laptop.
// The brake slows script only. It says NOTHING of a weak graphics card, of the ground's workers on fewer cores, or of memory shared with the card: a real machine must be tried for those.
// Usage: npm run build && node scripts/probes/weak.ts [--dist artifacts/base] [--slow 3] [--levels low,medium,high] [--city new-york] [--speed 8] [--seconds 14]
import { at, flag, load, open, page as newPage } from './browser.ts'

const slow = Number(flag('slow', '3')), city = flag('city', 'sf-wiggle'), speed = Number(flag('speed', '8')), seconds = Number(flag('seconds', '14')), { browser, base, close } = await open(), rows: Record<string, unknown> = {}
for (const level of flag('levels', 'low,medium,high').split(',')) {
  const { page, context, ready } = await newPage(browser, level), cdp = await context.newCDPSession(page); await ready(`${base}?seed=1&${city === 'sf-wiggle' ? '' : `city=${city}&`}ride=wiggle`)
  await page.waitForFunction(() => { const g = (window as any).game; return !g.view.building && !g.nearby.coming.size }, undefined, { timeout: 60_000 }); await page.waitForTimeout(6000)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: slow }); await page.waitForTimeout(2000)
  const r = await page.evaluate(async ({ speed, seconds }) => {
    const g = (window as any).game; g.ridePilot(); const line = g.pilot.line, gaps: number[] = [], script: number[] = []; let was = performance.now(), s = 5; const end = was + seconds * 1000
    await new Promise<void>((done) => { const tick = (t: number) => { const dt = t - was; was = t; if (gaps.push(dt) && g.view.beat.script) script.push(g.view.beat.script); s = Math.min(line.length - 30, s + (speed * Math.min(100, dt)) / 1000); const at = line.place(s); g.bike.p = [...at.p]; g.bike.z = g.city.ground.height(at.p[0], at.p[1]); g.bike.heading = at.heading; g.bike.v = speed; if (g.guide) g.guide.s = s; if (t < end) requestAnimationFrame(tick); else done() }; requestAnimationFrame(tick) })
    return { gaps: gaps.slice(5), script, level: g.quality, share: g.view.pace.share, calls: g.view.info.calls, memory: g.view.readout.memoryMB }
  }, { speed, seconds })
  const mean = r.gaps.reduce((a: number, b: number) => a + b, 0) / r.gaps.length, f = (x: number) => +x.toFixed(1)
  rows[level] = { 'pictures a second': f(1000 / mean), 'picture script, middle': f(at(r.script, 0.5)), '99th': f(at(r.script, 0.99)), 'gap 95th': f(at(r.gaps, 0.95)), 'gap 99th': f(at(r.gaps, 0.99)), 'worst gap': f(at(r.gaps, 1)), 'over 50 ms': r.gaps.filter((x: number) => x > 50).length, share: r.share, calls: r.calls, 'card MB': r.memory }
  await context.close()
}
console.log(`${flag('dist', 'dist')}, ${city}, ${speed} m/s, page's thread ${slow} times slower, load ${load()[0]}`); console.table(rows)
await close(); process.exit(0)
