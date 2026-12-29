// Finds a ride, a place, a street or a crossing from what someone types, using only the city pack and the names the game itself shows.
import { projection, type Vec } from '../geo/coords.ts'
import { dist, Line } from '../geo/polyline.ts'
import { snap, wayThrough } from '../sim/way.ts'
import { onMap } from '../world/area.ts'
import type { City } from '../world/city.ts'
import type { Edge } from '../world/graph.ts'
import { findPlaces, type Place, plain, sound, spelled } from '../world/places.ts'

/** `p` is where to start or stop for it. For a place without a street one can use, it is the place itself. `look`: the way to face there, radians. `metres`: how long a ride is. */
export interface Named { name: string; detail: string; p: Vec; place?: Place; look?: number; metres?: number }
/** `ways`: the words of each way to say it, the map's own name first. `heard`: the same as English spells them, for names that need it. */
type Said = { words: string[]; heard: string[] | null }
interface Entry extends Named { ways: Said[] }
/** What comes first where both have all the words that were typed. What a city is known for goes before what is named after it: the beach before its cafe. */
const Rank = { Ride: 0, Spot: 1, Green: 2, Street: 3, Lesser: 4, Place: 5, Crossing: 6, Rest: 7 }
interface Known extends Entry { rank: number; at: Vec; /** Where to ride to, worked out only for what is shown. */ to: () => Pick<Named, 'p' | 'look' | 'metres'> | null }
const LONG: Record<string, string> = { st: 'street', ave: 'avenue', av: 'avenue', blvd: 'boulevard', aly: 'alley', ln: 'lane', ct: 'court', ter: 'terrace', sq: 'square', pk: 'park', rd: 'road', dr: 'drive', pl: 'place' }
const words = (text: string) => plain(text).split(' ').filter(Boolean)
const way = (text: string): Said => ({ words: words(text), heard: spelled(text) ? words(sound(text)) : null })
const SMALL = new Set(['and', 'at', 'the', 'near'])
/** What people call a station that the map calls only "station". */
const TRAINS = new Set(['train', 'trains', 'rail', 'railway', 'metro', 'subway', 'underground', 'tube'])
/** Areas with a name that no place in the pack stands for: a beach, a lake, a park whose middle lies off the map. */
const AREAS: Partial<Record<string, [number, string]>> = { park: [Rank.Green, 'Park'], beach: [Rank.Green, 'Beach'], wood: [Rank.Green, 'Wood'], garden: [Rank.Lesser, 'Garden'], water: [Rank.Lesser, 'Water'] }
/** `whole`: every typed word is a word of the name, not only its beginning. `exact`: and they are all of it. `first`: the name begins with them. */
interface Fit { whole: boolean; exact: boolean; first: boolean }
/** A name said in full and in its parts: "Qız Qalası (Maiden Tower)" is also either half. */
const forms = (...names: string[]) => [...new Set(names.flatMap((n) => [n, ...n.split(/[()/;]/)]).map((n) => n.trim()).filter(Boolean))].map(way)
const long = (w: string) => LONG[w] ?? w

/** "icerisheher" for İçəri Şəhər: written as one word, or as two. */
function joined(own: string[], typed: string[]): Fit | null {
  const a = own.join(''), b = typed.join(''); return b.length > 4 && a.startsWith(b) ? { whole: a === b, exact: a === b, first: true } : null
}
function fitOf(own: string[], typed: string[], initials: boolean): Fit | null {
  const left = own.filter((w) => !SMALL.has(w)), start = left[0]
  let whole = true
  for (const w of typed) {
    let i = left.findIndex((x) => long(x) === long(w)), n = 1
    if (i < 0) { whole = false; i = left.findIndex((x) => x.startsWith(w)) }
    // "gg park": the first letters of words that follow each other.
    if (i < 0 && initials && w.length > 1) { n = w.length; i = left.findIndex((_, k) => k + n <= left.length && [...w].every((c, j) => left[k + j][0] === c)) }
    if (i < 0) return joined(own, typed)
    left.splice(i, n)
  }
  return { whole, exact: whole && !left.length, first: !!start && (long(start) === long(typed[0]) || start.startsWith(typed[0])) }
}
const better = (a: Fit, b: Fit | null) => !b || Number(a.exact) * 4 + Number(a.whole) * 2 + Number(a.first) > Number(b.exact) * 4 + Number(b.whole) * 2 + Number(b.first)
function best(ways: Said[], typed: string[], heard: string[], initials = false): Fit | null {
  let top: Fit | null = null
  for (const w of ways) for (const f of [fitOf(w.words, typed, initials), w.heard && fitOf(w.heard, heard, false)]) if (f && better(f, top)) top = f
  return top
}

