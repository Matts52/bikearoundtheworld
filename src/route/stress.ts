// Level of Traffic Stress, 1 (suits children) to 4 (strong and fearless). Furth's published criteria, version 1.0 (2012):
// https://peterfurth.sites.northeastern.edu/files/2014/05/LTS-Tables1.pdf  The worst value in any row governs.
// Not included, and shown beside the score instead: hills, streetcar tracks, and how each junction is built.
import { posted } from '../world/cities.ts'
import { bikewayOn, lanesOf } from '../world/evidence.ts'
import { dist } from '../geo/polyline.ts'
import type { PackBike } from '../world/pack.ts'
import { type Dir, type Edge, type LaneGraph, ownBikeway } from '../world/graph.ts'

export type Level = 1 | 2 | 3 | 4
export interface Stress {
  /** Where the limit is not on the map: the high end, at the highest limit usual for such a street. */
  level: Level; atLeast: boolean; reason: string; unknown: string[]
  /** The low end, at the lowest usual limit. Only where the limits come from a map and this one is missing. */
  low?: Level
}
export const LEVELS: Record<Level, { name: string; who: string }> = {
  1: { name: 'Calm', who: 'suits most children' }, 2: { name: 'Easy', who: 'suits most adults' },
  3: { name: 'Busy', who: 'for confident riders' }, 4: { name: 'Hard', who: 'for the strong and fearless' },
}
const worst = (...l: Level[]) => Math.max(...l) as Level
/** Not known which level: the usual limits give more than one. Never to be counted, drawn or called as one of the four. */
export const isOpen = (s: Stress) => s.low !== undefined && s.low < s.level
/** "Easy or Busy", "Easy to Hard", or the one level. */
const span = (s: Stress) => (isOpen(s) ? `${LEVELS[s.low!].name} ${s.level - s.low! === 1 ? 'or' : 'to'} ${LEVELS[s.level].name}` : LEVELS[s.level].name)
/** The level in words: "Not known: Easy to Hard", "Hard+" (at least), "Hard". What `reason` says goes after it. */
export const stressName = (s: Stress) => (isOpen(s) ? `Not known: ${span(s)}` : `${span(s)}${s.atLeast ? '+' : ''}`)

// A city whose limits, lanes and signs come from a map with gaps, not from the city's records.
export const gaps = (g: LaneGraph) => g.rules.facts?.speeds.kind === 'map'
/** Has this street a limit on record? In a city read from a map, one filled in from the law does not count. */
export const hasLimit = (g: LaneGraph, e: Edge) => e.speed !== null && !(gaps(g) && e.speed.assumedDefault)
/** The limits a class of street has on the map, mph. `mix`: each with its share of the length, together 1. */
export interface Usual { low: number; high: number; mix: [mph: number, share: number][]; enough: boolean }
const TENTH = 0.1, ENOUGH = 500 // metres of street with a limit, below which a class says nothing
const classOf = (cls: string) => cls.replace('_link', '')
const tables = new WeakMap<LaneGraph, Map<string, Usual>>()
/** What limit a street without one may have: read once for each class from the limits that are on the map. The law's default can raise the top, and nothing else. */
export const usualLimits = (g: LaneGraph, e: Edge): Usual => limitsOf(g, classOf(e.src.cls))
function limitsOf(g: LaneGraph, cls: string): Usual {
  let table = tables.get(g)
  if (!table) {
    const metres = new Map<string, Map<number, number>>()
    for (const o of g.edges) if (o.src.kind === 'street' && hasLimit(g, o)) { const k = classOf(o.src.cls), m = metres.get(k) ?? new Map<number, number>(); m.set(o.speed!.mph, (m.get(o.speed!.mph) ?? 0) + o.line.length); metres.set(k, m) }
    table = new Map()
    for (const [k, m] of metres) {
      const known = [...m].sort((a, b) => a[0] - b[0]), all = known.reduce((sum, [, l]) => sum + l, 0), high = Math.max(g.rules.speed, known[known.length - 1][0])
      let sum = 0
      const low = known.find(([, l]) => (sum += l) >= all * TENTH)![0]
      // Too few to go by: the law's default. The highest one seen still sets the top, so that no street scores lower for losing its limit.
      table.set(k, all < ENOUGH ? { low: g.rules.speed, high, mix: [[g.rules.speed, 1]], enough: false } : { low, high, mix: known.map(([v, l]) => [v, l / all]), enough: true })
    }
    tables.set(g, table)
  }
  return table.get(cls) ?? { low: g.rules.speed, high: g.rules.speed, mix: [[g.rules.speed, 1]], enough: false }
}

