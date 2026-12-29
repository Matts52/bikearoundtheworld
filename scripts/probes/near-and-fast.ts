// How hard does the game work when the rider goes fast, and when a sight is near? For BUG-58 and BUG-59.
// `--what fast`: the same stretch of road at several speeds, each on a fresh page, with a frame split into its parts.
// `--what near`: standing still at several distances from a sight and facing it, with the sight in the picture and taken out in turns; and the same on ordinary streets, for comparison.
// Usage: npm run build && node scripts/probes/near-and-fast.ts --what fast|near [--city new-york] [--rounds 1] [--metres 200] [--speeds 0,6,11.4] [--sights coit,ferry] [--away 60,300] [--kinds: what each kind of thing costs there] [--quality high] [--dpr 2]
// Fewer dots are not drawn when frames are late, as the game would: the size of the picture is held, so runs can be compared.
// Standing is measured without the 60 Hz limit: with it the card's time sits near a sixtieth of a second at every place, whatever is drawn. So frames, not `late frames`, are to be read there.
// `card ms` runs from the start of the card's first pass to the end of its last. The passes are handed over all through the script's frame, so it follows `script ms` and is no measure of the card's own work.
import { mkdirSync, writeFileSync } from 'node:fs'
import { cpus } from 'node:os'
import { placesOf } from '../scenes.ts'
import { at, flag, load, open, page as newPage } from './browser.ts'

const what = flag('what', 'fast'), city = flag('city', 'sf-wiggle'), rounds = Number(flag('rounds', what === 'fast' ? '1' : '2')), quality = flag('quality', 'high'), q = city === 'sf-wiggle' ? '' : `city=${city}&`
const { browser, base, close } = await open(what === 'near'), whole = await browser.newBrowserCDPSession(), rows: Record<string, unknown>[] = []
const round1 = (x: number) => +x.toFixed(1), mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length)
/** Seconds of work so far of the page's process and of the one that talks to the graphics card. */
const work = async () => { const { processInfo } = await whole.send('SystemInfo.getProcessInfo'), sum = (type: string) => processInfo.filter((p) => p.type === type).reduce((s, p) => s + p.cpuTime, 0); return { at: performance.now() / 1000, page: sum('renderer'), graphics: sum('GPU') } }
const busy = (a: Awaited<ReturnType<typeof work>>, b: typeof a) => ({ 'page %': round1((100 * (b.page - a.page)) / (b.at - a.at)), 'graphics process %': round1((100 * (b.graphics - a.graphics)) / (b.at - a.at)) })

/** Waits until no tile is on its way or being built, and a moment more. */
const quiet = async (p: Awaited<ReturnType<typeof newPage>>['page']) => { await p.waitForFunction(() => { const g = (window as any).game; return !g.view.building && !g.nearby.coming.size }, undefined, { timeout: 30_000 }); await p.waitForTimeout(3000) }
/** Put in the page before measuring: times the parts of a frame, and the graphics card from its first pass to its last. */
const instrument = () => {
  const w = window as any, g = w.game, v = g.view, p = (w.probe = { on: false, now: {} as Record<string, number>, rows: [] as Record<string, number>[], card: [] as number[], calls: [] as number[], triangles: [] as number[], gaps: [] as number[], shapes: 0, pictures: 0 })
  v.pace.add = () => false
  const wrap = (o: any, name: string, label: string) => { const f = o[name]; o[name] = function (...a: unknown[]) { const t = performance.now(); try { return f.apply(this, a) } finally { p.now[label] = (p.now[label] ?? 0) + performance.now() - t } } }
  wrap(g.solid, 'open', 'tile arrives: walls and cars'); wrap(v, 'raise', 'tile arrives: notes'); wrap(v, 'toil', 'tile meshes'); wrap(v.land, 'update', 'ground'); wrap(v.slabs, 'update', 'sidewalks'); wrap(v.trims, 'tend', 'trimmings'); wrap(v.still, 'tend', 'grass')
  wrap(v.still.pools, 'update', 'pools'); wrap(v.still.parked, 'update', 'parked cars'); wrap(v, 'cull', 'cull'); wrap(v.movers, 'update', 'moving cars'); wrap(v.walkers, 'update', 'people'); wrap(g, 'step', 'simulation'); wrap(g.nearby, 'update', 'which tiles')
  const lens = () => { const l = v.lens, draw = l.draw.bind(l); l.draw = (...a: unknown[]) => { const t = performance.now(), b = v.renderer.backend; let m: any = null; try { m = b.beginTimer() } catch { /* no timer here */ } draw(...a); if (m) b.endTimer(m).then((r: any) => { if (p.on && r?.delta) p.card.push(r.delta) }); p.now.render = performance.now() - t } }
  lens(); wrap(g, 'frame', 'whole')
  let was = performance.now()
  const tick = (t: number) => { const m = v.renderer.info.memory; if (p.on) { p.now['new shapes'] = Math.max(0, m.geometries - p.shapes); p.now['new pictures'] = Math.max(0, m.textures - p.pictures); p.rows.push(p.now); p.gaps.push(t - was); p.calls.push(v.info.calls); p.triangles.push(v.info.triangles) } p.shapes = m.geometries; p.pictures = m.textures; p.now = {}; was = t; requestAnimationFrame(tick) }
  requestAnimationFrame(tick)
}
const clear = () => { const p = (window as any).probe; p.rows = []; p.card = []; p.calls = []; p.triangles = []; p.gaps = []; p.on = true }
const read = () => { const p = (window as any).probe; p.on = false; return { rows: p.rows.slice(3) as Record<string, number>[], card: p.card.slice(3) as number[], calls: p.calls.slice(3) as number[], triangles: p.triangles.slice(3) as number[], gaps: p.gaps.slice(3) as number[] } }
const sum = (r: ReturnType<typeof read>) => { const whole = r.rows.map((x) => x.whole ?? 0); return { frames: r.rows.length, 'script ms': round1(mean(whole)), 'script p99': round1(at(whole, 0.99)), 'script worst': round1(at(whole, 1)), 'over 16.7': whole.filter((x) => x > 16.7).length, 'late frames': r.gaps.filter((x) => x > 25).length, 'card ms': r.card.length ? round1(at(r.card, 0.5)) : null, 'card p95': r.card.length ? round1(at(r.card, 0.95)) : null, calls: Math.round(mean(r.calls)), 'M triangles': +(mean(r.triangles) / 1e6).toFixed(2), 'M most': +(at(r.triangles, 1) / 1e6).toFixed(2) } }

