// Has the picture become heavier? Counts what is drawn, held and downloaded at two fixed places and compares with scripts/counts.json. About 30 seconds a city. Tests one thing: counts, which are the same on a busy machine, unlike times.
// Usage: npm run build && npm run perf:counts -- [--city new-york] [--write] [--dist folder] [--shots folder]
// Draw calls and triangles are those of the heaviest of 60 frames: the shadows are drawn anew on a beat of 12, and one frame read by chance differs by a third.
// Fails when a count rises by more than 5% (10% where the moving traffic takes part), and when a place has nothing to compare with. Its megabytes are unpacked; what the line carries at the start is `npm run perf:load`'s, in the same file. --write keeps the new numbers: do that only in a commit that says why they rose.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { openPage } from './carry.ts'
import { city, flag, has, inCity, open, placesOf } from './scenes.ts'

/** The two places counted, where they are not a city's first two scenes. Saskatoon: the towers, the riverbank with the river across the picture, and the houses of Rosewood. */
const TWO: Record<string, [string, string][]> = { saskatoon: [['downtown', 'ride=-106.66,52.1296&look=180'], ['riverbank', 'ride=-106.65737,52.12594&look=320'], ['rosewood', 'ride=-106.5563,52.0930&look=90']] }
const FILE = new URL('counts.json', import.meta.url), kept: Record<string, Record<string, number>> = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {}
const game = await open(4197), { page, problems, start, close } = await openPage(), over: string[] = []
let bytes = 0, files = 0
page.on('response', async (r) => { const b = await r.body().catch(() => null); if (b) { bytes += b.length; files++ } })
try {
  for (const [name, query] of TWO[city] ?? placesOf(city).scenes.slice(0, 2)) {
    bytes = files = 0
    await start(game.at(query)); await inCity(page)
    const first = { 'MB before the first pedal': +(bytes / 1e6).toFixed(1), 'files before the first pedal': files }
    await page.waitForTimeout(5000)
    const now: Record<string, number> = { ...first, ...(await page.evaluate(async () => { const v = (window as any).game.view, m = v.renderer.info.memory; let objects = 0, calls = 0, triangles = 0; for (let i = 0; i < 60; i++) { await new Promise(requestAnimationFrame); calls = Math.max(calls, v.info.calls); triangles = Math.max(triangles, v.info.triangles) } v.scene.traverse(() => objects++); return { 'draw calls': calls, triangles, objects, 'shapes held': m.geometries, 'pictures held': m.textures, 'graphics MB': Math.round(m.total / 1e6) } })) }
    const key = `${city} ${name}`, was = kept[key], rows: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(now)) { const old = was?.[k], room = /draw|tri|object/.test(k) ? 1.1 : 1.05, up = old !== undefined && v > old * room + 1; rows[k] = { was: old ?? '-', now: v, '': up ? 'MORE' : '' }; if (up) over.push(`${key}: ${k} ${old} to ${v}`) }
    console.log(key); console.table(rows)
    if (has('write')) kept[key] = now; else if (!was) over.push(`${key}: nothing recorded to compare with; -- --write records it`)
    if (flag('shots')) await page.screenshot({ path: `${flag('shots')}/${city}-${name}.png` })
  }
  if (has('write')) writeFileSync(FILE, `${JSON.stringify(kept, null, 1)}\n`)
  if (problems.size) console.log([...problems].join('\n'))
  console.log(over.length && !has('write') ? `HEAVIER:\n${over.join('\n')}` : has('write') ? 'Written to scripts/counts.json.' : 'No heavier than before.')
  process.exitCode = over.length && !has('write') ? 1 : 0
} finally { await close(); await game.close() }
process.exit()