const mainClass = (cls: string) => /^(trunk|primary|secondary)/.test(cls)
export const isMain = (e: Edge) => mainClass(e.src.cls)
/** Lanes your way at least: a main road whose lanes nobody counted is not taken for a small one. */
const fewest = (e: Edge) => (!e.src.lanesKnown && isMain(e) ? 2 : 1)
const FOLLOW = 150 // metres along the same street: a choice, not measured
/** The pieces of this one-way street that carry the same lane on the left: touching, and with its direction left out too. One lane does not turn round in mid-block. */
function sameLane(g: LaneGraph, e: Edge): Edge[] {
  const run = [e], left = (o: Edge) => o.src.oneway && o.src.bikeLeft && !o.src.bikeBoth && g.unstated.has(o.id) && ownBikeway(o.bikeF)
  for (const x of run) for (const n of [x.a, x.b]) for (const id of g.at[n]) { const o = g.edges[id]; if (!run.includes(o) && e.src.name && o.src.name === e.src.name && left(o)) run.push(o) }
  return run
}
/** Does the same street, a little before or after this lane, mark its left side as running against the cars? */
function turned(g: LaneGraph, run: Edge[]): boolean {
  const { name } = run[0].src, seen = new Set(run.map((e) => e.id)), queue: [node: number, metres: number][] = run.flatMap((e): [number, number][] => [[e.a, 0], [e.b, 0]])
  for (const [n, metres] of queue) for (const id of g.at[n]) {
    const o = g.edges[id]
    if (seen.has(id) || !o.src.oneway || !name || o.src.name !== name) continue
    seen.add(id)
    if (ownBikeway(o.bikeB) && !o.src.bikeBoth && !o.src.bikeLeft) return true
    if (metres + o.line.length < FOLLOW) queue.push([o.a === n ? o.b : o.a, metres + o.line.length])
  }
  return false
}
const directions = new WeakMap<Edge, Unstated | null>()
export type Unstated = 'left' | 'against' | 'open'
/** Where the map leaves out which way your bikeway runs, and it matters. `left`: on the left of a one-way street, read as going with the cars. `against`: ridden against the cars. `open`: like `left`, but near by the same street marks that side as running the other way, so nobody can say. */
export function unstated(g: LaneGraph, e: Edge, dir: Dir): Unstated | null {
  if (!e.src.oneway || !g.unstated.has(e.id) || !ownBikeway(g.bike(e, dir))) return null
  if (dir === -1) return e.src.bikeBoth ? 'against' : null
  if (!e.src.bikeLeft || e.src.bikeBoth) return null
  if (!directions.has(e)) { const run = sameLane(g, e), how = turned(g, run) ? 'open' : 'left'; for (const o of run) directions.set(o, how) }
  return directions.get(e)!
}
const WAY = 'which way the bikeway runs'
export function streetStress(g: LaneGraph, e: Edge, dir: Dir): Stress {
  const how = unstated(g, e, dir), as = scored(g, e, dir)
  if (!how) return as
  const unknown = [...as.unknown, WAY]
  if (how !== 'open') return { ...as, atLeast: true, unknown }
  const without = scored(g, e, dir, null), least = Math.min(as.low ?? as.level, without.low ?? without.level) as Level, level = worst(as.level, without.level)
  // A painted lane can score worse than none, where there are more lanes than one and the cars are slow: so either may be the low end.
  return { level, low: least, atLeast: true, unknown: [...new Set([...unknown, ...without.unknown])], reason: `The map does not say ${WAY}: ${span(as)} if it runs your way, ${span(without)} if not. ${without.reason}` }
}
/** The levels a street with a range may have, each with its share, together 1: by the usual limits where its own is missing, and half with and half without a bikeway that may run the other way. */
export function chances(g: LaneGraph, e: Edge, dir: Dir): [Level, number][] {
  if (e.src.kind === 'path') return [[scored(g, e, dir).level, 1]] // at its worst, so that no route seeks it on a guess
  const mix: [number, number][] = hasLimit(g, e) ? [[g.speedOf(e), 1]] : usualLimits(g, e).mix, bikes = unstated(g, e, dir) === 'open' ? [g.bike(e, dir), null] : [g.bike(e, dir)]
  return mix.flatMap(([mph, share]) => bikes.map((b): [Level, number] => [stressAt(g, e, dir, mph, '', b).level, share / bikes.length]))
}
/** By the table for a painted lane beside parked cars. */
const besideParked = (lanes: number, mph: number) => worst(lanes >= 2 ? 3 : 2, mph >= 40 ? 4 : mph >= 35 ? 3 : 2)
/** What the map leaves open about a bikeway drawn apart. */
export const notSettled = (bike: PackBike) => (bike.unsaid ? 'The map draws this bikeway beside the cars and does not say what parts the two' : 'The map calls this both a painted lane and a cycleway of its own')
/** A bikeway drawn apart, and either tagged as a painted lane too or beside the cars with nothing said of what parts them: a painted lane on the street beside it, until someone looks. The hardest of several streets governs. */
function doubtful(g: LaneGraph, bike: PackBike): Stress {
  const said = notSettled(bike)
  const streets = (bike.beside ?? []).map((b) => {
    const usual = b.mph === null ? limitsOf(g, classOf(b.cls)) : { low: b.mph, high: b.mph }, lanes = b.lanes ?? (mainClass(b.cls) ? 2 : 1)
    return { ...b, usual, n: lanes, low: besideParked(lanes, usual.low), high: besideParked(lanes, usual.high) }
  }).sort((a, b) => b.high - a.high || b.low - a.low || b.usual.high - a.usual.high || b.n - a.n), top = streets[0]
  // Nothing known of the cars: as the harder of the two.
  if (!top) return { level: 3, ...(bike.unsaid ? { low: 1 as const } : {}), atLeast: false, reason: bike.unsaid ? said : `${said}. Scored as paint, the harder of the two`, unknown: ['bikeway type'] }
  const level = top.high, least = worst(...streets.map((s) => s.low)), low = bike.unsaid ? 1 : least, at = (mph: number) => posted(mph, g.rules.units), name = (l: Level) => LEVELS[l].name
  const limit = top.mph !== null ? `${at(top.mph)} at most` : least < level ? `no speed limit on the map: ${name(least)} at ${at(top.usual.low)}, ${name(level)} at ${parseInt(at(top.usual.high))}` : `no speed limit on the map, ${name(level)} at every usual one`
  return { level, ...(low < level ? { low } : {}), atLeast: level < 3, reason: `${said}. ${bike.unsaid ? 'If it is paint' : 'Scored as paint'}: ${top.n === 1 ? 'one lane' : `${top.n} lanes`} of cars${top.lanes === null ? ' (assumed)' : ''}, ${limit}`, unknown: ['bikeway type', ...(streets.some((s) => s.mph === null) ? ['speed limit'] : []), ...(streets.some((s) => s.lanes === null) ? ['number of lanes'] : []), ...(level < 3 ? ['parking', 'bike lane width'] : [])] }
}
function scored(g: LaneGraph, e: Edge, dir: Dir, bike = g.bike(e, dir)): Stress {
  if (e.src.kind === 'path' && bike?.disputed) return doubtful(g, bike)
  if (!gaps(g) || hasLimit(g, e)) return stressAt(g, e, dir, g.speedOf(e), `, ${posted(g.speedOf(e), g.rules.units)}${e.speed ? '' : ' (assumed)'}`, bike)
  const usual = usualLimits(g, e), top = stressAt(g, e, dir, usual.high, '', bike)
  if (!top.unknown.includes('speed limit')) return top // a path or a separated bikeway: the limit plays no part
  const low = stressAt(g, e, dir, usual.low, '', bike).level, name = (l: Level) => LEVELS[l].name, at = (mph: number) => posted(mph, g.rules.units)
  const zone = e.src.cls === 'living_street' ? g.rules.law?.zone : undefined
  const why = zone && low < top.level ? `The map calls this a living street: ${at(zone.speed)} by law where the zone's sign stands, ${parseInt(at(g.rules.speed))} where it does not` : low < top.level ? `No speed limit on the map. ${name(low)} at ${at(usual.low)}, ${name(top.level)} at ${parseInt(at(usual.high))}` : usual.enough ? `No limit on the map; ${name(low)} at every usual limit here` : `No limit on the map; ${name(low)} at ${at(usual.high)}, which is assumed`
  return { ...top, low, reason: `${why}. ${top.reason}` }
}
function stressAt(g: LaneGraph, e: Edge, dir: Dir, mph: number, speed: string, bike: PackBike | null): Stress {
  const unknown: string[] = []
  if (e.src.kind === 'path' && bike?.carfree) return { level: 1, atLeast: false, reason: 'Painted bikeway on a street closed to cars, says the map', unknown }
  // The road itself is judged where the path meets it. Here only: this is not away from traffic.
  if (e.src.kind === 'path' && e.src.crosses) return { level: 1, atLeast: true, reason: 'The bikeway crosses a road here. Look for cars coming through and cars turning', unknown: ['how cars meet the bikeway'] }
  if (e.src.kind === 'path' && bike?.type === 'separated') return { level: 1, atLeast: false, reason: 'Separated bikeway. Junctions and driveways still need care', unknown }
  if (e.src.kind === 'path') return { level: 1, atLeast: false, reason: e.src.shared ? 'Path away from traffic, shared with people on foot' : 'Path away from traffic', unknown }
  const disputed = bike?.disputed ?? false
  if (disputed) unknown.push('bikeway type')
  if ((bike?.type === 'separated' || bike?.type === 'path') && (dir === 1 ? e.src.crossF : e.src.crossB)) return { level: 1, atLeast: true, reason: 'Separated bikeway, but a turn lane runs beside it: turning cars cross or share it before the junction', unknown: [...unknown, 'how the bikeway meets turning cars'] }
  if (bike?.type === 'separated' || bike?.type === 'path') return { level: 1, atLeast: disputed, reason: disputed ? 'Separated bikeway in the newest record, but the records disagree' : 'Separated bikeway. Junctions and driveways still need care', unknown }
  const limit = hasLimit(g, e)
  if (!limit) unknown.push('speed limit')
  if (!e.src.lanesKnown) unknown.push('number of lanes')
  // Where nobody counted the lanes of a main road, the score takes it for a wide one. The words name what is drawn, and say what was scored where that decides.
  const drawn = lanesOf(e, dir), low = !limit && gaps(g) ? usualLimits(g, e).low : mph /* the slower the cars, the more their lanes count */, inWords = (n: number, scored: number, by: (n: number, mph: number) => Level, more: string) => { const matters = by(n, low) !== by(scored, low); return gaps(g) ? `${n} lane${n > 1 ? 's' : ''}${more}${drawn.counted ? '' : matters ? ` (assumed, and scored as ${scored}: a main road may have more)` : ' (assumed)'}` : `${scored} lane${scored > 1 ? 's' : ''}${more}` }
  if (bike?.type === 'lane' || bike?.type === 'buffered') {
    const lanes = Math.max(fewest(e), drawn.yours), parking = parkingBeside(e, dir), parked = parking !== false
    if (parking === null) unknown.push('parking')
    unknown.push('bike lane width')
    const kind = bike.type === 'buffered' ? 'Buffered bike lane' : 'Painted bike lane'
    if (parked) {
      const level = besideParked(lanes, mph)
      return { level, atLeast: true, unknown, reason: `${kind}${parking === null && e.src.noCars ? ', parking not known' : ` beside parked cars${parking === null ? ' (assumed)' : ''}`}, ${inWords(drawn.yours, lanes, besideParked, ' your way')}${speed}` }
    }
    const by = (n: number, mph: number) => worst(n > 1 ? 3 : 1, mph >= 40 ? 4 : mph >= 35 ? 3 : 1), level = by(lanes, mph)
    return { level, atLeast: true, unknown, reason: `${kind}, no parking beside it, ${inWords(drawn.yours, lanes, by, ' your way')}${speed}` }
  }
  // Mixed traffic. The lower value needs a count of at most 3,000 vehicles a day, and there are no counts here, so it is never given.
  unknown.push('traffic volume')
  const untold = !bike && g.bikeUntold(e)
  if (untold) unknown.push('bikeway')
  // "Number of lanes should be doubled, and the street treated as though it has a median" for a one-way street: https://peterfurth.sites.northeastern.edu/level-of-traffic-stress/ (docs/bugs/bug-12-one-way-lanes.md)
  const alone = e.src.oneway && !e.divided, count = Math.max(drawn.whole, (alone ? 1 : 2) * fewest(e)), lanes = alone ? Math.max(drawn.whole, 2 * Math.max(fewest(e), e.src.fwd + e.src.busF)) : count
  const by = (n: number, mph: number): Level => (mph >= 35 ? 4 : mph >= 30 ? (n <= 3 ? 3 : 4) : n <= 3 ? 2 : n <= 5 ? 3 : 4), level = by(lanes, mph), beside = bikewayOn(e, dir)
  // The words count the lanes there are, not the doubled ones.
  const wide = `${inWords(drawn.whole, count, (n, mph) => by(alone ? 2 * n : n, mph), e.divided ? ' in all, divided' : alone && (gaps(g) ? drawn.whole : count) > 1 ? ', all one way' : '')}${speed}`, atLeast = disputed || !limit || !e.src.lanesKnown
  if (e.src.noCars) {
    const who = `losed to private cars: you share with buses${e.src.hail ? ', taxis and some ride-hail cars' : ' and taxis'}. `
    return { level, atLeast, unknown, reason: untold ? `C${who}Whether there is a bike lane is not known. ${wide}` : `${bike?.type === 'shared' ? 'Marked bike route' : 'No bike lane'}, c${who}${wide}` }
  }
  const shared = bike?.type === 'shared' ? 'Marked bike route, but no lane of your own' : beside ? `Bikeway beside the street, ${beside}. On the street you share with cars` : untold ? 'Whether there is a bike lane here is not known: expect to share with cars' : !bike && g.beside.has(e.id) ? 'No bike lane on the road, but the city lists a path beside it. Here you share with cars' : g.rules.facts?.bikeways.kind === 'map' ? 'No bike lane on the map: you share with cars' : 'No bike lane: you share with cars'
  return { level, atLeast, unknown, reason: `${shared}. ${wide}` }
}
/** Parking on the bikeway's side, as the map has it: null where nobody mapped it. Never read from the drawn section, which drops parking to fit. */
export function parkingBeside(e: Edge, dir: Dir): boolean | null {
  if (e.src.cls === 'service') return false
  // Side by side, both bikeways have the same kerb.
  const right = e.src.bikeBoth && e.bikeF && e.bikeB ? e.src.bikeBoth === 'right' : e.src.oneway && e.src.bikeLeft ? dir === -1 : dir === 1
  return right ? e.src.parkR : e.src.parkL
}

