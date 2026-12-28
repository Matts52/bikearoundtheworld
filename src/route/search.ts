// Finds a street, a crossing or a named place from what someone types, using only the city pack.
import type { Vec } from '../geo/coords.ts'
import { dist } from '../geo/polyline.ts'
import { onMap } from '../world/area.ts'
import type { City } from '../world/city.ts'
import { findPlaces, type Place, plain } from '../world/places.ts'
import type { Router } from './router.ts'

/** `p` is where to ride to. For a place without a street one can use, it is the place itself. */
export interface Named { name: string; detail: string; p: Vec; place?: Place }
interface Entry extends Named { words: string[] }
const LONG: Record<string, string> = { st: 'street', ave: 'avenue', av: 'avenue', blvd: 'boulevard', aly: 'alley', ln: 'lane', ct: 'court', ter: 'terrace' }
const words = (text: string) => plain(text).split(' ').filter(Boolean)
const SMALL = new Set(['and', 'at', 'the', 'near'])

export class Search {
  private entries: Entry[] = []
  private crossings: { p: Vec; streets: string[] }[] = []
  private router: Router
  private places: Place[]
  /** Parks whose middle lies off the map have no place in the pack. */
  private parks: Entry[] = []
  constructor(city: City, router: Router) {
    this.router = router; this.places = city.streets.places
    const g = city.graph
    const named = new Set(this.places.map((p) => p.name))
    for (const a of city.streets.areas) if (a.name && a.kind === 'park' && !named.has(a.name)) {
      const on = a.ring.filter((p) => onMap(city.info, p)), mid: Vec = [on.reduce((t, p) => t + p[0], 0) / on.length, on.reduce((t, p) => t + p[1], 0) / on.length]
      const at = on.map((p) => router.snap(p)?.p).filter((p) => p !== undefined).sort((x, y) => dist(x, mid) - dist(y, mid))[0]
      if (at) { named.add(a.name); this.parks.push({ name: a.name, detail: 'Park, partly off this map', p: at, words: words(a.name) }) }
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
        seen.set(key, [...was, at.p]); this.entries.push({ name: `${a} and ${b}`, detail: was.length ? 'Crossing, another one' : 'Crossing', p: at.p, words: words(`${a} ${b}`) })
      }
    }
  }
  /** Best first: places whose name begins like this, then crossings, then other places. With nothing typed, the places worth finding, nearest first, so there is something to pick without a keyboard. */
  find(text: string, near: Vec = [0, 0]): Named[] {
    const all = words(text), want = all.filter((w) => !SMALL.has(w))
    if (!want.length) return all.length ? [] : this.places.filter((p) => p.find && p.door).sort((a, b) => dist(a.p, near) - dist(b.p, near) || a.name.localeCompare(b.name)).map(asNamed).concat(this.parks)
    const typed = plain(text), hits = findPlaces(this.places, text, near, 24), called = (p: Place) => [p.name, ...(p.alt?.split(', ') ?? [])].map(plain), starts = hits.filter((p) => called(p).some((n) => n.startsWith(typed))), exact = (p: Place) => called(p).includes(typed)
    // The park before the cafe that is named after it, and before the car rental that has half its name.
    const begins = [...starts.filter((p) => exact(p) && p.find), ...(starts.some((p) => exact(p) && p.find) ? [] : starts.filter((p) => !exact(p) && p.find && plain(p.name).split(' ').length <= typed.split(' ').length + 1)), ...starts.filter((p) => exact(p) && !p.find), ...starts.filter((p) => !exact(p) && p.find), ...starts.filter((p) => !exact(p) && !p.find)].filter((p, i, l) => l.indexOf(p) === i).slice(0, 6)
    return [...this.parks.filter((p) => want.every((w) => p.words.some((x) => x.startsWith(w)))), ...begins.map(asNamed), ...this.crossing(want).slice(0, 24), ...hits.filter((p) => !begins.includes(p)).slice(0, 12).map(asNamed)]
  }
  private crossing(want: string[]): Named[] {
    const fits = (word: string, w: string) => word.startsWith(w) || (w in LONG && word === LONG[w])
    const scored: { e: Entry; score: number }[] = []
    for (const e of this.entries) {
      // Each typed word needs a word of its own, so "church church" is not Church Street and anything.
      const left = [...e.words]
      let score = 0, ok = true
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
    return scored.sort((a, b) => a.score - b.score || a.e.name.localeCompare(b.e.name)).map(({ e }) => e)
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
const turned = (e: Entry): Entry => { const [a, b] = e.name.split(' and '); return { ...e, name: `${b} and ${a}` } }
const asNamed = (p: Place): Named => ({ name: p.name, detail: `${p.what[0].toUpperCase()}${p.what.slice(1)}${p.address ? `, ${p.address}` : p.street ? `, ${p.street}` : ''}${p.door ? '' : ', no street to ride there'}`, p: p.door ?? p.p, place: p })
