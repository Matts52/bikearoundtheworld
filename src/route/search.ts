// Finds a street, a crossing or a named place from what someone types, using only the city pack.
import type { Vec } from '../geo/coords.ts'
import { dist } from '../geo/polyline.ts'
import { onMap } from '../world/area.ts'
import type { City } from '../world/city.ts'
import { begins, findPlaces, type Place, plain, sound, spelled } from '../world/places.ts'
import type { Router } from './router.ts'

/** `p` is where to ride to. For a place without a street one can use, it is the place itself. */
export interface Named { name: string; detail: string; p: Vec; place?: Place }
/** `ways`: the words of each way to say it, the map's own name first. `heard`: the same as English spells them, for names that need it. */
interface Entry extends Named { ways: { words: string[]; heard: string[] | null }[] }
const LONG: Record<string, string> = { st: 'street', ave: 'avenue', av: 'avenue', blvd: 'boulevard', aly: 'alley', ln: 'lane', ct: 'court', ter: 'terrace' }
const words = (text: string) => plain(text).split(' ').filter(Boolean)
const way = (text: string) => ({ words: words(text), heard: spelled(text) ? words(sound(text)) : null })
const SMALL = new Set(['and', 'at', 'the', 'near'])
/** What people call a station that the map calls only "station". */
const TRAINS = new Set(['train', 'trains', 'rail', 'railway', 'metro', 'subway', 'underground', 'tube'])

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
      if (at) { named.add(a.name); this.parks.push({ name: a.name, detail: 'Park, partly off this map', p: at, ways: [way(a.name)] }) }
    }
    /** All names of a street: the map's, the English one, old ones. */
    const { names } = city.streets, called = (street: string) => { const more = names?.[street]; return [...new Set([street, more?.en ?? '', ...(more?.alt ?? '').split(';')].map((n) => n.trim()).filter(Boolean))] }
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
        seen.set(key, [...was, at.p]); this.entries.push({ name: `${a} and ${b}`, detail: was.length ? 'Crossing, another one' : 'Crossing', p: at.p, ways: called(a).flatMap((x) => called(b).map((y) => way(`${x} ${y}`))) })
      }
    }
  }
  /** Best first: places whose name begins like this, then crossings, then other places. With nothing typed, the places worth finding, nearest first, so there is something to pick without a keyboard. */
  find(text: string, near: Vec = [0, 0]): Named[] {
    const found = this.named(text, near), kind = words(text)
    // Nothing is called "train station" here: then any station will do, those one can ride to first.
    if (found.length || !kind.some((w) => TRAINS.has(w)) || !kind.every((w) => TRAINS.has(w) || SMALL.has(w) || /^stations?$/.test(w))) return found
    // Who asks for a train wants the stop by the railway station, which may have no street of its own to ride to.
    const rail = kind.some((w) => /^(train|rail)/.test(w)) ? findPlaces(this.places, 'railway station', near, 1)[0] : undefined; if (rail) near = rail.p
    const stops = this.places.filter((p) => p.kind === 'stop' && /station/.test(p.what)).sort((a, b) => Number(!a.door) - Number(!b.door) || dist(a.p, near) - dist(b.p, near) || a.name.localeCompare(b.name))
    return stops.slice(0, 12).map(asNamed)
  }
  private named(text: string, near: Vec): Named[] {
    const all = words(text), want = all.filter((w) => !SMALL.has(w))
    if (!want.length) return all.length ? [] : this.places.filter((p) => p.find && p.door).sort((a, b) => dist(a.p, near) - dist(b.p, near) || a.name.localeCompare(b.name)).map(asNamed).concat(this.parks)
    const hits = findPlaces(this.places, text, near, 24), called = (p: Place) => [p.name, ...(p.alt?.split(/[,;]/) ?? [])].map((n) => begins(n, text)), starts = hits.filter((p) => called(p).some(Boolean)), exact = (p: Place) => called(p).includes('whole'), long = plain(text).split(' ').length + 1
    // The park before the cafe that is named after it, and before the car rental that has half its name.
    const first = [...starts.filter((p) => exact(p) && p.find), ...(starts.some((p) => exact(p) && p.find) ? [] : starts.filter((p) => !exact(p) && p.find && plain(p.name).split(' ').length <= long)), ...starts.filter((p) => exact(p) && !p.find), ...starts.filter((p) => !exact(p) && p.find), ...starts.filter((p) => !exact(p) && !p.find)].filter((p, i, l) => l.indexOf(p) === i).slice(0, 6)
    return [...this.parks.filter(({ ways: [p] }) => want.every((w) => p.words.some((x) => x.startsWith(w)) || p.heard?.some((x) => x.startsWith(sound(w))))), ...first.map(asNamed), ...this.crossing(want).slice(0, 24), ...hits.filter((p) => !first.includes(p)).slice(0, 12).map(asNamed)]
  }
  private crossing(want: string[]): Named[] {
    const fits = (word: string, w: string) => word.startsWith(w) || (w in LONG && word === LONG[w])
    const scored: { e: Entry; score: number }[] = [], heard = want.map(sound)
    /** Null when it does not fit. Each typed word needs a word of its own, so "church church" is not Church Street and anything. */
    const scoreOf = (own: string[], typed: string[]): number | null => {
      const left = [...own]
      let score = 0
      for (const w of typed) {
        const exact = left.indexOf(w), i = exact >= 0 ? exact : left.findIndex((x) => fits(x, w))
        if (i < 0) return null
        if (exact < 0) score += 1
        left.splice(i, 1)
      }
      return score + (fits(own[0], typed[0]) ? 0 : 3)
    }
    for (const e of this.entries) {
      // The best way to say it. As the map writes it goes before another name, and that before how it sounds.
      let best: { score: number; turn: boolean } | null = null
      e.ways.forEach((w, i) => { for (const [own, typed, more] of [[w.words, want, 0], [w.heard, heard, 0.25]] as const) { const s = own && scoreOf(own, typed), score = (s ?? 0) + more + (i ? 0.5 : 0); if (own && s !== null && (!best || score < best.score)) best = { score, turn: want.length > 1 && !fits(own[0], typed[0]) } } })
      const hit = best as { score: number; turn: boolean } | null
      if (hit) scored.push({ e: hit.turn ? turned(e) : e, score: hit.score })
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
