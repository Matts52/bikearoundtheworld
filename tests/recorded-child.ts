// Reads recorded rides in a process of its own, which tests/recorded.test.ts can stop: a loop without an end would hold up every other test. Prints one line of JSON.
import { readFileSync } from 'node:fs'
import { projection, type Vec } from '../src/geo/coords.ts'
import { rng } from '../src/geo/random.ts'
import { fromGpx, toGpx } from '../src/route/gpx.ts'
import { Router } from '../src/route/router.ts'
import { onMap } from '../src/world/area.ts'
import type { CITIES } from '../src/world/cities.ts'
import { pack } from './load.ts'

const [id, what] = process.argv.slice(2), c = pack(id as (typeof CITIES)[number]['id']).load(), router = new Router(c), { toLonLat } = projection(c.info.origin)
if (what === 'kept') {
  const pts: Vec[] = JSON.parse(readFileSync(new URL('recorded-rides.json', import.meta.url), 'utf8'))[id], { route } = router.match(pts)!
  console.log(JSON.stringify({ length: route.length, bad: route.pts.flat().filter((v) => !Number.isFinite(v)).length, NaNs: toGpx(c, route, 'x').split('NaN').length - 1 }))
} else {
  // One point a second at 5 m/s, wandering by about 3 m, with a wait of three minutes every 750 m.
  const chance = rng(what === 'waits' ? 5 : 6), [w, s, e, n] = c.info.bounds, place = (): Vec => { for (;;) { const p: Vec = [w + chance() * (e - w), s + chance() * (n - s)]; if (onMap(c.info, p)) return p } }, some = () => (chance() + chance() + chance() + chance() - 2) * 1.7 * 3 * 0.243, off: string[] = []
  let rides = 0
  for (let i = 0; i < 60 && rides < 12; i++) {
    const r = router.find([place(), place()], 'direct'); if (!r || r.length < 1000) continue
    rides++
    let dx = 0, dy = 0, to = 0, waited = 0
    const out: string[] = [], put = (p: Vec) => { dx = dx * 0.97 + some(); dy = dy * 0.97 + some(); const [lon, lat] = toLonLat(p[0] + dx, p[1] + dy); out.push(`<trkpt lat="${lat.toFixed(6)}" lon="${lon.toFixed(6)}"/>`) }
    for (let k = 1; k < r.pts.length; k++) {
      const a = r.pts[k - 1], b = r.pts[k], L = Math.hypot(b[0] - a[0], b[1] - a[1])
      for (; to < L; to += 5) { const p: Vec = [a[0] + ((b[0] - a[0]) * to) / L, a[1] + ((b[1] - a[1]) * to) / L]; put(p); if (what === 'waits' && out.length - waited > 150) { for (let t = 0; t < 180; t++) put(p); waited = out.length } }
      to -= L
    }
    const { route, missed } = fromGpx(c, router, out.join(''))
    if (!(Math.abs(route.length - r.length) < r.length * 0.05)) off.push(`${r.length.toFixed(0)} m came back as ${route.length.toFixed(0)}, ${missed} missed`)
  }
  console.log(JSON.stringify({ rides, off }))
}