export class Search {
  private city: City
  private places: Place[]
  /** Both lists are made when first asked for: a ride can start without them. */
  private met: { entries: Entry[]; crossings: { p: Vec; streets: string[] }[] } | null = null
  private all: Known[] | null = null
  private said = new WeakMap<Place, Said[]>()
  constructor(city: City) { this.city = city; this.places = city.streets.places }
  /** Makes the lists now, so that the first letter typed does not wait for them. */
  ready() { void this.known; void this.crossed; findPlaces(this.places, 'park', [0, 0], 1) }

  /** Everything with a name but the shops and stops: rides, the names seen from above, parks and sights, streets. */
  private get known(): Known[] {
    if (this.all) return this.all
    const { city } = this, { graph: g, settings, streets } = city, out: Known[] = [], local = projection(city.info.origin).toLocal
    const add = (rank: number, name: string, detail: string, at: Vec, to: Known['to'], ways: Said[], place?: Place) => { const n = plain(name); by.set(n, [...(by.get(n) ?? []), at]); out.push({ rank, name, detail, at, p: at, to, ways, ...(place ? { place } : {}) }) }
    /** Told already, near here, under a name of more weight. */
    const by = new Map<string, Vec[]>(), told = (name: string, at: Vec, far: number) => (by.get(plain(name)) ?? []).some((p) => dist(p, at) < far)
    for (const r of [settings.ride, ...Object.values(settings.more ?? {})]) {
      const stops = r.stops.map((s) => local(s[0], s[1]))
      let to: ReturnType<Known['to']> | undefined
      add(Rank.Ride, r.name, `Ride. ${r.detail}`, stops[0], () => {
        if (to === undefined) { const found = wayThrough(city, stops), line = found && new Line(found.pts); to = line ? { p: line.place(1).p, look: line.place(1).heading, metres: line.length } : null }
        return to
      }, forms(r.name))
    }
    for (const s of streets.spots ?? []) if (!told(s.name, s.p, 3000)) add(Rank.Spot, s.name, '', s.p, () => ({ p: s.p, look: s.look }), forms(s.name))
    for (const p of this.places) if ((p.kind === 'park' || p.kind === 'sight' || p.find)) { this.mine.add(p.id); if (!told(p.name, p.p, p.kind === 'park' ? 6000 : 1500)) add(p.kind === 'park' ? (/^(park|square)$/.test(p.what) ? Rank.Green : Rank.Lesser) : p.why || /attraction|museum|square|castle|viewpoint/.test(p.what) ? Rank.Green : Rank.Lesser, p.name, asNamed(p).detail, p.p, () => ({ p: p.door ?? p.p }), this.waysOf(p), p) }
    for (const a of [...streets.areas, ...(streets.flow?.name ? [{ kind: 'water', name: streets.flow.name, ring: streets.flow.line }] : [])]) {
      const [rank, what] = AREAS[a.kind] ?? []; if (!a.name || rank === undefined || !what) continue
      const on = a.ring.filter((p) => onMap(city.info, p)); if (!on.length) continue
      const mid: Vec = [on.reduce((t, p) => t + p[0], 0) / on.length, on.reduce((t, p) => t + p[1], 0) / on.length]
      if (told(a.name, mid, 3000)) continue
      add(rank, a.name, `${what}${on.length < a.ring.length ? ', partly off this map' : ''}`, mid, () => { const at = on.map((p) => snap(city, p)?.p).filter((p) => p !== undefined).sort((x, y) => dist(x, mid) - dist(y, mid))[0]; return at ? { p: at } : null }, forms(a.name))
    }
    const named = new Map<string, Edge[]>()
    for (const e of g.edges) if (e.src.name && e.src.bikeOk && e.src.kind !== 'freeway' && !e.inner) named.set(e.src.name, [...(named.get(e.src.name) ?? []), e])
    for (const [name, list] of named) add(Rank.Street, name, list.some((e) => e.src.kind === 'street') ? 'Street' : 'Path', list[0].line.place(list[0].line.length / 2).p, () => null, this.called(name).flatMap((n) => forms(n)))
    this.blocks = named
    // Streets closed to all but people on foot, and stairs: the map has them, and one lands beside them.
    const feet = new Map<string, Vec[]>()
    for (const w of streets.walks) if (w.name && !named.has(w.name) && (w.shape === 'street' || w.kind === 'steps') && (feet.get(w.name)?.length ?? 0) < w.pts.length) { if (!feet.has(w.name)) add(Rank.Lesser, w.name, w.kind === 'steps' ? 'Stairs' : 'Street without cars', w.pts[w.pts.length >> 1], () => ({ p: feet.get(w.name!)![feet.get(w.name!)!.length >> 1] }), this.called(w.name).flatMap((n) => forms(n))); feet.set(w.name, w.pts) }
    return (this.all = out)
  }
  private blocks = new Map<string, Edge[]>()
  /** Places that `known` speaks for, by id. */
  private mine = new Set<string>()
  /** On a street: the middle of its block nearest to where the player looks. */
  private block(name: string, near: Vec): Vec {
    const [first, ...more] = this.blocks.get(name)!, far = (e: Edge) => e.line.nearest(near).d
    let top = first, d = far(first); for (const e of more) { const f = far(e); if (f < d) { d = f; top = e } }
    return top.line.place(top.line.length / 2).p
  }
  private waysOf(p: Place): Said[] { let w = this.said.get(p); if (!w) this.said.set(p, (w = forms(p.name, ...(p.alt?.split(/[,;]/) ?? [])))); return w }
  /** All names of a street: the map's, the English one, old ones. */
  private called(street: string): string[] { const more = this.city.streets.names?.[street]; return [...new Set([street, more?.en ?? '', ...(more?.alt ?? '').split(';')].map((n) => n.trim()).filter(Boolean))] }
  private get crossed() {
    if (this.met) return this.met
    const { graph: g } = this.city, entries: Entry[] = [], crossings: { p: Vec; streets: string[] }[] = []
    const seen = new Map<string, Vec[]>()
    for (const j of g.junctions) {
      const at = snap(this.city, j.p)
      if (!at) continue
      // At the map's edge the nearest place one can ride may be a block away, on another street: leave those out.
      const here = new Set([...g.around(at.p, 30)].filter((e) => e.line.nearest(at.p).d < 30).map((e) => e.src.name))
      const streets = [...new Set(j.approaches.map((a) => g.edges[a.edge].src).filter((e) => e.bikeOk && here.has(e.name) && e.name).map((e) => e.name))].sort()
      if (streets.length > 1) crossings.push({ p: at.p, streets })
      for (const a of streets) for (const b of streets) if (a < b) {
        // A divided street crosses twice, a few steps apart: that is one crossing to a person.
        const key = `${a}|${b}`, was = seen.get(key) ?? []
        if (was.some((q) => dist(q, at.p) < 80)) continue
        seen.set(key, [...was, at.p]); entries.push({ name: `${a} and ${b}`, detail: was.length ? 'Crossing, another one' : 'Crossing', p: at.p, ways: this.called(a).flatMap((x) => this.called(b).map((y) => way(`${x} ${y}`))) })
      }
    }
    return (this.met = { entries, crossings })
  }
  /** Best first, by Rank and by how much of the name was typed; equal ones by distance. With nothing typed, the places worth finding, nearest first, so there is something to pick without a keyboard. */
  find(text: string, near: Vec = [0, 0], most = 40): Named[] {
    const found = this.named(text, near, most), kind = words(text)
    // Nothing is called "train station" here: then any station will do, those one can ride to first.
    if (found.length || !kind.some((w) => TRAINS.has(w)) || !kind.every((w) => TRAINS.has(w) || SMALL.has(w) || /^stations?$/.test(w))) return found
    // Who asks for a train wants the stop by the railway station, which may have no street of its own to ride to.
    const rail = kind.some((w) => /^(train|rail)/.test(w)) ? findPlaces(this.places, 'railway station', near, 1)[0] : undefined; if (rail) near = rail.p
    const stops = this.places.filter((p) => p.kind === 'stop' && /station/.test(p.what)).sort((a, b) => Number(!a.door) - Number(!b.door) || dist(a.p, near) - dist(b.p, near) || a.name.localeCompare(b.name))
    return stops.slice(0, 12).map(asNamed)
  }
  private named(text: string, near: Vec, most: number): Named[] {
    const all = words(text), want = all.filter((w) => !SMALL.has(w)), heard = want.map(sound)
    const byNear = (a: Known, b: Known) => dist(a.at, near) - dist(b.at, near) || (a.name < b.name ? -1 : 1)
    const reached = (l: Known[], most = Infinity) => { const out: Named[] = []; for (const { name, detail, place, rank, to } of l) { if (out.length >= most) break; const at = rank === Rank.Street ? { p: this.block(name, near) } : to(); if (at) out.push({ name, detail, ...(place ? { place } : {}), ...at }) } return out }
    if (!want.length) return all.length ? [] : reached(this.known.filter((k) => (k.place ? k.place.find && k.place.door : k.rank === Rank.Spot || k.rank === Rank.Green)).sort(byNear))
    // Someone who writes "and" means a crossing.
    const two = /\S\s+(and|at)\s+\S|\S\s*[&/]\s*\S/i.test(text), hits: { n: Known; fit: Fit; rank: number }[] = []
    for (const n of this.known) { const fit = best(n.ways, want, heard, n.rank <= Rank.Green); if (fit) hits.push({ n, fit, rank: n.rank }) }
    for (const p of findPlaces(this.places, text, near, 24)) if (!this.mine.has(p.id)) {
      const ways = this.waysOf(p), fit = best(ways, want, heard), rest = fit ?? best([way(`${p.name} ${p.alt ?? ''} ${p.what} ${p.street} ${p.address ?? ''}`)], want, heard) ?? { whole: false, exact: false, first: false }
      hits.push({ n: { ...asNamed(p), ways, at: p.p, rank: Rank.Place, to: () => ({ p: p.door ?? p.p }) }, fit: fit ?? { ...rest, exact: false, first: false }, rank: fit?.first && p.kind !== 'stop' && p.kind !== 'water' ? Rank.Place : Rank.Rest })
    }
    for (const e of this.crossing(want).slice(0, 24)) hits.push({ n: { ...e, at: near, rank: Rank.Crossing, to: () => ({ p: e.p }) }, fit: best(e.ways, want, heard) ?? { whole: false, exact: false, first: false }, rank: Rank.Crossing })
    const kind = plain(text), order = ({ n, fit, rank }: (typeof hits)[number]) => [two && rank === Rank.Crossing && fit.whole, fit.exact && rank < Rank.Place, /* "cafe": a cafe, not art with the word in its name */ !!n.place && plain(n.place.what) === kind, fit.whole].reduce((t, yes) => t * 2 + (yes ? 0 : 1), 0) * 100 + rank * 10 + (fit.first ? 0 : 2) + (fit.exact ? 0 : 1)
    return reached(hits.map((h) => ({ h, o: order(h) })).sort((a, b) => a.o - b.o || (a.h.rank === Rank.Crossing ? 0 : byNear(a.h.n, b.h.n))).map(({ h }) => h.n), most)
  }
  private crossing(want: string[]): Entry[] {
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
    for (const e of this.crossed.entries) {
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
    const e = snap(this.city, p)?.edge.src, own = e ? e.name || (e.kind === 'path' ? 'Bike path' : 'Unnamed street') : 'A point on the map'
    let near: string | null = null, best = 160
    for (const c of this.crossed.crossings) { const d = dist(c.p, p); if (d < best && (!e?.name || c.streets.includes(own))) { best = d; near = e?.name ? c.streets.find((s) => s !== own)! : c.streets[0] } }
    return near ? `${own} ${best < 15 ? 'and' : 'near'} ${near}` : own
  }
}
/** "Scott Street and Haight Street" for someone who typed Scott first. */
const turned = (e: Entry): Entry => { const [a, b] = e.name.split(' and '); return { ...e, name: `${b} and ${a}` } }
const asNamed = (p: Place): Named => ({ name: p.name, detail: `${p.what[0].toUpperCase()}${p.what.slice(1)}${p.address ? `, ${p.address}` : p.street ? `, ${p.street}` : ''}`, p: p.door ?? p.p, place: p })
