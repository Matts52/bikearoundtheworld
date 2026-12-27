// Level of Traffic Stress, 1 (suits children) to 4 (strong and fearless). Furth's published criteria, version 1.0 (2012):
// https://peterfurth.sites.northeastern.edu/files/2014/05/LTS-Tables1.pdf  The worst value in any row governs.
// Not included, and shown beside the score instead: hills, streetcar tracks, and how each junction is built.
import { posted } from '../world/cities.ts'
import type { Dir, Edge, LaneGraph } from '../world/graph.ts'

export type Level = 1 | 2 | 3 | 4
export interface Stress { level: Level; atLeast: boolean; reason: string; unknown: string[] }
export const LEVELS: Record<Level, { name: string; who: string }> = {
  1: { name: 'Calm', who: 'suits most children' }, 2: { name: 'Easy', who: 'suits most adults' },
  3: { name: 'Busy', who: 'for confident riders' }, 4: { name: 'Hard', who: 'for the strong and fearless' },
}
const worst = (...l: Level[]) => Math.max(...l) as Level

/** Lanes your way at least: a main road whose lanes nobody counted is not taken for a small one. */
const fewest = (e: Edge) => (!e.src.lanesKnown && /^(trunk|primary|secondary)/.test(e.src.cls) ? 2 : 1)
export function streetStress(g: LaneGraph, e: Edge, dir: Dir): Stress {
  const bike = g.bike(e, dir), unknown: string[] = [], mph = g.speedOf(e)
  if (e.src.kind === 'path') return { level: 1, atLeast: false, reason: e.src.shared ? 'Path away from traffic, shared with people on foot' : 'Path away from traffic', unknown }
  const disputed = bike?.disputed ?? false
  if (disputed) unknown.push('bikeway type')
  if ((bike?.type === 'separated' || bike?.type === 'path') && (dir === 1 ? e.src.crossF : e.src.crossB)) return { level: 1, atLeast: true, reason: 'Separated bikeway, but a turn lane runs beside it: turning cars cross or share it before the junction', unknown: [...unknown, 'how the bikeway meets turning cars'] }
  if (bike?.type === 'separated' || bike?.type === 'path') return { level: 1, atLeast: disputed, reason: disputed ? 'Separated bikeway in the newest record, but the records disagree' : 'Separated bikeway. Junctions and driveways still need care', unknown }
  if (!e.speed) unknown.push('speed limit')
  if (!e.src.lanesKnown) unknown.push('number of lanes')
  const speed = `${posted(mph, g.rules.units)}${e.speed ? '' : ' (assumed)'}`
  if (bike?.type === 'lane' || bike?.type === 'buffered') {
    const lanes = Math.max(fewest(e), dir === 1 ? e.src.fwd + e.src.busF : e.src.back + e.src.busB || e.src.fwd), parking = parkingBeside(e, dir), parked = parking !== false
    if (parking === null) unknown.push('parking')
    unknown.push('bike lane width')
    const kind = bike.type === 'buffered' ? 'Buffered bike lane' : 'Painted bike lane'
    if (parked) {
      const level = worst(lanes >= 2 ? 3 : 2, mph >= 40 ? 4 : mph >= 35 ? 3 : 2)
      return { level, atLeast: true, unknown, reason: `${kind}${parking === null && e.src.noCars ? ', parking not known' : ` beside parked cars${parking === null ? ' (assumed)' : ''}`}, ${lanes} lane${lanes > 1 ? 's' : ''} your way, ${speed}` }
    }
    const level = worst(lanes > 1 ? 3 : 1, mph >= 40 ? 4 : mph >= 35 ? 3 : 1)
    return { level, atLeast: true, unknown, reason: `${kind}, no parking beside it, ${lanes} lane${lanes > 1 ? 's' : ''} your way, ${speed}` }
  }
  // Mixed traffic. The lower value needs a count of at most 3,000 vehicles a day, and there are no counts here, so it is never given.
  unknown.push('traffic volume')
  const untold = !bike && g.bikeUntold(e)
  if (untold) unknown.push('bikeway')
  // "Number of lanes should be doubled, and the street treated as though it has a median" for a one-way street: https://peterfurth.sites.northeastern.edu/level-of-traffic-stress/ (docs/bugs/bug-12-one-way-lanes.md)
  const alone = e.src.oneway && !e.divided, count = Math.max(e.whole, (alone ? 1 : 2) * fewest(e)), lanes = alone ? Math.max(e.whole, 2 * Math.max(fewest(e), e.src.fwd + e.src.busF)) : count
  const wide = `${count} lane${count > 1 ? 's' : ''}${e.divided ? ' in all, divided' : alone && count > 1 ? ', all one way' : ''}, ${speed}`
  const level: Level = mph >= 35 ? 4 : mph >= 30 ? (lanes <= 3 ? 3 : 4) : lanes <= 3 ? 2 : lanes <= 5 ? 3 : 4
  if (e.src.noCars) {
    const who = `losed to private cars: you share with buses${e.src.hail ? ', taxis and some ride-hail cars' : ' and taxis'}. `
    return { level, atLeast: disputed || !e.speed || !e.src.lanesKnown, unknown, reason: untold ? `C${who}Whether there is a bike lane is not known. ${wide}` : `${bike?.type === 'shared' ? 'Marked bike route' : 'No bike lane'}, c${who}${wide}` }
  }
  const shared = bike?.type === 'shared' ? 'Marked bike route, but no lane of your own' : untold ? 'Whether there is a bike lane here is not known: expect to share with cars' : !bike && g.beside.has(e.id) ? 'No bike lane on the road, but the city lists a path beside it. Here you share with cars' : g.rules.bikeways === 'map' ? 'No bike lane on the map: you share with cars' : 'No bike lane: you share with cars'
  return { level, atLeast: disputed || !e.speed || !e.src.lanesKnown, unknown, reason: `${shared}. ${wide}` }
}
/** Parking on the bikeway's side, as the map has it: null where nobody mapped it. Never read from the drawn section, which drops parking to fit. */
function parkingBeside(e: Edge, dir: Dir): boolean | null {
  if (e.src.cls === 'service') return false
  const right = e.src.bikeBoth && e.bikeF && e.bikeB ? e.src.bikeBoth === 'right' : e.src.oneway && e.src.bikeLeft ? dir === -1 : dir === 1, said = right ? e.src.parkR : e.src.parkL
  return said
}

