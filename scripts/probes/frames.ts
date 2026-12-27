// Splits every frame of a ride into its parts, and shows what the slowest frames were made of.
// The bike is carried along a route from the Mission towards the ocean at a fixed speed, as perf-tiles does, so new tiles open as in play.
// Usage: node scripts/probes/frames.ts [--speed 11.4] [--for 75] [--dist artifacts/dist-profile] [--quality high]
import { at, flag, load, open, page as newPage } from './browser.ts'

const speed = Number(flag('speed', '11.4')), seconds = Number(flag('for', '75'))
const { browser, base, close } = await open(), { page, ready } = await newPage(browser, flag('quality', 'high'))
await ready(`${base}?seed=1&ride=-122.42178,37.7646&look=265`)
await page.waitForTimeout(4000)
const r = await page.evaluate(async ({ speed, seconds }) => {
  const g = (window as any).game, v = g.view
  let now: Record<string, number> = {}
  const wrap = (o: any, name: string, label: string) => { const f = o[name]; o[name] = function (...a: unknown[]) { const t = performance.now(); try { return f.apply(this, a) } finally { now[label] = (now[label] ?? 0) + performance.now() - t } } }
  wrap(g.solid, 'open', 'tile arrives: walls and parked cars (Solid.open)'); wrap(v, 'raise', 'tile arrives: sidewalk and paint notes (View.raise)'); wrap(v, 'toil', 'tile meshes, in slices (View.toil)')
  wrap(v.land, 'update', 'ground: choose and paint (Land.update)'); wrap(v.slabs, 'update', 'sidewalks (Slabs.update)'); wrap(v.still.pools, 'update', 'pools refill'); wrap(v.still, 'tend', 'grass (Still.tend)'); wrap(v.still.parked, 'update', 'parked cars'); wrap(v, 'cull', 'hide far small things (View.cull)')
  wrap(v.movers, 'update', 'moving cars and cyclists'); wrap(v.walkers, 'update', 'people on foot (Walkers.update)'); wrap(v.signals, 'update', 'signal lamps'); wrap(v.rider, 'update', 'the rider')
  wrap(v.renderer, 'render', 'renderer.render'); wrap(g, 'step', 'simulation (Game.step)'); wrap(g.nearby, 'update', 'which tiles to keep (Nearby.update)'); wrap(g, 'frame', 'WHOLE FRAME')
  const route = g.router.find([g.local([-122.42178, 37.7646]), g.router.aim(g.local([-122.5085, 37.7655])).p], 'calm')
  await g.begin(route, 'frames'); g.ridePilot()
  const line = g.guide.line, rows: Record<string, number>[] = [], gaps: number[] = [], heap: number[] = []
  let was = performance.now(), s = 2, held = 0
  const end = was + seconds * 1000
  await new Promise<void>((done) => { const tick = (t: number) => {
    rows.push(now); now = {}; gaps.push(t - was)
    s = Math.min(line.length - 30, s + (speed * Math.min(100, t - was)) / 1000); was = t
    const q = line.place(s); g.bike.p = [...q.p]; g.bike.heading = q.heading; g.bike.v = speed; g.guide.s = s
    if (!g.nearby.ready(q.p)) held++
    if (gaps.length % 60 === 0) heap.push(Math.round((performance as any).memory.usedJSHeapSize / 1e6))
    if (t < end) requestAnimationFrame(tick); else done()
  }; requestAnimationFrame(tick) })
  const m = v.renderer.info.memory
  return { rows: rows.slice(5), gaps: gaps.slice(5), heap, metres: Math.round(s), held, tiles: v.tiles.size, painted: v.land.painted, calls: v.info.calls, triangles: v.info.triangles, graphicsMB: Math.round(m.total / 1e6), texturesMB: Math.round(m.texturesSize / 1e6) }
}, { speed, seconds })
console.log(JSON.stringify({ load: load(), speed, seconds, metres: r.metres, frames: r.rows.length, framesHeldForTiles: r.held, tilesOpen: r.tiles, groundPaints: r.painted, drawCalls: r.calls, triangles: r.triangles, graphicsMB: r.graphicsMB, texturesMB: r.texturesMB }))
console.log(`time between frames: middle ${at(r.gaps, 0.5).toFixed(1)}, 99th percentile ${at(r.gaps, 0.99).toFixed(1)}, worst ${at(r.gaps, 1).toFixed(1)} ms; over 20 ms: ${r.gaps.filter((x) => x > 20).length}, over 33 ms: ${r.gaps.filter((x) => x > 33).length}`)
console.log(`script memory each second, MB: ${r.heap.join(' ')}`)
const keys = [...new Set(r.rows.flatMap((x) => Object.keys(x)))], sum = (k: string) => r.rows.reduce((a, x) => a + (x[k] ?? 0), 0), whole = sum('WHOLE FRAME')
console.log(`\n${'Milliseconds in a frame'.padEnd(54)}  middle     95th     99th    worst   share`)
for (const k of keys.sort((a, b) => sum(b) - sum(a))) { const l = r.rows.map((x) => x[k] ?? 0); console.log(`${k.padEnd(54)} ${at(l, 0.5).toFixed(2).padStart(7)}  ${at(l, 0.95).toFixed(2).padStart(7)}  ${at(l, 0.99).toFixed(2).padStart(7)}  ${at(l, 1).toFixed(1).padStart(7)}  ${((100 * sum(k)) / whole).toFixed(1).padStart(5)}%`) }
console.log('\nSlowest frames by script time, with their three largest parts:')
for (const { x, i } of r.rows.map((x, i) => ({ x, i })).sort((a, b) => (b.x['WHOLE FRAME'] ?? 0) - (a.x['WHOLE FRAME'] ?? 0)).slice(0, 12)) console.log(`  frame ${String(i).padStart(5)}: ${(x['WHOLE FRAME'] ?? 0).toFixed(1).padStart(5)} ms. ${Object.entries(x).filter(([k]) => k !== 'WHOLE FRAME').sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${k.split(' (')[0]} ${v.toFixed(1)}`).join(', ')}`)
console.log(`\nframes whose script alone took over 16.7 ms: ${r.rows.filter((x) => (x['WHOLE FRAME'] ?? 0) > 16.7).length} of ${r.rows.length}; over 8.3 ms: ${r.rows.filter((x) => (x['WHOLE FRAME'] ?? 0) > 8.3).length}`)
await close(); process.exit(0)