if (what === 'fast') {
  const speeds = flag('speeds', '0,6,11.4').split(',').map(Number), metres = Number(flag('metres', '200')), parts: Record<string, Record<string, number[]>> = {}
  for (let k = 0; k < rounds; k++) for (const speed of k % 2 ? speeds.slice().reverse() : speeds) {
    const { page, context, ready } = await newPage(browser, quality, Number(flag('dpr', '1')))
    await ready(`${base}?seed=1&${q}ride=wiggle`); await quiet(page); await page.evaluate(instrument)
    const seconds = speed ? metres / speed : 8, stops = speed ? [5] : [0, 1, 2, 3].map((i) => 5 + (i * metres) / 3)
    await page.evaluate((speed) => {
      const w = window as any, g = w.game; g.ridePilot(); const line = g.pilot.line; let was = performance.now(); w.gone = 5
      const tick = (t: number) => { const s = Math.min(line.length - 30, w.gone + (speed * Math.min(100, t - was)) / 1000); was = t; const q = line.place(s); g.bike.p = [...q.p]; g.bike.z = g.city.ground.height(q.p[0], q.p[1]); g.bike.heading = q.heading; g.bike.v = speed; if (g.guide) g.guide.s = s; w.gone = s; requestAnimationFrame(tick) }
      requestAnimationFrame(tick)
    }, speed)
    // Standing is measured at four places along the same stretch, so that a faster ride is not compared with a lighter street.
    const got: ReturnType<typeof read>[] = [], used: ReturnType<typeof busy>[] = []
    for (const stop of stops) {
      if (!speed) { await page.evaluate((s) => { (window as any).gone = s; (window as any).game.view.cut() }, stop); await quiet(page) } else await page.waitForTimeout(1000)
      const a = await work(); await page.evaluate(clear); await page.waitForTimeout((seconds * 1000) / stops.length); got.push(await page.evaluate(read)); used.push(busy(a, await work()))
    }
    const r = { rows: got.flatMap((x) => x.rows), card: got.flatMap((x) => x.card), calls: got.flatMap((x) => x.calls), triangles: got.flatMap((x) => x.triangles), gaps: got.flatMap((x) => x.gaps) }, gone = await page.evaluate(() => Math.round((window as any).gone))
    rows.push({ round: k + 1, 'm/s': speed, metres: gone, ...sum(r), 'page %': round1(mean(used.map((x) => x['page %']))), 'graphics process %': round1(mean(used.map((x) => x['graphics process %']))), load: load()[0] })
    for (const row of r.rows) for (const n of Object.keys(row)) ((parts[n] ??= {})[speed] ??= []).push(0)
    for (const n of Object.keys(parts)) { const l = r.rows.map((x) => x[n] ?? 0); (parts[n][speed] ??= []).length = 0; ((parts[n] as any)[`${speed} mean`] ??= []).push(mean(l)); ((parts[n] as any)[`${speed} worst`] ??= []).push(at(l, 1)) }
    console.log(JSON.stringify(rows[rows.length - 1]))
    const slow = r.rows.filter((x) => x.whole > 16.7), other = r.rows.filter((x) => x.whole <= 16.7), share = (l: typeof slow, n: string) => `${Math.round((100 * l.filter((x) => x[n] > 0).length) / Math.max(1, l.length))}%`
    if (slow.length) console.log(`${speed} m/s, frames over 16.7 ms: ${slow.length}. With new shapes on the card ${share(slow, 'new shapes')}, new pictures ${share(slow, 'new pictures')}; in the other frames ${share(other, 'new shapes')} and ${share(other, 'new pictures')}. The slowest:`)
    for (const x of slow.sort((a, b) => b.whole - a.whole).slice(0, 8)) console.log(`  ${round1(x.whole)} ms: ${Object.entries(x).filter(([n, v]) => n !== 'whole' && v >= 0.5).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([n, v]) => `${n} ${round1(v)}`).join(', ')}`)
    await context.close()
  }
  console.log('\nMilliseconds of script in a frame by part: the mean, and the worst frame, each the middle of the rounds')
  console.table(Object.fromEntries(Object.entries(parts).map(([n, o]) => [n, Object.fromEntries(speeds.flatMap((s) => [[`${s} m/s`, +at((o as any)[`${s} mean`] ?? [0], 0.5).toFixed(2)], [`${s} worst`, round1(at((o as any)[`${s} worst`] ?? [0], 0.5))]]))])))
} else {
  const away = flag('away', '60,300').split(',').map(Number), { page, ready } = await newPage(browser, quality, Number(flag('dpr', '1')))
  await ready(`${base}?seed=1&${q}ride=wiggle`); await quiet(page); await page.evaluate(instrument)
  const marks = await page.evaluate(() => (window as any).game.city.streets.landmarks.map((l: any) => l.id as string)), chosen = flag('sights').split(',').filter(Boolean), streets = placesOf(city).scenes.filter(([, x]) => !x.includes('auto')), kinds = flag('kinds') !== '' || process.argv.includes('--kinds')
  for (const id of chosen.length ? chosen : [...streets.map(([n]) => n), ...marks]) for (const d of streets.some(([n]) => n === id) ? [0] : away) {
    const street = streets.find(([n]) => n === id)?.[1].match(/ride=([-\d.]+),([-\d.]+)&look=(\d+)/)?.slice(1).map(Number) ?? null
    // The place on a street whose distance from the sight is nearest to the one asked for.
    const spot = await page.evaluate(async ({ id, d, street }) => {
      const w = window as any, g = w.game, l = street ? { id, name: `(street) ${id}`, pts: [g.local(street)] } : g.city.streets.landmarks.find((x: any) => x.id === id); if (!l) return null
      const c = [0, 1].map((i) => l.pts.reduce((s: number, p: number[]) => s + p[i], 0) / l.pts.length); let best = Infinity, p = c
      if (!street) for (const e of g.city.graph.around(c, d + 80)) { if (e.src.kind === 'freeway') continue; for (let s = 2; s < e.line.length; s += 6) { const o = e.line.place(s).p, off = Math.abs(Math.hypot(o[0] - c[0], o[1] - c[1]) - d); if (off < best) { best = off; p = o } } }
      if (best > 40 && !street) return null
      w.stay = { p: [...p], h: street ? (street[2] * Math.PI) / 180 : Math.atan2(c[1] - p[1], c[0] - p[0]) }
      if (!w.staying) { w.staying = true; const tick = () => { const b = g.bike; b.p = [...w.stay.p]; b.z = g.city.ground.height(...w.stay.p); b.heading = w.stay.h; b.v = 0; requestAnimationFrame(tick) }; requestAnimationFrame(tick) }
      const t0 = performance.now(); g.view.cut(); await new Promise((ok) => setTimeout(ok, 1500))
      while (performance.now() - t0 < 20_000 && (g.view.work.size || g.nearby.coming.size || !g.nearby.ready(g.bike.p))) await new Promise((ok) => setTimeout(ok, 200))
      w.sight = g.view.stand.meshes.filter((m: any) => m.name === l.name || m.name === l.id)
      const tri = (o: any) => (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3
      return { d: Math.hypot(p[0] - c[0], p[1] - c[1]), name: l.name, meshes: w.sight.length, own: w.sight.reduce((s: number, m: any) => s + tri(m), 0) }
    }, { id, d, street })
    if (!spot) continue
    await page.waitForTimeout(1000)
    if (kinds) {
      // Each kind is taken out of the picture in turn; the whole picture is measured before and after each, so that a machine that grows busier does not count against the last.
      const names = ['walls of houses', 'parked cars', 'trees and street things', 'people', 'moving cars', 'ground and sidewalks', 'the far city', 'sights', 'drawing shadows anew', 'over half of the dots']
      for (const name of names) {
        const hide = (on: boolean) => page.evaluate(({ name, on }) => {
          const v = (window as any).game.view, tiles = [...v.tiles.values()] as any[], near = new Set(tiles.flatMap((t) => t.near))
          if (name === 'drawing shadows anew') { const s = v.shade; if (on) delete s.follow; else s.follow = () => {}; return }
          if (name === 'over half of the dots') { v.pace.share = on ? 0.77 : 0.5; return } // 0.5 and 0.77 of the width and height: 42% of the dots
          const list: any[] = ({ 'walls of houses': [...tiles.flatMap((t) => t.group.children.filter((c: any) => !near.has(c))), v.trims.group], 'parked cars': [...near, v.still.parked.group], 'trees and street things': v.still.group.children.filter((c: any) => c !== v.still.parked.group), people: [v.walkers.group], 'moving cars': [v.movers.group], 'ground and sidewalks': [v.land.group, v.slabs.group], 'the far city': [v.far?.group, v.skyline?.group].filter(Boolean), sights: v.stand.meshes } as Record<string, any[]>)[name]
          for (const o of list) o.traverse((c: any) => { c.layers.mask = on ? 1 : 2 })
        }, { name, on })
        const take = async () => { await page.waitForTimeout(400); await page.evaluate(clear); await page.waitForTimeout(800); return sum(await page.evaluate(read)) }
        const first = await take(); await hide(false); const b = await take(); await hide(true); const last = await take(), a = { ...last, 'script ms': (first['script ms'] + last['script ms']) / 2, 'M triangles': (first['M triangles'] + last['M triangles']) / 2, calls: Math.round((first.calls + last.calls) / 2) }
        rows.push({ at: `${spot.name.slice(0, 24)} ${Math.round(spot.d)} m`, 'taken out': name, 'script ms': round1(a['script ms']), 'saves script ms': round1(a['script ms'] - b['script ms']), 'M triangles': +a['M triangles'].toFixed(2), 'saves M': +(a['M triangles'] - b['M triangles']).toFixed(2), calls: a.calls, 'saves calls': a.calls - b.calls, load: load()[0] })
      }
      continue
    }
    const both: Record<string, ReturnType<typeof read>[]> = { with: [], without: [] }; let used = { 'page %': 0, 'graphics process %': 0 }
    for (let k = 0; k < rounds; k++) for (const way of k % 2 ? ['without', 'with'] : ['with', 'without']) {
      await page.evaluate((on) => { for (const m of (window as any).sight) m.layers.mask = on ? 1 : 2 }, way === 'with'); await page.waitForTimeout(300)
      const a = await work(); await page.evaluate(clear); await page.waitForTimeout(1000); both[way].push(await page.evaluate(read)); if (way === 'with') used = busy(a, await work())
    }
    await page.evaluate(() => { for (const m of (window as any).sight) m.layers.mask = 1 })
    if (flag('shots')) { mkdirSync(flag('shots'), { recursive: true }); await page.screenshot({ path: `${flag('shots')}/${city}-${id.replace(/\W/g, '_')}-${d}.jpg`, type: 'jpeg', quality: 70 }) }
    const all = (l: ReturnType<typeof read>[]) => sum({ rows: l.flatMap((x) => x.rows), card: l.flatMap((x) => x.card), calls: l.flatMap((x) => x.calls), triangles: l.flatMap((x) => x.triangles), gaps: l.flatMap((x) => x.gaps) }), w = all(both.with), o = all(both.without)
    rows.push({ sight: spot.name.slice(0, 24), away: Math.round(spot.d), 'own meshes': spot.meshes, 'own k triangles': round1(spot.own / 1000), 'card ms': w['card ms'], 'card without': o['card ms'], 'script ms': w['script ms'], 'script without': o['script ms'], 'M triangles': w['M triangles'], 'M without': o['M triangles'], 'M most': w['M most'], calls: w.calls, 'late frames': w['late frames'], frames: w.frames, ...used, load: load()[0] })
    console.log(JSON.stringify(rows[rows.length - 1]))
  }
}
console.table(rows)
mkdirSync('artifacts/perf', { recursive: true }); writeFileSync(`artifacts/perf/${what}-${city}.json`, JSON.stringify({ machine: cpus()[0].model, quality, rows }, null, 1))
await close(); process.exit(0)
