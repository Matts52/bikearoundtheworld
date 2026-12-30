// Does a changed ground worker still draw the very same ground? Collects what the painter writes down for the squares of a ride, has the worker of an older build and that of this one draw each, and compares every byte.
// Usage: npm run build && node scripts/probes/ground-same.ts --old <an older build> [--dist dist] [--city new-york] [--seconds 12]
import { readdirSync, readFileSync } from 'node:fs'
import { flag, open, page as newPage } from './browser.ts'

const city = flag('city', 'sf-wiggle'), q = city === 'sf-wiggle' ? '' : `city=${city}&`, dist = flag('dist', 'dist'), old = flag('old')
const code = (dir: string) => readFileSync(`${dir}/assets/${readdirSync(`${dir}/assets`).find((f) => /^ground-worker.*\.js$/.test(f))}`, 'utf8')
const { browser, base, close } = await open(), { page, ready } = await newPage(browser)
await page.addInitScript(() => { const w = window as any, post = Worker.prototype.postMessage; w.asks = []; Worker.prototype.postMessage = function (this: Worker, m: any, ...rest: any[]) { if (m?.sheet?.ops && w.asks.length < 400) w.asks.push({ ...m, room: undefined, sheet: { ops: m.sheet.ops.slice(), words: m.sheet.words } }); return (post as any).call(this, m, ...rest) } })
await ready(`${base}?seed=1&${q}ride=wiggle`)
await page.evaluate(() => { const g = (window as any).game; g.ridePilot(); const line = g.pilot.line; let s = 5; const tick = () => { s = Math.min(line.length - 30, s + 0.5); const at = line.place(s); g.bike.p = [...at.p]; g.bike.z = g.city.ground.height(at.p[0], at.p[1]); g.bike.heading = at.heading; if (g.guide) g.guide.s = s; requestAnimationFrame(tick) }; requestAnimationFrame(tick) })
await page.waitForTimeout(Number(flag('seconds', '12')) * 1000)
const r = await page.evaluate(async ({ a, b }) => {
  const asks = (window as any).asks as any[], make = (code: string) => new Worker(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })), { type: 'module' }), workers = [make(a), make(b)]
  const spare = new Map<number, ArrayBuffer>(), ask = (k: number, m: any) => new Promise<any>((ok, no) => { workers[k].onmessage = (e) => ok(e.data); workers[k].onerror = (e) => no(new Error(e.message)); workers[k].postMessage(m) })
  const out = { squares: 0, bytes: 0, different: 0, 'squares that differ': 0, sizes: {} as Record<string, number>, 'old ms': 0, 'new ms': 0 }
  for (const m of asks) {
    const x = await ask(0, m), key = m.w * 2 + +m.dirty, y = await ask(1, { ...m, room: spare.get(key) }); let bad = 0; out.squares++; out.sizes[`${m.w}${m.dirty ? ' with dirt' : ''}`] = (out.sizes[`${m.w}${m.dirty ? ' with dirt' : ''}`] ?? 0) + 1
    const p = [...x.what, ...(x.grime ?? [])], n = [...y.what, ...(y.grime ?? [])]; if (p.length !== n.length) bad++
    p.forEach((l: any, i: number) => { const o = n[i]; if (!o || l.data.length !== o.data.length || l.width !== o.width || l.height !== o.height) { bad++; return } out.bytes += l.data.length; for (let k = 0; k < l.data.length; k++) if (l.data[k] !== o.data[k]) bad++ })
    out.different += bad; if (bad) out['squares that differ']++; out['old ms'] += x.ms; out['new ms'] += y.ms; if (y.room) spare.set(key, y.room) // dirty room, as in play
  }
  out['old ms'] /= out.squares; out['new ms'] /= out.squares; return out
}, { a: code(old), b: code(dist) })
console.log(r); await close(); process.exit(r.squares > 0 && r.different === 0 ? 0 : 1)
