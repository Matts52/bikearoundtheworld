// Where does the work go that the frame does not see? For BUG-58: the page's process works half as hard again at speed, and script in the frame explains a third of that.
// Records every thread of every process of the browser, standing and at speed on the same stretch as near-and-fast.ts, and says for each thread how busy it was,
// which functions it was in (page and workers), and how much memory was made and collected.
// `--to coit`: instead of the suggested ride, rides up to a sight from `--from` metres away (600), for BUG-59: is arriving at a landmark heavier than a street?
// Usage: npx vite build --minify false --outDir artifacts/dist-profile && node scripts/probes/threads.ts --dist artifacts/dist-profile [--city new-york] [--speeds 0,11.4] [--metres 200] [--to coit [--from 600]] [--rounds 1] [--quality high] [--top 25] [--plain]
// Recording costs something itself: read the differences between speeds, and take the process's share from near-and-fast.ts.
import { mkdirSync, writeFileSync } from 'node:fs'
import { cpus } from 'node:os'
import { flag, has, load, open, page as newPage } from './browser.ts'

interface Ev { name: string; cat: string; ph: string; pid: number; tid: number; ts: number; dur?: number; tdur?: number; id?: string; args?: any }
const city = flag('city', 'sf-wiggle'), q = city === 'sf-wiggle' ? '' : `city=${city}&`, speeds = flag('speeds', '0,11.4').split(',').map(Number), metres = Number(flag('metres', '200')), rounds = Number(flag('rounds', '1')), top = Number(flag('top', '25'))
const to = flag('to'), from = Number(flag('from', '600'))
const at = (l: number[], share: number) => { const s = l.slice().sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(s.length * share))] ?? 0 }
const { browser, base, close } = await open(), whole = await browser.newBrowserCDPSession()
const work = async () => { const { processInfo } = await whole.send('SystemInfo.getProcessInfo'), sum = (type: string) => processInfo.filter((p) => p.type === type).reduce((s, p) => s + p.cpuTime, 0); return { at: performance.now() / 1000, page: sum('renderer'), graphics: sum('GPU') } }

/** What one recording says, all in milliseconds for each second recorded. */
interface Told { pool: Record<string, number>; seconds: number; process: Record<string, number>; threads: Record<string, number>; main: Record<string, number>; self: Record<string, Record<string, number>>; within: Record<string, Record<string, number>>; collected: { minor: number; major: number; MB: number } }
function read(events: Ev[], seconds: number): Told {
  const threadName = new Map<string, string>(), processName = new Map<number, string>()
  for (const e of events) if (e.ph === 'M') { if (e.name === 'thread_name') threadName.set(`${e.pid}:${e.tid}`, e.args.name); if (e.name === 'process_name') processName.set(e.pid, e.args.name) }
  const named = (e: { pid: number; tid: number }) => `${processName.get(e.pid) ?? '?'} / ${(threadName.get(`${e.pid}:${e.tid}`) ?? '?').replace(/\d+$/, '').replace(/ThreadPool(Foreground|Background)Worker/, 'thread pool').replace(/DedicatedWorker thread/, 'a worker of ours')}`
  // The outermost tasks of each thread, by the thread's own clock: time it was really running.
  const tasks = events.filter((e) => e.ph === 'X' && e.tdur !== undefined && (e.name === 'ThreadControllerImpl::RunTask' || e.name === 'ThreadPool_RunTask' || e.name === 'SequenceManager::DoWork')).sort((a, b) => a.ts - b.ts)
  const until = new Map<string, number>(), threads: Record<string, number> = {}
  for (const e of tasks) { const k = `${e.pid}:${e.tid}`; if (e.ts < (until.get(k) ?? 0)) continue; until.set(k, e.ts + (e.dur ?? 0)); threads[named(e)] = (threads[named(e)] ?? 0) + e.tdur! / 1000 / seconds }
  // On the page's own thread: named pieces of work, each counted whole. They nest, so they do not add up.
  const mainOf = (e: Ev) => threadName.get(`${e.pid}:${e.tid}`) === 'CrRendererMain', main: Record<string, number> = {}
  for (const e of events) if (e.ph === 'X' && e.tdur !== undefined && mainOf(e) && /devtools\.timeline|v8/.test(e.cat) && !/RunTask/.test(e.name)) main[e.name] = (main[e.name] ?? 0) + e.tdur / 1000 / seconds
  // In the browser's shared pool of threads: who sent the task, and what named work it held.
  const pool: Record<string, number> = {}, inPool = (e: Ev) => /ThreadPool/.test(threadName.get(`${e.pid}:${e.tid}`) ?? '') && processName.get(e.pid) === 'Renderer'
  for (const e of events) if (e.ph === 'X' && e.tdur !== undefined && inPool(e)) { const k = e.name === 'ThreadPool_RunTask' ? `sent by ${e.args?.src_func ?? '?'}` : e.name; pool[k] = (pool[k] ?? 0) + e.tdur / 1000 / seconds }
  const collected = { minor: 0, major: 0, MB: 0 }
  for (const e of events) if (e.ph === 'X' && (e.name === 'MinorGC' || e.name === 'MajorGC') && mainOf(e)) { collected[e.name === 'MinorGC' ? 'minor' : 'major'] += 1 / seconds; collected.MB += Math.max(0, (e.args?.usedHeapSizeBefore ?? 0) - (e.args?.usedHeapSizeAfter ?? 0)) / 1e6 / seconds }
  // Samples of script, thread by thread.
  const where = new Map<string, string>(), nodes = new Map<string, Map<number, { f: string; parent?: number }>>(), self: Told['self'] = {}, within: Told['within'] = {}
  for (const e of events) if (e.name === 'Profile') where.set(`${e.pid}:${e.id}`, named(e))
  for (const e of events) if (e.name === 'ProfileChunk') {
    const k = `${e.pid}:${e.id}`, t = where.get(k) ?? '?', c = e.args.data.cpuProfile ?? {}, mine = nodes.get(k) ?? new Map(); nodes.set(k, mine)
    for (const n of c.nodes ?? []) mine.set(n.id, { f: `${n.callFrame.functionName || '(anonymous)'}${n.callFrame.url ? `:${(n.callFrame.url as string).split('/').pop()!.replace(/-[\w-]{8}\.js$/, '')}:${n.callFrame.lineNumber + 1}` : ''}`, parent: n.parent })
    const deltas: number[] = e.args.data.timeDeltas ?? []
    ;(c.samples ?? []).forEach((id: number, i: number) => {
      const ms = (deltas[i] ?? 0) / 1000 / seconds, n = mine.get(id); if (!n) return
      const s = (self[t] ??= {}); s[n.f] = (s[n.f] ?? 0) + ms
      const w = (within[t] ??= {}), seen = new Set<string>(); for (let x: typeof n | undefined = n; x; x = x.parent === undefined ? undefined : mine.get(x.parent)) if (!seen.has(x.f)) { seen.add(x.f); w[x.f] = (w[x.f] ?? 0) + ms }
    })
  }
  return { pool, seconds, process: {}, threads, main, self, within, collected }
}

