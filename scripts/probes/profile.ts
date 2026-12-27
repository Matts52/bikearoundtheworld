// Names the functions that take the time and make the garbage: once while loading, once in 30 seconds of the pilot riding the Wiggle. Then lists what the scene holds.
// Use a build that keeps function names: npx vite build --minify false --outDir artifacts/dist-profile
// Usage: node scripts/probes/profile.ts --dist artifacts/dist-profile [--webgl] [--out artifacts/perf/profile]
// It writes two .cpuprofile files, which Chrome's developer tools open, and which callers.mjs can question.
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { at, flag, has, load, open, page as newPage } from './browser.ts'

interface Node { id: number; callFrame: { functionName: string; url: string; lineNumber: number }; children?: number[] }
interface Profile { nodes: Node[]; samples: number[]; timeDeltas: number[] }
interface Sampled { callFrame: Node['callFrame']; selfSize: number; children?: Sampled[] }
const label = (f: Node['callFrame']) => `${f.functionName || '(anonymous)'}${f.url ? `:${f.lineNumber + 1}` : ''}`

/** Time in each function itself, and time with the function anywhere on the stack. */
function summarise(p: Profile, title: string, top: number) {
  const byId = new Map(p.nodes.map((n) => [n.id, n])), parent = new Map<number, number>(), self = new Map<string, number>(), within = new Map<string, number>()
  for (const n of p.nodes) for (const c of n.children ?? []) parent.set(c, n.id)
  let total = 0
  p.samples.forEach((id, i) => {
    const dt = (p.timeDeltas[i] ?? 0) / 1000, name = label(byId.get(id)!.callFrame), seen = new Set<string>(); total += dt
    self.set(name, (self.get(name) ?? 0) + dt)
    for (let k: number | undefined = id; k !== undefined; k = parent.get(k)) { const f = byId.get(k)!.callFrame.functionName; if (f && !seen.has(f)) { seen.add(f); within.set(f, (within.get(f) ?? 0) + dt) } }
  })
  const busy = total - (self.get('(idle)') ?? 0), row = ([k, v]: [string, number]) => console.log(`  ${v.toFixed(0).padStart(6)} ms ${((100 * v) / busy).toFixed(1).padStart(5)}%  ${k}`)
  console.log(`\n## ${title}: ${busy.toFixed(0)} ms busy of ${total.toFixed(0)} ms; collecting memory ${(self.get('(garbage collector)') ?? 0).toFixed(0)} ms`)
  console.log('In the function itself:'); [...self].filter(([k]) => k !== '(idle)').sort((a, b) => b[1] - a[1]).slice(0, top).forEach(row)
  console.log('With the function on the stack:'); [...within].filter(([k]) => k !== '(idle)' && k !== '(root)').sort((a, b) => b[1] - a[1]).slice(0, top).forEach(row)
}

const out = flag('out', 'artifacts/perf/profile'), SECONDS = 30
mkdirSync(dirname(out), { recursive: true })
const { browser, base, close } = await open(), { page, context, ready } = await newPage(browser), cdp = await context.newCDPSession(page)
await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 })

await cdp.send('Profiler.start')
const t0 = Date.now()
await ready(`${base}?seed=1&ride=wiggle&auto${has('webgl') ? '&webgl' : ''}`)
const loading = (await cdp.send('Profiler.stop')).profile as unknown as Profile
console.log(JSON.stringify({ load: load(), readyMs: Date.now() - t0, backend: await page.evaluate(() => (window as any).game.view.backend) }))
summarise(loading, 'Loading, from opening the page to ready', 30); writeFileSync(`${out}-loading.cpuprofile`, JSON.stringify(loading))

