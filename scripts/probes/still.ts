// What does the machine do when the player stops? Frames per second, the page thread's busy share
// (CDP Performance.getMetrics deltas) and the game's own frame times, for each screen where nothing moves:
// standing in a ride, the pause screen, the 2D city map, and the world-map menu.
// For research 15; CHORE-31 replaces it with a command.
import { load, open, page } from './browser.ts'

const SECONDS = 10

async function metrics(session: { send: (m: string) => Promise<{ metrics?: { name: string; value: number }[] }> }) {
  const { metrics } = await session.send('Performance.getMetrics')
  const get = (n: string) => metrics?.find((m) => m.name === n)?.value ?? 0
  return { task: get('TaskDuration'), script: get('ScriptDuration') }
}

async function sample(p: Awaited<ReturnType<typeof page>>['page'], session: Parameters<typeof metrics>[0], label: string) {
  await p.evaluate(() => { const g = (window as unknown as { game?: { frames: number[] } }).game; if (g) g.frames.length = 0 })
  const before = await metrics(session), began = Date.now()
  const frames = await p.evaluate((ms) => new Promise<number>((ok) => { let n = 0; const t = performance.now(); const f = () => { n++; if (performance.now() - t < ms) requestAnimationFrame(f); else ok(n) }; requestAnimationFrame(f) }), SECONDS * 1000)
  const after = await metrics(session), wall = (Date.now() - began) / 1000
  const own = await p.evaluate(() => { const g = (window as unknown as { game?: { frames: number[] } }).game; if (!g?.frames.length) return null; const s = g.frames.slice().sort((a, b) => a - b); return { mid: s[Math.floor(s.length / 2)], p99: s[Math.floor(s.length * 0.99)] } })
  console.log(`${label}: ${(frames / wall).toFixed(1)} frames/s; page thread busy ${(((after.task - before.task) / wall) * 100).toFixed(1)}% (script ${(((after.script - before.script) / wall) * 100).toFixed(1)}%)` + (own ? `; game.frame mid ${own.mid.toFixed(2)} ms, p99 ${own.p99.toFixed(2)} ms` : ''))
}

const { browser, base, close } = await open(false)
console.log('machine load:', load().join(' '))

// In a ride, San Francisco: standing, paused, and the 2D city map.
{
  const { page: p, context, ready } = await page(browser)
  const session = await context.newCDPSession(p)
  await session.send('Performance.enable')
  await ready(`${base}?city=sf-wiggle&ride=wiggle`)
  await p.waitForTimeout(2000)
  await sample(p, session, 'riding, bike standing')
  await p.evaluate(() => (window as unknown as { game: { setState: (s: string) => void } }).game.setState('paused'))
  await p.waitForTimeout(1500) // let the traffic fade settle
  await sample(p, session, 'paused')
  await p.evaluate(() => (window as unknown as { game: { setState: (s: string) => void } }).game.setState('map'))
  await p.waitForTimeout(500)
  await sample(p, session, '2D city map over the ride')
  await p.close()
}

// The world-map menu, idle. The earth draws in a worker where the browser allows: its time is not in these numbers.
{
  const { page: p, context } = await page(browser)
  const session = await context.newCDPSession(p)
  await session.send('Performance.enable')
  await p.goto(base)
  await p.waitForTimeout(4000)
  await sample(p, session, 'world map menu, idle (4 s after opening)')
  await p.waitForTimeout(8000)
  await sample(p, session, 'world map menu, idle (12 s after opening)')
  await p.close()
}

console.log('machine load at end:', load().join(' '))
await close()