/** Stone blocks: sett or cobbles, not paving stones. Rough, and slippery when wet. */
export const isStone = (e: Edge) => !!e.src.stone
/** Said where the map shows no sign: the map is what does not say, someone who lives there may know. With what the law asks where there is none, in a city that has the rule. Cars from the left are never said to wait. */
export const unsaid = (g: LaneGraph) => `The map does not say who must stop here. ${g.rules.law?.rules.rightFirst ? 'If there is no sign, traffic from the right goes first. ' : ''}Slow down, look both ways, be ready to stop.`
/** The short way to say it, once a rider has read the long one. */
export const NOT_KNOWN = 'Not known who must stop'
/** Where a path meets one road alone, away from a junction, and the city's law makes a rider give way there. No rule about the right helps: nobody comes from a side street. */
function oneRoad(g: LaneGraph, e: Edge, dir: Dir): Edge | null {
  const own = g.approachOf(e.id, dir)
  if (!g.rules.law?.rules.bikewayYields || !own || e.src.kind !== 'path') return null
  const arms = g.junctions[own.junction].approaches.map((a) => g.edges[a.edge]).filter((o) => o.src.kind === 'street')
  return arms.length && (arms.length === 2 || arms[0].src.name) && arms.every((o) => o.src.name === arms[0].src.name) ? arms[0] : null
}
/** Metres within which a rider sees the next junction as this one. ASSUMED. */
const NEAR_JUNCTION = 30
/** Who goes first at the end of this street or path, where the map does not say: a whole sentence or more. */
export function whoFirst(g: LaneGraph, e: Edge, dir: Dir): string {
  const road = oneRoad(g, e, dir), on = road?.src.name || 'the road'
  if (!road) return unsaid(g)
  const over = e.src.cls === 'cycleway' && g.junctions[g.approachOf(e.id, dir)!.junction].approaches.some((a) => a.edge !== e.id && g.edges[a.edge].src.cls === 'cycleway')
  // A few metres from a real junction the rule is the same, but "away from a junction" would not be true to the eye.
  const own = g.junctions[g.approachOf(e.id, dir)!.junction], alone = !g.junctions.some((j) => j !== own && dist(j.p, own.p) < NEAR_JUNCTION && new Set(j.approaches.map((a) => g.edges[a.edge]).filter((o) => o.src.kind === 'street').map((o) => o.src.name || o.id)).size > 1), where = alone ? ', away from a junction' : ''
  return over ? `The bikeway crosses ${on} here${where}. Without lights, the law says that you give way to everyone on the road. Stop, look both ways, go when it is clear.` : `The path ends at ${on} here${where}. Give way to everyone on the road. Stop, look both ways, go when it is clear.`
}
/** May cars or buses arrive this way? */
const comes = (g: LaneGraph, o: Edge, dir: Dir) => g.carMay(o, dir) || (dir === 1 ? o.src.busF : o.src.busB) > 0
/** The map does not say who must stop at the end of this street: not you, and not all of the cars that come from the side. A junction of paths alone is none of these, nor one where every car from the side has a sign on the map, nor one no car comes to from the side. Only in a city whose signs come from a map; where a city keeps records, `unsure` says what they leave open. */
export function nobodyKnows(g: LaneGraph, e: Edge, dir: Dir): boolean {
  const own = g.approachOf(e.id, dir)
  if (!own || g.rules.facts?.signs.silence !== 'unknown' || own.control !== 'none' || g.junctions[own.junction].approaches.length < 3) return false
  return g.junctions[own.junction].approaches.some((a) => a.edge !== e.id && a.unsure && comes(g, g.edges[a.edge], a.dir) && Math.abs(Math.sin(a.heading - own.heading)) >= 0.4)
}
/** Lanes to get across. Where nobody counted them: the most on the next pieces of the same street, else the fewest such a street has, bus lanes on top. */
export function lanesAcross(g: LaneGraph, o: Edge): { lanes: number; from: 'map' | 'next piece' | 'class' } {
  if (o.src.lanesKnown) return { lanes: o.whole, from: 'map' }
  const next = o.src.name ? [o.a, o.b].flatMap((n) => g.at[n]).map((id) => g.edges[id]).filter((x) => x !== o && x.src.kind === 'street' && x.src.lanesKnown && x.src.name === o.src.name).map((x) => x.whole) : []
  return next.length ? { lanes: Math.max(o.whole, ...next), from: 'next piece' } : { lanes: Math.max(o.whole, fewest(o) * (o.src.oneway && !o.divided ? 1 : 2) + o.src.busF + o.src.busB), from: 'class' }
}

