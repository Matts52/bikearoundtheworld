// Finds a street, a crossing or a named place from what someone types, using only the city pack.
import type { Vec } from '../geo/coords.ts'
import { dist } from '../geo/polyline.ts'
import type { City } from '../world/city.ts'
import type { Router } from './router.ts'

export interface Named { name: string; detail: string; p: Vec }
interface Entry extends Named { words: string[]; rank: number }
const KIND: Record<string, string> = { park: 'Park', stop: 'Transit stop', artwork: 'Artwork', museum: 'Museum', viewpoint: 'Viewpoint', historic: 'Historic place', attraction: 'Sight' }
const LONG: Record<string, string> = { st: 'street', ave: 'avenue', av: 'avenue', blvd: 'boulevard', aly: 'alley', ln: 'lane', ct: 'court', ter: 'terrace' }
const words = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f'’]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)
const SMALL = new Set(['and', 'at', 'the', 'near'])

export class Search {
  private entries: Entry[] = []
  private crossings: { p: Vec; streets: string[] }[] = []
  private router: Router
  constructor(city: City, router: Router) {
    this.router = router
    const g = city.graph, add = (name: string, detail: string, p: Vec, rank: number) => this.entries.push({ name, detail, p, rank, words: words(name) })
    for (const p of city.streets.places) {
      // A big park's middle is far from any street, so go to the street nearest to it.
      let best: Vec | null = this.router.snap(p.p)?.p ?? null
      if (!best) { let near = 400; for (const e of g.near(p.p[0] - 400, p.p[1] - 400, p.p[0] + 400, p.p[1] + 400)) if (e.src.bikeOk) { const h = e.line.nearest(p.p); if (h.d < near && this.router.snap(h.p)) { near = h.d; best = this.router.snap(h.p)!.p } } }
      if (best) add(p.name, KIND[p.kind] ?? 'Place', best, p.kind === 'stop' ? 3 : 0)
    }
    // A park that runs off the map has no place of its own: use the part of it that can be reached.
    const named = new Set(city.streets.places.map((p) => p.name)), [w, s, e, n] = city.info.bounds
    for (const a of city.streets.areas) if (a.name && !named.has(a.name)) {
      const on = a.ring.filter((p) => p[0] > w && p[0] < e && p[1] > s && p[1] < n), mid: Vec = [on.reduce((t, p) => t + p[0], 0) / on.length, on.reduce((t, p) => t + p[1], 0) / on.length]
      const at = on.map((p) => router.snap(p)?.p).filter((p) => p !== undefined).sort((x, y) => dist(x, mid) - dist(y, mid))[0]
      if (at) { named.add(a.name); add(a.name, { park: 'Park', playground: 'Playground', pitch: 'Sports ground', wood: 'Wood' }[a.kind], at, 0) }
    }
    const seen = new Map<string, Vec[]>()
    for (const j of g.junctions) {
      const at = this.router.snap(j.p)
      if (!at) continue
      // At the map's edge the nearest place one can ride may be a block away, on another street: leave those out.
      const here = new Set([...g.around(at.p, 30)].filter((e) => e.line.nearest(at.p).d < 30).map((e) => e.src.name))
      const streets = [...new Set(j.approaches.map((a) => g.edges[a.edge].src).filter((e) => e.bikeOk && here.has(e.name) && e.name).map((e) => e.name))].sort()
      if (streets.length > 1) this.crossings.push({ p: at.p, streets })
      for (const a of streets) for (const b of streets) if (a < b) {
        // A divided street crosses twice, a few steps apart: that is one crossing to a person.
        const key = `${a}|${b}`, was = seen.get(key) ?? []
        if (was.some((q) => dist(q, at.p) < 80)) continue
        seen.set(key, [...was, at.p]); add(`${a} and ${b}`, was.length ? 'Crossing, another one' : 'Crossing', at.p, 2)
      }
    }
  }
  /** Best first. With nothing typed, the named places in order, so there is something to pick without a keyboard. */
  find(text: string, limit = 40): Named[] {
    const all = words(text), want = all.filter((w) => !SMALL.has(w))
    if (!want.length) return all.length ? [] : this.entries.filter((e) => e.rank === 0).sort((a, b) => a.name.localeCompare(b.name))
    const fits = (word: string, w: string) => word.startsWith(w) || (w in LONG && word === LONG[w])
    const scored: { e: Entry; score: number }[] = []
    for (const e of this.entries) {
      // Each typed word needs a word of its own, so "church church" is not Church Street and anything.
      const left = [...e.words]
      let score = e.rank * 2, ok = true
      for (const w of want) {
        const exact = left.indexOf(w), i = exact >= 0 ? exact : left.findIndex((x) => fits(x, w))
        if (i < 0) { ok = false; break }
        if (exact < 0) score += 1
        left.splice(i, 1)
      }
      if (!ok) continue
      if (!fits(e.words[0], want[0])) score += 3
      scored.push({ e: want.length > 1 && !fits(e.words[0], want[0]) ? turned(e) : e, score })
    }
    return scored.sort((a, b) => a.score - b.score || a.e.name.localeCompare(b.e.name)).slice(0, limit).map(({ e }) => e)
  }
  /** What to call a point someone clicked: its street, and the crossing it is at or near. */
  label(p: Vec): string {
    const e = this.router.snap(p)?.edge.src, own = e ? e.name || (e.kind === 'path' ? 'Bike path' : 'Unnamed street') : 'A point on the map'
    let near: string | null = null, best = 160
    for (const c of this.crossings) { const d = dist(c.p, p); if (d < best && (!e?.name || c.streets.includes(own))) { best = d; near = e?.name ? c.streets.find((s) => s !== own)! : c.streets[0] } }
    return near ? `${own} ${best < 15 ? 'and' : 'near'} ${near}` : own
  }
}
/** "Scott Street and Haight Street" for someone who typed Scott first. */
const turned = (e: Entry): Entry => { const [a, b] = e.name.split(' and '); return e.rank === 2 ? { ...e, name: `${b} and ${a}` } : e }
