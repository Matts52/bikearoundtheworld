// What were the slowest frames of a fast ride doing? Splits `render` further than near-and-fast.ts does: shader programs written and pipelines made, first records of a mesh, shapes, copies and pictures sent, each with whose it was; and pools by the kind of thing.
// Usage: npm run build && node scripts/probes/slowest.ts [--dist dist] [--city new-york] [--speed 11.4] [--metres 200] [--over 14]
// Reaches into three.js by names it does not promise to keep.
import { flag, open, page as newPage } from './browser.ts'

const city = flag('city', 'sf-wiggle'), q = city === 'sf-wiggle' ? '' : `city=${city}&`, speed = Number(flag('speed', '11.4')), metres = Number(flag('metres', '200'))
const { browser, base, close } = await open(), { page, ready } = await newPage(browser, flag('quality', 'high'))
await ready(`${base}?seed=1&${q}ride=wiggle`)
await page.waitForFunction(() => { const g = (window as any).game; return !g.view.building && !g.nearby.coming.size }, undefined, { timeout: 30_000 }); await page.waitForTimeout(3000)
await page.evaluate((speed) => {
  const w = window as any, g = w.game, v = g.view, r = v.renderer, p = (w.probe = { on: false, now: {} as Record<string, number>, what: [] as string[], rows: [] as any[] }); v.pace.add = () => false; g.ridePilot(); const line = g.pilot.line; let was = performance.now(), gone = 5
  const label = (o: any) => { const m = o?.material, path: string[] = []; for (let x = o; x && path.length < 3; x = x.parent) if (x.name) path.push(x.name); const n = o?.geometry?.index?.count ?? 0; return `${path.join('<') || o?.type} ${m?.name || m?.type?.replace('NodeMaterial', '') || ''} ${o?.isInstancedMesh ? 'copies ' : ''}${Math.round(n / 3)}t` }
  const wrap = (o: any, name: string, tag: string, who?: (a: any[]) => string) => { const f = o[name]; if (typeof f !== 'function') { console.warn('no', name); return } o[name] = function (...a: any[]) { const t = performance.now(); try { return f.apply(this, a) } finally { const d = performance.now() - t; p.now[tag] = (p.now[tag] ?? 0) + d; if (d > 0.7 && p.on) p.what.push(`${tag} ${d.toFixed(1)} ms ${who ? who(a) : ''}`) } } }
  wrap(g, 'frame', 'whole'); wrap(v.lens, 'draw', 'render'); wrap(v.still.pools, 'update', 'pools'); v.still.pools.list.forEach((pool: any, i: number) => wrap(pool, 'fill', 'one pool', () => `${pool.constructor.name === 'Pool' ? '' : 'trees '}${i}`))
  wrap(r._nodes, 'getForRender', 'program written', (a) => label(a[0].object)); wrap(r._pipelines, 'getForRender', 'pipeline', (a) => label(a[0].object)); wrap(r._geometries, 'updateForRender', 'shapes', (a) => label(a[0].object)); wrap(r._textures, 'updateTexture', 'pictures', (a) => `${a[0].image?.width}x${a[0].image?.height}x${a[0].image?.depth ?? 1}`); wrap(r._bindings, 'updateForRender', 'bindings', (a) => label(a[0].object)); wrap(r.backend, 'draw', 'draw', (a) => label(a[0].object)); wrap(r._objects, 'get', 'records', (a) => label(a[0]))
  const tick = (t: number) => { if (p.on) p.rows.push({ ...p.now, what: p.what }); p.now = {}; p.what = []; gone = Math.min(line.length - 30, gone + (speed * Math.min(100, t - was)) / 1000); was = t; const at = line.place(gone); g.bike.p = [...at.p]; g.bike.z = g.city.ground.height(at.p[0], at.p[1]); g.bike.heading = at.heading; g.bike.v = speed; if (g.guide) g.guide.s = gone; requestAnimationFrame(tick) }
  requestAnimationFrame(tick)
}, speed)
await page.waitForTimeout(1000); await page.evaluate(() => { (window as any).probe.on = true }); await page.waitForTimeout(((metres - speed) / speed) * 1000)
const rows = await page.evaluate(() => { const p = (window as any).probe; p.on = false; return p.rows as any[] }), slow = rows.filter((x) => x.whole > Number(flag('over', '14'))).sort((a, b) => b.whole - a.whole)
console.log(`${rows.length} frames, ${slow.length} over ${flag('over', '14')} ms`)
for (const x of slow.slice(0, 10)) { console.log(`${x.whole.toFixed(1)} ms: ${Object.entries(x).filter(([k, n]) => k !== 'what' && k !== 'whole' && (n as number) > 0.4).sort((a, b) => (b[1] as number) - (a[1] as number)).map(([k, n]) => `${k} ${(n as number).toFixed(1)}`).join(', ')}`); for (const l of x.what.filter((l: string) => !/^(whole|render|pools) /.test(l)).slice(0, 8)) console.log(`     ${l}`) }
await close(); process.exit(0)
