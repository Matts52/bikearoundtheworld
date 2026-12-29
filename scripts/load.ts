// Is starting quick, and has the start become heavier? Starts the game three times on a line held to 50 Mbit/s: as a player does, from the world map, on a first and on a second visit; then straight into a ride. About a minute a city. Tests one thing: the start.
// Usage: npm run build && npm run perf:load -- [--city saskatoon | --all] [--write] [--wait 6] [--mbit 50] [--quality low|medium|high] [--webgl] [--window] [--dist folder] [--url http://...] [--label name]
// Bytes are the gate: they are the same on any machine. Fails when the start asks for more than scripts/counts.json holds for the city. --write keeps the new numbers: do that only in a commit that says why they rose. --all does every city in turn, about three minutes.
// Seconds are advice: they move with whatever else the machine is doing. Alternate two builds before comparing. --wait presses the city only after so many idle seconds, when the quiet prefetch has had its turn.
import { spawnSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { cpus, loadavg } from 'node:os'
import { gzipSync } from 'node:zlib'
import { chromium, type BrowserContext, type Request } from 'playwright-core'
import { city, file, flag, has, inCity, label, open, PLACES } from './scenes.ts'

if (has('all')) {
  const rest = process.argv.slice(2).filter((a) => a !== '--all'), codes = Object.keys(PLACES).map((id) => { console.log(`\n===== ${id}`); return spawnSync(process.execPath, [import.meta.filename, ...rest, '--city', id], { stdio: 'inherit' }).status ?? 1 })
  process.exit(Math.max(...codes))
}
/** Seconds and MB to the first pedal are from docs/prd/02-quality.md. The rest is proposed in docs/frq/frq-25-instant-start.md and not agreed. */
const BUDGET = { pedal: 10, megabytes: 30 }, PROPOSED = { first: { map: 1, press: 3, block: 50 }, second: { map: 0.5, press: 3, block: 50 } }
/** Milliseconds for a request to get there and back. ASSUMED: the budget names only the line's speed. */
const LATENCY = 40
/** Milliseconds after the first frame that still count as before the first pedal. Pictures of 0.6 MB are asked for as that frame is drawn, on either side of it by chance: with the line there, an extra megabyte half hid. After a second only small tiles come. */
const GRACE = 1000
/** How much a number may rise before the gate fails: a share of it, and never less than `least`. Requests get more, for tiles come four at a time. */
const ROOM = { MB: { share: 0.02, least: 0.05 }, requests: { share: 0.06, least: 2 } }
const mbit = Number(flag('mbit', '50')), wait = Number(flag('wait', '0')), quality = flag('quality', 'high')
if (!(mbit > 0 && wait >= 0)) throw new Error('--mbit needs a number above zero, and --wait one that is not below it')
interface Seen { stages: [string, number][]; map: number; pressed: number; ready: number; drawn: number; riding: number; blocks: { at: number; ms: number }[]; gaps: number[] }
interface Got { url: string; at: number; done: number; bytes: number }

const game = await open(5298), problems = new Set<string>()
const launch = () => chromium.launch({ channel: 'chrome', headless: !has('window'), args: ['--enable-unsafe-webgpu', '--use-angle=metal', '--ignore-gpu-blocklist', '--enable-gpu', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'] })
const visitor = async (browser: Awaited<ReturnType<typeof launch>>) => browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 })

/** One start. `map`: through the world map, with a press on the city. Otherwise straight into the suggested ride. */
async function begin(context: BrowserContext, map: boolean) {
  const page = await context.newPage(), wire = await context.newCDPSession(page), asked: Request[] = [], under = new Set<Request>()
  page.on('pageerror', (e) => problems.add(e.message)); page.on('console', (m) => { if (m.type() === 'error') problems.add(m.text()) })
  // Playwright tells of the workers' requests too, which a session on the page alone does not see.
  page.on('request', (r) => { if (r.url().startsWith('http')) under.add(r) }); page.on('requestfailed', (r) => under.delete(r))
  page.on('requestfinished', (r) => { under.delete(r); if (r.url().startsWith('http')) asked.push(r) })
  await wire.send('Network.enable')
  await wire.send('Network.emulateNetworkConditions', { offline: false, latency: LATENCY, downloadThroughput: (mbit * 1e6) / 8, uploadThroughput: (mbit * 1e6) / 8 })
  await page.addInitScript((q) => {
    if (!localStorage.getItem('bike-game')) localStorage.setItem('bike-game', JSON.stringify({ version: 1, settings: { quality: q } }))
    const seen: Seen = { stages: [], map: 0, pressed: 0, ready: 0, drawn: 0, riding: 0, blocks: [], gaps: [] }, root = () => document.documentElement?.dataset ?? {}
    ;(window as any).seen = seen
    new PerformanceObserver((l) => { for (const e of l.getEntries()) seen.blocks.push({ at: e.startTime, ms: e.duration }) }).observe({ type: 'longtask', buffered: true })
    const watch = new MutationObserver(() => {
      const now = performance.now(), text = document.querySelector('.loading:not([hidden]) p')?.textContent
      if (!seen.map && (root().map === 'yes' || document.querySelector('main.world.plain'))) seen.map = now
      if (text && text !== seen.stages.at(-1)?.[0]) seen.stages.push([text, now])
      if (root().ready !== 'yes') return
      watch.disconnect(); seen.ready = now
      // The first picture is on its way once the game has drawn a frame and the page gets its turn back.
      let was = 0
      const tick = () => {
        const t = performance.now(), g = (window as any).game
        if (seen.drawn) seen.gaps.push(t - was); else if (g.frames.length) seen.drawn = t
        if (seen.drawn && !seen.riding && g.state === 'riding' && !g.busy) seen.riding = t
        was = t; requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    })
    watch.observe(document, { subtree: true, childList: true, attributes: true })
  }, quality)
  await page.goto(game.at(map ? '' : 'ride=wiggle'))
  if (map) {
    await page.waitForFunction(() => (window as any).seen?.map > 0, undefined, { timeout: 60_000 }); await page.waitForTimeout(wait * 1000)
    await page.evaluate(() => { (window as any).seen.pressed = performance.now(); (document.querySelector('button.pin.on') as HTMLButtonElement).click() })
  }
  await page.waitForFunction(() => (window as any).seen.riding > 0, undefined, { timeout: 120_000 })
  await page.waitForTimeout(3000); await inCity(page)
  // A large file that is still on its way would not be counted, and the gate would pass wrongly.
  for (const end = Date.now() + 30_000; under.size && Date.now() < end; ) await page.waitForTimeout(200)
  for (const r of under) problems.add(`still under way after 30 s, not counted: ${r.url()}`)
  const { seen, zero, backend } = await page.evaluate(() => ({ seen: (window as any).seen as Seen, zero: performance.timeOrigin, backend: (window as any).game.view.backend as string }))
  const got: Got[] = await Promise.all(asked.map(async (r) => { const t = r.timing(), s = await r.sizes().catch(() => null); if (!s) problems.add(`no size known, not counted: ${r.url()}`); return { url: new URL(r.url()).pathname, at: t.startTime - zero, done: t.startTime - zero + t.responseEnd, bytes: s ? s.responseBodySize + s.responseHeadersSize : 0 } }))
  await wire.send('HeapProfiler.collectGarbage')
  const heap = Math.round((await wire.send('Runtime.getHeapUsage')).usedSize / 1e6)
  await page.close()
  return { seen, got, backend, heap }
}

// Each visitor gets a browser of their own: the first start of a process also compiles for the graphics card, as a player's does.
const one = await launch(), player = await visitor(one), first = await begin(player, true), second = await begin(player, true); await one.close()
const two = await launch(), direct = await begin(await visitor(two), false); await two.close()

const seconds = (ms: number) => +(ms / 1000).toFixed(2), MB = (l: Got[]) => +(l.reduce((s, g) => s + g.bytes, 0) / 1e6).toFixed(2)
/** What was asked for before a moment, whole, also where it came later: that does not depend on how fast the machine was. A file the browser had already crossed no line. */
const before = (r: typeof first, at: number) => r.got.filter((g) => g.at <= at && g.bytes > 0)
const longest = (r: typeof first, from: number, to: number) => Math.round(Math.max(0, ...r.seen.blocks.filter((b) => b.at + b.ms > from && b.at < to).map((b) => b.ms)))
const word = (is: number, most: number) => is <= most ? 'within' : 'OVER'
const visits = Object.fromEntries(([['first', first], ['second', second]] as const).map(([name, r]) => {
  const s = r.seen, press = seconds(s.riding - s.pressed), map = seconds(s.map), want = PROPOSED[name]
  return [`${name} visit`, { 'opening to map s': map, 'press to loaded s': seconds(s.ready - s.pressed), 'press to riding s': press, 'longest block to map ms': longest(r, 0, s.map), 'longest block after press ms': longest(r, s.pressed, s.riding), 'MB to map': MB(before(r, s.map)), 'requests to map': before(r, s.map).length, 'MB to riding': MB(before(r, s.riding)), 'requests to riding': before(r, s.riding).length, 'proposed: map, press, block': `${word(map, want.map)}, ${word(press, want.press)}, ${word(longest(r, s.pressed, s.riding), want.block)}` }]
}))
const s = direct.seen, pedal = seconds(s.drawn), files = before(direct, s.drawn + GRACE), sent = MB(files)
const straight = { 'first pedal s': pedal, 'longest block ms': longest(direct, 0, s.drawn), 'blocked s': seconds(s.blocks.filter((b) => b.at < s.drawn).reduce((a, b) => a + b.ms, 0)), 'worst early frame ms': Math.round(Math.max(0, ...s.gaps)) }
const steps = Object.fromEntries(([['first visit', first], ['second visit', second], ['straight into a ride', direct]] as const).map(([name, { seen: s }]) => [name, Object.fromEntries([['Page and code', (s.stages[0]?.[1] ?? 0) - (s.pressed || 0)], ...s.stages.map(([text, at], i) => [text, (s.stages[i + 1]?.[1] ?? s.ready) - at]), ['First frame', s.drawn - s.ready]].map(([text, ms]) => [text, seconds(ms as number)]))]))
const sizes = await Promise.all([...new Map(files.map((g) => [g.url, g.bytes]))].map(async ([url, bytes]) => ({ file: url, 'sent MB': +(bytes / 1e6).toFixed(2), 'gzip MB': +(gzipSync(Buffer.from(await (await fetch(new URL(url, game.at('')))).arrayBuffer())).length / 1e6).toFixed(2) })))
sizes.sort((a, b) => b['sent MB'] - a['sent MB'])
const about = { label, ...game.about, machine: cpus()[0].model, load: +loadavg()[0].toFixed(1), backend: direct.backend, quality, window: has('window'), mbit, latency: LATENCY, wait }

console.log(JSON.stringify(about)); console.log('As the player starts, from the world map'); console.table(visits)
console.log('Straight into a ride, in a new browser'); console.table([{ ...straight, 'script memory MB': direct.heap }]); console.log('Seconds in each step'); console.table(steps)
console.log(`The largest of ${sizes.length} files before the first pedal, straight into a ride`); console.table(sizes.slice(0, 12))
console.log(`First pedal, straight into a ride: ${pedal.toFixed(2)} s, ${word(pedal, BUDGET.pedal)} the budget of ${BUDGET.pedal} s${mbit === 50 ? '' : ' (which is for 50 Mbit/s)'}`)
console.log(`Asked for before it, or in the second after its first frame: ${sent.toFixed(1)} MB, ${word(sent, BUDGET.megabytes)} the budget of ${BUDGET.megabytes} MB`)
console.log(`The proposed budgets, not agreed: map in ${PROPOSED.first.map} s, then ${PROPOSED.second.map} on a second visit; riding ${PROPOSED.first.press} s after the press; no block over ${PROPOSED.first.block} ms.`)
if (about.load > cpus().length) console.log(`The machine is busy (load ${about.load} on ${cpus().length} cores): do not record these times as its speed.`)

// ---------- The gate. One row a city in the file that perf:counts keeps, under "<city> start".
const FILE = new URL('counts.json', import.meta.url), key = `${city} start`, over: string[] = [], less: string[] = []
const now: Record<string, number> = {
  'MB before the first screen': MB(before(first, first.seen.map)), 'requests before the first screen': before(first, first.seen.map).length,
  'MB before the first pedal': sent, 'requests before the first pedal': files.length,
  'MB from opening to riding': MB(before(first, first.seen.riding)), 'requests from opening to riding': before(first, first.seen.riding).length, 'MB on a second visit': MB(before(second, second.seen.riding)),
}
const kept: Record<string, Record<string, number | string>> = JSON.parse(readFileSync(FILE, 'utf8')), was = kept[key], usual = mbit === 50 && !wait && quality === 'high' && !has('webgl') && !has('url'), write = has('write')
const rows = Object.fromEntries(Object.entries(now).map(([k, v]) => {
  const old = was?.[k], { share, least } = ROOM[k.startsWith('MB') ? 'MB' : 'requests'], room = typeof old === 'number' ? Math.max(old * share, least) : 0, up = typeof old === 'number' && v > old + room, down = typeof old === 'number' && v < old - room
  if (typeof old !== 'number') over.push(`${k}: nothing recorded`); if (up) over.push(`${k}: ${old} to ${v}`); if (down) less.push(k)
  return [k, { was: old ?? '-', now: v, '': up ? 'MORE' : down ? 'less' : '' }]
}))
console.log(key); console.table(rows)
if (was && was.pack !== game.about.pack) console.log(`The city pack is another one: ${was.pack} was recorded, this is ${game.about.pack}.`)
let failed = false
if (!usual) console.log('Not compared: the recorded numbers are for 50 Mbit/s, high quality, WebGPU, a press at once and a local build.')
else if (write) { kept[key] = { pack: game.about.pack!, ...now }; writeFileSync(FILE, `${JSON.stringify(kept, null, 1)}\n`); console.log('Written to scripts/counts.json.') }
else if (over.length) { failed = true; console.log(`FAIL, the start of ${city} is heavier or has no record:\n${over.join('\n')}\nMake it lighter, or record it with -- --write in a commit that says why.`) }
else console.log(`The start is no heavier than recorded.${less.length ? ' It is lighter: record that with -- --write, or it can creep back unseen.' : ''}`)
if (problems.size) console.log([...problems].join('\n'))
mkdirSync('artifacts/perf', { recursive: true }); writeFileSync(`artifacts/perf/load-${file}-${direct.backend.replace(/\W/g, '')}-${quality}.json`, JSON.stringify({ about, visits, straight, steps, now, was, sizes, problems: [...problems] }, null, 1))
await game.close()
process.exit(failed || problems.size ? 1 : 0)