const told: Record<number, Told[]> = {}
for (let k = 0; k < rounds; k++) for (const speed of k % 2 ? speeds.slice().reverse() : speeds) {
  const { page, context, ready } = await newPage(browser, flag('quality', 'high'))
  await ready(`${base}?seed=1&${q}ride=wiggle`)
  await page.waitForFunction(() => { const g = (window as any).game; return !g.view.building && !g.nearby.coming.size }, undefined, { timeout: 30_000 }); await page.waitForTimeout(3000)
  const length = await page.evaluate(async ({ speed, to, from }) => {
    const w = window as any, g = w.game; g.view.pace.add = () => false
    if (to) {
      // A way along streets from a place about `from` metres off to one beside the sight.
      const l = g.city.streets.landmarks.find((x: any) => x.id === to); if (!l) throw new Error(`no sight ${to}: ${g.city.streets.landmarks.map((x: any) => x.id).join(' ')}`)
      const c = [0, 1].map((i) => l.pts.reduce((s: number, p: number[]) => s + p[i], 0) / l.pts.length), near = (d: number) => { let best = Infinity, p = c; for (const e of g.city.graph.around(c, d + 80)) { if (e.src.kind === 'freeway') continue; for (let s = 2; s < e.line.length; s += 6) { const o = e.line.place(s).p, off = Math.abs(Math.hypot(o[0] - c[0], o[1] - c[1]) - d); if (off < best) { best = off; p = o } } } return p }
      const stops = [near(from), near(40)]; await g.begin(stops[0], 'threads'); g.ridePilot(stops)
      const t0 = performance.now(); await new Promise((ok) => setTimeout(ok, 1500)); while (performance.now() - t0 < 30_000 && (g.view.building || g.nearby.coming.size)) await new Promise((ok) => setTimeout(ok, 200))
    } else g.ridePilot()
    const line = g.pilot.line; let was = performance.now(); w.gone = 5
    const tick = (t: number) => { const s = Math.min(line.length - 30, w.gone + (speed * Math.min(100, t - was)) / 1000); was = t; const at = line.place(s); g.bike.p = [...at.p]; g.bike.z = g.city.ground.height(at.p[0], at.p[1]); g.bike.heading = at.heading; g.bike.v = speed; if (g.guide) g.guide.s = s; w.gone = s; requestAnimationFrame(tick) }
    requestAnimationFrame(tick); return line.length as number
  }, { speed, to, from })
  const run = Math.min(to ? from : metres, length - 40)
  if (!speed) { await page.evaluate((s) => { (window as any).gone = s; (window as any).game.view.cut() }, 5 + run / 2); await page.waitForFunction(() => { const g = (window as any).game; return !g.view.building && !g.nearby.coming.size }); await page.waitForTimeout(3000) } else await page.waitForTimeout(1000)
  const seconds = speed ? (run - speed) / speed : 12
  // `--plain` leaves the samples of script out, which cost the most to take: the threads then add up to nearly the whole process.
  await browser.startTracing(page, { categories: ['toplevel', 'devtools.timeline', 'v8', 'disabled-by-default-v8.gc', ...(has('plain') ? [] : ['disabled-by-default-v8.cpu_profiler']), '__metadata'] })
  await page.evaluate(() => { (window as any).game.frames.length = 0 })
  const a = await work(), t0 = performance.now(); await page.waitForTimeout(seconds * 1000); const b = await work(), took = (performance.now() - t0) / 1000, script = (await page.evaluate(() => (window as any).game.frames.slice() as number[])).filter((_, i) => i % 2 === 1) // each frame is written down twice, in game.ts and in play.ts
  const trace = JSON.parse((await browser.stopTracing()).toString()) as { traceEvents: Ev[] }, t = read(trace.traceEvents, took)
  t.process = { 'page %': +((100 * (b.page - a.page)) / (b.at - a.at)).toFixed(1), 'graphics process %': +((100 * (b.graphics - a.graphics)) / (b.at - a.at)).toFixed(1), load: load()[0], frames: script.length, 'script ms': +(script.reduce((x, y) => x + y, 0) / Math.max(1, script.length)).toFixed(1), 'script p99': +at(script, 0.99).toFixed(1), 'script worst': +at(script, 1).toFixed(1), 'over 16.7': script.filter((x) => x > 16.7).length }
  ;(told[speed] ??= []).push(t); console.log(JSON.stringify({ round: k + 1, 'm/s': speed, seconds: +took.toFixed(1), ...t.process, collected: t.collected }))
  await context.close()
}