await page.waitForTimeout(6000) // let the tiles around the start finish
await cdp.send('HeapProfiler.enable'); await cdp.send('HeapProfiler.collectGarbage')
const kept = (await cdp.send('Runtime.getHeapUsage')).usedSize
await cdp.send('HeapProfiler.startSampling', { samplingInterval: 16384, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true })
await cdp.send('Profiler.start')
const frames = await page.evaluate((ms) => new Promise<{ script: number[]; heap: number[] }>((done) => {
  const g = (window as any).game, heap: number[] = [], end = performance.now() + ms; let n = 0; g.frames.length = 0
  const tick = (now: number) => { if (++n % 60 === 0) heap.push(Math.round((performance as any).memory.usedJSHeapSize / 1e6)); if (now < end) requestAnimationFrame(tick); else done({ script: g.frames.slice(), heap }) }
  requestAnimationFrame(tick)
}), SECONDS * 1000)
const riding = (await cdp.send('Profiler.stop')).profile as unknown as Profile, made = (await cdp.send('HeapProfiler.stopSampling')).profile as unknown as { head: Sampled }
console.log(`\nRiding ${SECONDS} s at the screen's rate: script in a frame, middle ${at(frames.script, 0.5).toFixed(1)}, 99th percentile ${at(frames.script, 0.99).toFixed(1)}, worst ${at(frames.script, 1).toFixed(1)} ms; over 8 ms in ${frames.script.filter((x) => x > 8).length} of ${frames.script.length} frames, over 16 ms in ${frames.script.filter((x) => x > 16).length}`)
console.log(`script memory each second, MB: ${frames.heap.join(' ')}`)
summarise(riding, `Riding, ${SECONDS} s`, 40); writeFileSync(`${out}-riding.cpuprofile`, JSON.stringify(riding))

// Memory made, by the function that made it, counting what was collected again.
const sites = new Map<string, number>(); let all = 0
const walk = (n: Sampled) => { if (n.selfSize) { sites.set(label(n.callFrame), (sites.get(label(n.callFrame)) ?? 0) + n.selfSize); all += n.selfSize } n.children?.forEach(walk) }
walk(made.head)
console.log(`\n## Memory made while riding: ${(all / 1e6).toFixed(0)} MB in ${SECONDS} s, ${(all / 1e6 / SECONDS).toFixed(1)} MB a second. Kept before the ride: ${(kept / 1e6).toFixed(0)} MB`)
for (const [k, v] of [...sites].sort((a, b) => b[1] - a[1]).slice(0, 30)) console.log(`  ${(v / 1e6).toFixed(1).padStart(7)} MB ${((100 * v) / all).toFixed(1).padStart(5)}%  ${k}`)

const scene = await page.evaluate(() => {
  const g = (window as any).game, v = g.view, i = v.renderer.info.memory, land = [...v.land.tiles.values()] as any[], dots = land.reduce((a, t) => a + t.texture.image.width * t.texture.image.height, 0)
  let objects = 0, bytes = 0; const seen = new Set<unknown>()
  v.scene.traverse((o: any) => { objects++; const geo = o.geometry; if (!geo || seen.has(geo)) return; seen.add(geo); for (const a of Object.values(geo.attributes) as any[]) bytes += a.array.byteLength; if (geo.index) bytes += geo.index.array.byteLength })
  return { drawCalls: v.info.calls, triangles: v.info.triangles, objectsInScene: objects, tilesOpen: v.tiles.size, groundPictures: land.length, groundPicturesOf1024: land.filter((t) => t.texture.image.width === 1024).length, groundPicturesMB: Math.round((dots * 4) / 1e6), groundPicturesWithSmallerCopiesMB: Math.round((dots * 4 * 4) / 3 / 1e6), shapesKeptByScriptMB: Math.round(bytes / 1e6), rendererCountsMB: { textures: Math.round(i.texturesSize / 1e6), shapes: Math.round(i.attributesSize / 1e6), all: Math.round(i.total / 1e6) }, textures: i.textures, shaderPrograms: i.programs, groundPaints: v.land.painted }
})
console.log('\n## The scene after the ride'); console.log(JSON.stringify(scene, null, 1))
await close(); process.exit(0)
