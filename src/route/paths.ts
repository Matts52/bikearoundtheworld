// What to say on a route about the paths it takes, in a city read from a map: a road crossed at lights, the sea, a street closed to cars, cars beside a bikeway. From what the pack holds, never from a street's name.
import type { Vec } from '../geo/coords.ts'
import { angleDiff, Line } from '../geo/polyline.ts'
import type { City } from '../world/city.ts'
import type { Dir, Edge, LaneGraph } from '../world/graph.ts'
import type { Mouth } from '../world/mouths.ts'
import { farSide, TURN } from './law.ts'
import { gaps } from './stress.ts'

/** `s0`: metres along the edge at which it is entered. `walked`: the junction before it is gone round on foot. */
export interface Ridden { edge: Edge; dir: Dir; from: number; to: number; s0: number; walked?: true }
/** `open`: about a bikeway the map leaves open, which a note on its score can be told with. */
export interface Said { at: number; kind: 'crossing' | 'bikeway'; text: string; open?: true; /** Fewer words for the same, of a crossing where one goes while the cars are held. */ short?: string }
const COUNT = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'], word = (n: number) => COUNT[n] ?? `${n}`, big = (s: string) => s[0].toUpperCase() + s.slice(1), lanes = (n: number) => `${word(n)} lane${n === 1 ? '' : 's'}`
// Metres, all choices, not measured: two halves of one road; the sea from a path, and water one can see beside it; how much of a stretch is worth a word, and what still joins two pieces of it. And the climb worth a word, rise over run.
const ROAD = 40, SEA = 200, WATER = 40, LONG = 100, SOME = 30, APART = 50, NEAR = 20, CLIMB = 0.05

/** Lanes of this piece itself: `whole` counts both halves of a divided road. */
const own = (e: Edge) => e.src.fwd + e.src.back + e.src.mid + e.src.busF + e.src.busB
/** Roads crossed on a path at lights, each once however many halves it has. */
function lights(g: LaneGraph, runs: Ridden[], mouths: Mouth[]): Said[] {
  const roads: { name: string; at: number; to: number; lanes: number; bus: number; known: boolean; lit: boolean; by: number }[] = []
  runs.forEach((r, i) => {
    const next = runs[i + 1], node = g.end(r.edge, r.dir)
    if (!next || next.walked || next.edge === r.edge || g.start(next.edge, next.dir) !== node || !(r.edge.src.crosses || next.edge.src.crosses)) return
    // Onto the road from a path, or off it: its own half is crossed too, but only on a left turn, and not with a bikeway on its left.
    if ((r.edge.src.kind !== 'path' || next.edge.src.kind !== 'path') && (farSide(g, r.edge, r.dir) || farSide(g, next.edge, next.dir) || angleDiff(g.leaving(next.edge, node), g.leaving(r.edge, node) + Math.PI) <= TURN)) return
    const arms = g.at[node].map((id) => g.edges[id]).filter((e) => e.src.kind === 'street')
    if (!arms.length) return
    let j = i; while (j >= 0 && runs[j].edge.src.kind === 'path' && runs[j].edge.src.crosses) j--
    const wide = arms.reduce((a, b) => (own(b) > own(a) ? b : a)), name = wide.src.name, was = roads.findLast((x) => x.name === name && r.to - x.to < ROAD), lit = g.junctions[g.junctionOf[node]]?.signal ?? false, bus = wide.src.busF + wide.src.busB, known = arms.every((e) => e.src.lanesKnown)
    if (was) { was.to = r.to; was.lanes += own(wide); was.bus += bus; was.known &&= known; was.lit ||= lit } else roads.push({ name, at: runs[j + 1].from, to: r.to, lanes: own(wide), bus, known, lit, by: g.junctionOf[node] })
  })
  return roads.filter((x) => x.lit && !mouths.some((m) => m.junction.id === x.by && m.from < x.to + 30 && m.to > x.at - 30)).map((x) => ({ at: x.at, kind: 'crossing', text: `Cross ${x.name || 'the street'} at the lights. ${x.known ? `${big(lanes(x.lanes))}${x.bus ? `, ${word(x.bus)} for buses` : ''}` : 'The map does not say how many lanes'}. Wait until its cars are held and have stopped, and watch for turning cars` }))
}

