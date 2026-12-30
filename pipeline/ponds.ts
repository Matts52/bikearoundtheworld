// Ponds and lakes that lie level. The map says where one is, the survey how high: a low middle of what it read there, for banks and reeds only ever stand higher.
import type { Vec } from '../src/geo/coords.ts'
import { area, boxOf, Grid, inside, simplify } from '../src/geo/polyline.ts'
import { cm, type Osm } from './frame.ts'
import { closeRings } from './baku.ts'

/** `fine` is NaN where no survey looked: a pond nobody measured is left as the ground is. Rivers are not ponds (water.ts). */
export function levelPonds(osm: Osm[], pt: (p: number[]) => Vec, fine: (x: number, y: number) => number, here: (p: Vec) => boolean) {
  const all = new Grid<{ ring: Vec[]; holes: Vec[][]; z: number }>(60), report = { levelled: 0, 'not measured, left as they were': 0 }
  const lines = (o: Osm, role: string) => (o.type === 'way' ? (role === 'outer' && o.geometry ? [o.geometry] : []) : (o.members ?? []).filter((m) => m.role === role && m.geometry).map((m) => m.geometry!)).map((g) => g.map((q) => pt([q.lon, q.lat])))
  for (const o of osm) {
    if (o.tags?.natural !== 'water' || ['river', 'stream', 'canal'].includes(o.tags.water ?? '') || /River$/.test(o.tags.name ?? '')) continue
    const holes = closeRings(lines(o, 'inner')).rings
    for (const whole of closeRings(lines(o, 'outer')).rings) {
      const ring = simplify([...whole, whole[0]], 0.3).slice(0, -1)
      if (ring.length < 3 || Math.abs(area(ring)) < 60 || !ring.some(here)) continue
      const [w, s, e, n] = boxOf(ring), step = Math.max(1.5, Math.sqrt(((e - w) * (n - s)) / 2500)), read: number[] = []
      for (let y = s + step / 2; y < n; y += step) for (let x = w + step / 2; x < e; x += step) if (inside([x, y], ring) && !holes.some((h) => inside([x, y], h))) { const z = fine(x, y); if (Number.isFinite(z)) read.push(z) }
      if (read.length < 5) { report['not measured, left as they were']++; continue }
      read.sort((a, b) => a - b); all.add({ ring, holes, z: cm(read[Math.floor(read.length / 3)]) }, w, s, e, n); report.levelled++
    }
  }
  return { report, at: (x: number, y: number) => { for (const p of all.around([x, y], 0)) if (inside([x, y], p.ring) && !p.holes.some((h) => inside([x, y], h))) return p.z } }
}