// The mean of the rounds, and what speed adds: the last speed less the first.
const mean = (l: number[]) => l.reduce((x, y) => x + y, 0) / Math.max(1, l.length), [slow, fast] = [speeds[0], speeds[speeds.length - 1]]
const table = (title: string, pick: (t: Told) => Record<string, number>, n: number, least = 0.05, by: 'more' | 'most' = 'more') => {
  const keys = new Set(speeds.flatMap((s) => told[s].flatMap((t) => Object.keys(pick(t))))), val = (s: number, key: string) => mean(told[s].map((t) => pick(t)[key] ?? 0))
  const rows = [...keys].map((key) => ({ key, ...Object.fromEntries(speeds.map((s) => [`${s} m/s`, +val(s, key).toFixed(2)])), more: +(val(fast, key) - val(slow, key)).toFixed(2) })).filter((r) => Math.abs(r.more) >= least || val(fast, r.key) >= least * 4).sort((x, y) => (by === 'more' ? y.more - x.more : val(fast, y.key) - val(fast, x.key))).slice(0, n)
  console.log(`\n## ${title}`); console.table(Object.fromEntries(rows.map(({ key, ...r }) => [key.slice(0, 70), r])))
  return rows
}
console.log(`\nMilliseconds of work in each second recorded: 10 is 1% of a core. "more" is ${fast} m/s less ${slow} m/s.`)
const out = {
  machine: cpus()[0].model, city, metres, process: Object.fromEntries(speeds.map((s) => [s, told[s].map((t) => t.process)])), collected: Object.fromEntries(speeds.map((s) => [s, told[s].map((t) => t.collected)])),
  threads: table('Every thread', (t) => t.threads, 30, 1),
  main: table("Named work on the page's thread (nested: does not add up)", (t) => t.main, 30, 1),
  pool: table("The browser's pool of threads, in the page's process (nested: does not add up)", (t) => t.pool, 30, 1),
  heaviest: table("The page's thread, heaviest first: in the function itself", (t) => t.self['Renderer / CrRendererMain'] ?? {}, 45, 0.3, 'most'),
  functions: Object.fromEntries([...new Set(speeds.flatMap((s) => told[s].flatMap((t) => Object.keys(t.self))))].map((thread) => [thread, { self: table(`${thread}: in the function itself`, (t) => t.self[thread] ?? {}, top, 0.3), within: table(`${thread}: with the function on the stack`, (t) => t.within[thread] ?? {}, top, 0.5) }])),
}
mkdirSync('artifacts/perf', { recursive: true }); writeFileSync(`artifacts/perf/threads-${city}${to ? `-${to}` : ''}.json`, JSON.stringify(out, null, 1))
await close(); process.exit(0)