/** Metres of room between two crossings that make them one place with two waits. A choice. */
const ISLAND = 12
/** Streets crossed from a bikeway that has no light of its own: one goes while the cars one crosses are held. By the safety critic's ruling, docs/critiques/baku-round-1.md. */
function held(g: LaneGraph, runs: Ridden[], mouths: Mouth[]): Said[] {
  const out: Said[] = [], what = (m: Mouth) => { const bus = m.arms.reduce((n, a) => { const { src } = g.edges[a.edge]; return n + (a.dir === 1 ? src.busF : src.busB) }, 0); return `${m.street || 'the street'}, ${m.arms.every((a) => g.edges[a.edge].src.lanesKnown) ? `${lanes(m.lanes)}${bus ? `, ${word(bus)} for buses` : ''}` : 'the map does not say how many lanes'}` }
  mouths.forEach((m, i) => {
    const was = mouths[i - 1], room = was?.junction === m.junction ? m.from - was.to : Infinity, told = out.at(-1)
    // One thing to read: a few metres on, there is no time for another.
    if (told && room < ISLAND) { told.text += `. Then ${what(m)}: wait again, with about ${Math.round(room)} m of room`; told.short += `. Then ${what(m)}: wait again`; return }
    const from = runs.findLast((r) => r.from <= m.from && r.edge.src.kind === 'path' && g.approachOf(r.edge.id, r.dir)?.junction === m.junction.id), arm = from && g.approachOf(from.edge.id, from.dir), same = arm && m.groups.includes(arm.group)
    out.push({ at: m.from, kind: 'crossing', text: `Cross ${what(m)}. ${same ? 'The green beside you is also for the cars you cross. Wait until they are held and have stopped' : 'Wait until the cars you cross are held and have stopped'}`, short: `Cross ${what(m)}. Wait until its cars are held and have stopped` })
  })
  return out
}