/** Crossing a street that does not have to stop for you, where there is no signal. Null when there is nothing to cross. */
export function crossingStress(g: LaneGraph, e: Edge, dir: Dir): (Stress & { street: string }) | null {
  const own = g.approachOf(e.id, dir)
  if (!own || own.control === 'signal') return null
  const RANK: Record<string, number> = { trunk: 5, primary: 5, secondary: 4, tertiary: 3 }, rank = (x: Edge) => RANK[x.src.cls] ?? 1
  const j = g.junctions[own.junction]
  let hit: (Stress & { street: string }) | null = null
  for (const a of j.approaches) {
    const o = g.edges[a.edge]
    if (o === e || o.src.kind !== 'street' || !(g.carMay(o, a.dir) || (a.dir === 1 ? o.src.busF : o.src.busB)) || a.control !== 'none' || o.src.name === e.src.name || o.src.cls === 'service' || Math.abs(Math.sin(a.heading - own.heading)) < 0.4) continue
    // No sign on record for either street: at a bigger street, say so rather than nothing.
    const open = own.control === 'none' && e.src.kind === 'street'
    const told = g.complete && !own.unsure && !a.unsure
    if (open && (own.unsure ? rank(o) < rank(e) : rank(o) <= rank(e))) continue
    const lanes = o.whole, mph = g.speedOf(o), row = lanes <= 3 ? 0 : lanes <= 5 ? 1 : 2
    const level = (mph >= 40 ? [3, 4, 4] : mph >= 35 ? [2, 3, 4] : mph >= 30 ? [1, 2, 4] : [1, 2, 4])[row] as Level
    if (!hit || level > hit.level) {
      const unknown = [...(o.speed ? [] : ['speed limit']), ...(o.src.lanesKnown ? [] : ['number of lanes']), ...(open && !told ? ['who must stop'] : [])]
      hit = { level, atLeast: unknown.length > 0, unknown, street: o.src.name, reason: `Crossing ${o.src.name || 'a street'}, ${lanes} lanes${o.src.lanesKnown ? '' : ' (assumed)'} at ${posted(mph, g.rules.units)}${o.speed ? '' : ' (assumed)'}, ${a.button ? 'where a signal works by button. The game does not run it' : 'with no signal'}. ${open && told ? 'Neither street has a sign: expect its traffic to keep going' : open ? own.unsure || a.unsure ? 'The records do not settle who must stop: expect its traffic to keep going' : 'The records do not say who must stop: expect its traffic to keep going' : 'Its traffic does not stop'}` }
    }
  }
  return hit
}