const crossingAt = (lanes: number, mph: number) => (mph >= 40 ? [3, 4, 4] : mph >= 35 ? [2, 3, 4] : [1, 2, 4])[lanes <= 3 ? 0 : lanes <= 5 ? 1 : 2] as Level
/** Crossing a street that does not have to stop for you, where there is no signal. Null when there is nothing to cross. */
export function crossingStress(g: LaneGraph, e: Edge, dir: Dir): (Stress & { street: string; /** `reason` for those who have read who must stop before. */ short?: string; /** A small road like most: once `reason` has been read, nothing more need be said. */ once?: true }) | null {
  const own = g.approachOf(e.id, dir)
  if (!own || own.control === 'signal') return null
  const RANK: Record<string, number> = { trunk: 5, primary: 5, secondary: 4, tertiary: 3 }, rank = (x: Edge) => RANK[x.src.cls] ?? 1
  const j = g.junctions[own.junction], map = gaps(g), silent = g.rules.facts?.signs.silence === 'unknown', same = (o: Edge) => o.src.name === e.src.name && !(map && !o.src.name) // two streets without a name are not one street
  let hit: ReturnType<typeof crossingStress> = null
  for (const a of j.approaches) {
    const o = g.edges[a.edge]
    if (o === e || o.src.kind !== 'street' || !comes(g, o, a.dir) || a.control !== 'none' || same(o) || o.src.cls === 'service' || Math.abs(Math.sin(a.heading - own.heading)) < 0.4) continue
    // No sign on record for either street: at a bigger street, say so rather than nothing.
    const open = own.control === 'none' && e.src.kind === 'street'
    const told = g.complete && !own.unsure && !a.unsure, nobody = silent && own.control === 'none' && (own.unsure || a.unsure)
    const lesser = open && (own.unsure ? rank(o) < rank(e) : rank(o) <= rank(e))
    // Where the law gives the right to whoever comes from the right, a smaller street does not wait by itself.
    if (lesser && !g.rules.law?.rules.rightFirst) continue
    // Cities with records keep the plain count, which can be too low for a street nobody counted.
    const limit = hasLimit(g, o), usual = map && !limit ? usualLimits(g, o) : null, over = map ? lanesAcross(g, o) : { lanes: o.whole, from: 'class' }, { lanes } = over, mph = usual ? usual.high : g.speedOf(o)
    const level = crossingAt(lanes, mph)
    if (lesser && level <= streetStress(g, e, dir).level) continue // nothing the street's own score does not say
    if (!hit || level > hit.level) {
      const unknown = [...(limit ? [] : ['speed limit']), ...(o.src.lanesKnown ? [] : ['number of lanes']), ...((open && !told) || nobody ? ['who must stop'] : [])]
      const counted = o.src.lanesKnown ? '' : over.from === 'next piece' ? ' (as on its next piece)' : ' (assumed)', signal = a.button ? 'where a signal works by button. The game does not run it' : silent ? 'with no signal on the map' : 'with no signal'
      const who = silent ? (nobody ? whoFirst(g, e, dir).slice(0, -1) : 'The map does not say that its traffic must stop: expect it to keep going') : open && told ? 'Neither street has a sign: expect its traffic to keep going' : open ? own.unsure || a.unsure ? 'The records do not settle who must stop: expect its traffic to keep going' : 'The records do not say who must stop: expect its traffic to keep going' : 'Its traffic does not stop'
      const what = `Crossing ${o.src.name || 'a street'}, ${lanes} lane${lanes === 1 ? '' : 's'}`
      hit = { level, atLeast: unknown.length > 0, unknown, street: o.src.name, reason: `${what}${counted} at ${posted(mph, g.rules.units)}${limit ? '' : ' (assumed)'}, ${signal}. ${who}`, ...(nobody ? { short: `${what}${counted}. ${oneRoad(g, e, dir) ? 'You give way' : NOT_KNOWN}`, ...(lanes <= 2 && !a.button && !oneRoad(g, e, dir) ? { once: true as const } : {}) } : {}), ...(usual ? { low: crossingAt(lanes, usual.low) } : {}) }
    }
  }
  return hit
}