const shores = new WeakMap<City, Line[]>(), shore = new WeakMap<Edge, boolean>()
const shoreOf = (city: City) => { let sea = shores.get(city); if (!sea) shores.set(city, (sea = (city.streets.sea ?? []).map((r) => new Line([...r, r[0]])))); return sea }
/** Metres from the start of a stretch on which the water is near. */
function atWater(city: City, runs: Ridden[], from: number, to: number): number {
  for (const r of runs) for (let at = Math.max(from, r.from); at < Math.min(to, r.to); at += 5) {
    const { p } = r.edge.line.place(r.s0 + r.dir * (at - r.from))
    if (!shoreOf(city).some((l) => l.nearest(p).d < WATER)) return at - from
  }
  return to - from
}
/** Does this path run beside the sea, with no street between? */
function bySea(city: City, e: Edge): boolean {
  let is = shore.get(e)
  if (is === undefined) {
    const lines = shoreOf(city), open = (p: Vec) => {
      const h = lines.map((l) => l.nearest(p)).reduce((a, b) => (b.d < a.d ? b : a))
      if (h.d > SEA) return false
      const over = new Line([p, h.p]), [x0, x1] = [Math.min(p[0], h.p[0]), Math.max(p[0], h.p[0])], [y0, y1] = [Math.min(p[1], h.p[1]), Math.max(p[1], h.p[1])]
      for (const o of city.graph.near(x0, y0, x1, y1)) if (o.src.kind === 'street') for (let s = 5; s < over.length; s += 5) if (o.line.nearest(over.place(s).p).d < 4) return false
      return true
    }
    shore.set(e, (is = lines.length > 0 && [0.1, 0.5, 0.9].every((f) => open(e.line.place(f * e.line.length).p))))
  }
  return is
}
/** The cars beside a path: how many lanes, and on which side of them the path lies, seen as they drive. */
function cars(g: LaneGraph, e: Edge): string {
  const q = e.line.place(e.line.length / 2)
  let best: Edge | null = null, near = NEAR, left: boolean | null = null
  for (const o of g.around(q.p, NEAR)) {
    if (o.src.kind !== 'street') continue
    const h = o.line.nearest(q.p)
    if (h.d < near && Math.abs(Math.cos(angleDiff(h.heading, q.heading))) >= 0.9) { best = o; near = h.d; left = o.src.oneway ? h.side > 0 : null }
  }
  if (!best) return 'beside the cars'
  return `${left === null ? 'beside' : `on the ${left ? 'left' : 'right'} of`} ${best.src.lanesKnown ? `${lanes(best.src.fwd + best.src.back + best.src.mid)} of` : 'the'} cars`
}
/** Stretches of pieces that fit, with little between them, and at least `least` metres long in all. */
function stretches(runs: Ridden[], fits: (r: Ridden) => boolean, least: number): { from: number; to: number }[] {
  const out: { from: number; to: number; metres: number }[] = []
  for (const r of runs) if (fits(r)) { const s = out.at(-1); if (s && r.from - s.to < APART) { s.to = r.to; s.metres += r.to - r.from } else out.push({ from: r.from, to: r.to, metres: r.to - r.from }) }
  return out.filter((s) => s.metres >= least)
}
/** A cycleway by the sea in a city read from a map: `pathWords` has words of its own for it, about people walking there too. */
export const byWater = (city: City, e: Edge) => gaps(city.graph) && e.src.cls === 'cycleway' && bySea(city, e)
/** `climb`: the steepest climb known between two distances along the route, rise over run. */
export function pathWords(city: City, runs: Ridden[], mouths: Mouth[], climb: (from: number, to: number) => number): Said[] {
  const g = city.graph
  if (!gaps(g)) return [] // cities with records of their own keep their words
  const bike = (r: Ridden) => (r.edge.src.kind === 'path' ? g.bike(r.edge, r.dir) : null), out = [...lights(g, runs, mouths), ...held(g, runs, mouths)], heard = new Set<string>()
  for (const s of stretches(runs, (r) => !bike(r) && byWater(city, r.edge), LONG)) { const wet = atWater(city, runs, s.from, s.to); out.push({ at: s.from, kind: 'bikeway', text: `Bike path through the seafront park${wet > (s.to - s.from) * 0.8 ? ', by the water' : wet >= SOME ? `, by the water for the first ${Math.round(wet / 10) * 10} m` : ''}. People may be walking on it: give them room` }) }
  for (const s of stretches(runs, (r) => !!bike(r)?.carfree, SOME)) { const steep = climb(s.from, s.to); out.push({ at: s.from, kind: 'bikeway', text: `A painted bikeway on a street closed to cars, says the map. People may be walking in it${steep >= CLIMB ? `. It climbs, about ${2 * Math.round(steep * 50)}% at the steepest` : ''}` }) }
  for (const r of runs) {
    if (!bike(r)?.disputed || r.edge.src.crosses || r.to - r.from <= SOME) continue
    const beside = bike(r)!.beside, text = beside?.length && beside.every((b) => b.cls === 'service') ? `Bikeway beside a lane where cars turn and may stop${beside.some((b) => b.along === -r.dir) ? '. Going this way, they come towards you' : beside.some((b) => !b.along) ? '. They may come towards you' : ''}` : `Bikeway ${cars(g, r.edge)}. The map does not settle whether paint or more parts you from them${g.bikeMay(r.edge, 1) && g.bikeMay(r.edge, -1) ? '. Bikes come both ways: drivers turning may not look your way' : ''}`
    if (!heard.has(text)) { heard.add(text); out.push({ at: r.from, kind: 'bikeway', text, open: true }) }
  }
  return out
}
