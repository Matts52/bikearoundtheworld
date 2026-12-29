// What holds the memory, on the graphics card and in script, by owner? For BUG-46.
// Starts a ride, waits for people and vehicles, and lists every picture and shape in the scene: what the card holds (an estimate from size and format), and what script still holds of it after sending.
// Usage: npm run build && node scripts/probes/held.ts [--city new-york] [--quality high] [--carry 25: seconds across the map at 45 m/s first, as perf:tiles does]
// Counts hold on any machine. Pictures that no material in the scene reads at that moment are not seen: compare the sums with the renderer's own total, which is printed.
import { mkdirSync, writeFileSync } from 'node:fs'
import { flag, open, page as newPage } from './browser.ts'
import { placesOf } from '../scenes.ts'

const city = flag('city', 'new-york'), q = city === 'sf-wiggle' ? '' : `city=${city}&`, carry = Number(flag('carry', '0'))
const { browser, base, close } = await open(), { page, context, ready } = await newPage(browser, flag('quality', 'high')), cdp = await context.newCDPSession(page)
await ready(`${base}?seed=1&${q}ride=wiggle`)
const quiet = async () => { await page.waitForFunction(() => { const g = (window as any).game; return !g.view.building && !g.nearby.coming.size }, undefined, { timeout: 60_000 }); await page.waitForTimeout(3000) }
await quiet(); await page.waitForTimeout(12_000) // people and vehicles come after the start
if (carry) {
  const across = placesOf(city).across; if (!across) { console.error(`scripts/scenes.ts has no two far places for ${city}`); process.exit(2) }
  await page.evaluate(async ({ across, seconds }) => {
    const g = (window as any).game, pts = across.slice(0, 2).map((s: number[]) => g.local(s)); g.ridePilot(pts); const line = g.pilot.line; let s = 2, was = performance.now(); const end = was + seconds * 1000
    await new Promise<void>((done) => { const tick = (t: number) => { s = Math.min(line.length - 30, s + (45 * Math.min(100, t - was)) / 1000); was = t; const at = line.place(s); g.bike.p = [...at.p]; g.bike.z = g.city.ground.height(at.p[0], at.p[1]); g.bike.heading = at.heading; g.bike.v = 0; if (g.guide) g.guide.s = s; if (t < end) requestAnimationFrame(tick); else done() }; requestAnimationFrame(tick) })
  }, { across, seconds: carry }); await quiet()
}
await cdp.send('HeapProfiler.enable'); await cdp.send('HeapProfiler.collectGarbage')
const heap = await cdp.send('Runtime.getHeapUsage') as unknown as { usedSize: number; backingStorageSize?: number; embedderHeapUsedSize?: number }
const got = await page.evaluate(() => {
  const g = (window as any).game, v = g.view, owners: [string, any][] = [['ground', v.land.group], ['sidewalks', v.slabs.group], ['roofs and trimmings', v.trims.group], ['vehicles and cyclists', v.movers.group], ['people', v.walkers.group], ['trees and street things', v.still.group], ['the rider', v.rider.group], ['the far city', v.far?.group ?? v.skyline?.group], ...[...v.tiles.values()].map((t: any) => ['houses, tile by tile', t.group] as [string, any]), ...v.stand.meshes.map((m: any) => ['sights', m] as [string, any])]
  const pictures = new Map<any, string>(), shapes = new Map<any, string>()
  const read = (m: any, owner: string) => { for (const k of Object.keys(m)) { const x = m[k]; if (x?.isTexture && !pictures.has(x)) pictures.set(x, owner); else if (x?.isNode) x.traverse((n: any) => { const t = n.value; if (t?.isTexture && !pictures.has(t)) pictures.set(t, owner) }) } }
  for (const [owner, root] of owners) root?.traverse((o: any) => { if (o.geometry && !shapes.has(o.geometry)) shapes.set(o.geometry, owner); for (const m of o.material ? [o.material].flat() : []) read(m, owner) })
  for (const o of v.scene.children) o.traverse((c: any) => { if (c.geometry && !shapes.has(c.geometry)) shapes.set(c.geometry, 'other'); for (const m of c.material ? [c.material].flat() : []) read(m, 'other') })
  const per: Record<number, number> = { 1023: 4, 1030: 2, 1028: 1, 1026: 1, 1027: 1 } // rgba, rg, red, depth
  const out: Record<string, { pictures: number; 'card MB': number; 'script still holds MB': number; largest: string; shapes: number; 'shapes MB': number; 'of that corners numbered in 32 bits MB': number; 'could be 16 bits MB': number }> = {}
  const row = (o: string) => (out[o] ??= { pictures: 0, 'card MB': 0, 'script still holds MB': 0, largest: '', shapes: 0, 'shapes MB': 0, 'of that corners numbered in 32 bits MB': 0, 'could be 16 bits MB': 0 }), big: Record<string, number> = {}
  for (const [t, owner] of pictures) {
    const i = t.image ?? {}, w = i.width ?? 0, h = i.height ?? 0, d = i.depth ?? 1, packed = t.isCompressedTexture === true, wide = t.type === 1016 || t.type === 1015 ? (t.type === 1015 ? 4 : 2) : 1
    const card = w * h * d * (packed ? 0.5 : (per[t.format] ?? 4) * wide) * (t.generateMipmaps || (t.mipmaps?.length ?? 0) > 1 ? 4 / 3 : 1)
    const held = (i.data?.byteLength ?? 0) + (t.mipmaps ?? []).reduce((s: number, m: any) => s + (m.data && m.data !== i.data ? m.data.byteLength : 0), 0) + (typeof HTMLCanvasElement !== 'undefined' && i instanceof HTMLCanvasElement ? w * h * 4 : 0) + (typeof ImageBitmap !== 'undefined' && i instanceof ImageBitmap ? w * h * 4 : 0)
    const r = row(owner); r.pictures++; r['card MB'] += card / 1e6; r['script still holds MB'] += held / 1e6
    if (card > (big[owner] ?? 0)) { big[owner] = card; r.largest = `${w}x${h}${d > 1 ? `x${d}` : ''}${packed ? ' packed' : ''} ${(card / 1e6).toFixed(0)} MB` }
  }
  for (const [s, owner] of shapes) {
    const r = row(owner); r.shapes++
    const n = s.attributes.position?.count ?? 0; for (const a of Object.values(s.attributes) as any[]) r['shapes MB'] += (a.data?.array ?? a.array).byteLength / 1e6
    if (s.index) { const b = s.index.array.byteLength; r['shapes MB'] += b / 1e6; if (s.index.array.BYTES_PER_ELEMENT === 4) { r['of that corners numbered in 32 bits MB'] += b / 1e6; if (n < 65536) r['could be 16 bits MB'] += b / 2e6 } }
  }
  for (const r of Object.values(out)) for (const k of Object.keys(r)) if (typeof (r as any)[k] === 'number' && k.endsWith('MB')) (r as any)[k] = +(r as any)[k].toFixed(1)
  const m = v.renderer.info.memory
  // Which numbers the shapes are made of, over the whole scene.
  const kinds: Record<string, number> = {}; for (const s of shapes.keys()) for (const [name, a] of Object.entries(s.attributes) as [string, any][]) { const k = `${name} ${(a.data?.array ?? a.array).constructor.name.replace('Array', '')} x${a.itemSize}`; kinds[k] = +((kinds[k] ?? 0) + (a.data?.array ?? a.array).byteLength / 1e6).toFixed(1) }
  return { out, kinds: Object.fromEntries(Object.entries(kinds).sort((a, b) => b[1] - a[1]).slice(0, 14)), renderer: { 'pictures MB': Math.round(m.texturesSize / 1e6), 'shapes MB': Math.round(m.attributesSize / 1e6), 'all MB': Math.round(m.total / 1e6), pictures: m.textures, shapes: m.geometries }, tiles: v.tiles.size, readout: v.readout.memoryMB }
})
console.log(`${city}, ${flag('quality', 'high')}${carry ? `, after ${carry} s at 45 m/s` : ', at the start of a ride'}: ${got.tiles} tiles open`)
console.table(got.out)
const sum = (k: string) => Math.round(Object.values(got.out).reduce((s, r: any) => s + r[k], 0))
console.log(`Sums: card ${sum('card MB')} MB of pictures (estimate), script still holds ${sum('script still holds MB')} MB of them; shapes ${sum('shapes MB')} MB, held by script and by the card alike.`)
console.log(`The renderer's own count: ${JSON.stringify(got.renderer)}. What the settings page says: ${got.readout} MB.`)
console.log(`Script memory after a collection: objects ${Math.round(heap.usedSize / 1e6)} MB, number arrays ${Math.round((heap.backingStorageSize ?? 0) / 1e6)} MB.`)
console.log('Shapes by what they are made of, MB:'); console.table(got.kinds)
mkdirSync('artifacts/perf', { recursive: true }); writeFileSync(`artifacts/perf/held-${city}.json`, JSON.stringify({ city, carry, ...got, heap }, null, 1))
await close(); process.exit(0)
