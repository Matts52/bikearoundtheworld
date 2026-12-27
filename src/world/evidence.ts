// Answers, for any street: what is this, how do we know, how old is it?
import { type FactKind, type FactSource, posted } from './cities.ts'
import type { City } from './city.ts'
import type { Dir, Edge } from './graph.ts'

export interface Fact { what: string; value: string; how: 'recorded' | 'mapped' | 'assumed' | 'unknown'; source: string; date: string }

/** Who says this here, and how old it is: the date in the settings, else the one the pack gives its records, else the day they were fetched. */
export function sourceOf({ settings, info, data }: City, kind: FactKind): FactSource & { date: string } {
  const s = settings.facts[kind], own = { ground: '', bikeways: data.dates.bikeways, speeds: data.dates.speeds, usual: data.dates.speeds, signals: data.dates.signals, signs: data.dates.stops, buildings: data.dates.buildings, trees: '' }[kind]
  return { ...s, date: s.date ?? (own || (kind === 'ground' ? info.sources.ground : s.kind === 'map' ? info.sources.streets : info.sources.city)?.taken || '') }
}
/** How far the grade of a street piece can be trusted. The number itself is always the ground's; an estimate is right to within `band`, rise over run, and one that is not known must not be shown as a number. */
export type GradeKnown = { how: 'measured' } | { how: 'estimate'; band: number } | { how: 'unknown' }
/** Off the streets, leave the piece out. */
export function gradeKnown({ settings, data }: City, edge?: number): GradeKnown {
  if (!data.grades) return { how: settings.facts.ground.kind === 'survey' ? 'measured' : 'unknown' }
  const band = edge === undefined ? undefined : data.grades[edge]
  return band === undefined ? { how: 'unknown' } : { how: 'estimate', band }
}
/** A map says what someone drew, a city what it recorded. */
const by = (s: FactSource, date: string): Pick<Fact, 'how' | 'source' | 'date'> => (s.kind === 'map' ? { how: 'mapped', source: s.name, date } : { how: 'recorded', source: s.name, date })

const BIKEWAY = { path: 'Path away from traffic', separated: 'Separated bikeway', buffered: 'Buffered bike lane', lane: 'Painted bike lane', shared: 'Marked route, shared with cars', none: 'None' }

export function evidence(city: City, e: Edge, dir: Dir): Fact[] {
  const { sources } = city.info, { facts } = city.settings, { units } = city.graph.rules, d = city.data.dates, osm = 'OpenStreetMap', bike = city.graph.bike(e, dir), out: Fact[] = []
  const mapped = { source: osm, date: sources.streets.taken }
  if (e.src.kind === 'path') { out.push({ what: 'Bikeway', value: 'Path or cycle track', how: 'mapped', ...mapped }); return out }
  const onMap = facts.bikeways.kind === 'map'
  const n = e.src.busF + e.src.busB, bus = n ? `, ${n} for buses (taxis may use some)` : ''
  const against = e.src.oneway && dir === -1
  out.push(bike ? { what: 'Bikeway, your way', value: BIKEWAY[bike.type] + (bike.barrier ? ` (${bike.barrier.replaceAll(';', ',')})` : '') + (bike.disputed ? '. Records disagree; the newest is shown' : ''), ...(onMap ? { how: 'mapped' as const, ...mapped } : { how: 'recorded' as const, source: facts.bikeways.name, date: bike.year ? `${bike.year}, record of ${bike.date}` : `record of ${bike.date}` }) }
    : onMap ? { what: 'Bikeway, your way', value: 'None on the map', how: 'mapped', ...mapped }
    : !e.src.name || e.src.cls === 'service' ? { what: 'Bikeway, your way', value: 'Not looked up: this street has no name to match', how: 'unknown', source: '', date: '' }
    : city.data.bikeUnsure?.includes(e.id) ? { what: 'Bikeway, your way', value: 'Not known: a city record runs along here, but its street name does not match', how: 'unknown', source: '', date: '' }
    : { what: 'Bikeway, your way', value: city.data.beside?.includes(e.id) ? 'None on the road. The city lists a path beside it' : 'None in the city\'s records', how: 'recorded', source: facts.bikeways.name, date: `most records of ${d.bikeways}` })
  const across = !against && (dir === 1 ? e.src.crossF : e.src.crossB)
  if (across) out.push({ what: 'Turn lane', value: 'Cars turning at the next junction cross or share your side', how: 'mapped', ...mapped })
  if (e.src.cls !== 'service') out.push({ what: across ? 'Double parking' : 'Turn lanes, double parking', value: 'Not known here; they make a street harder to ride', how: 'unknown', source: '', date: '' })
  if (bike && bike.type !== 'shared' && bike.type !== 'none') out.push({ what: 'Bikeway at junctions', value: 'The records do not say how it ends or meets turning cars', how: 'unknown', source: '', date: '' })
  out.push(!e.speed ? { what: 'Speed limit', value: `Unknown; ${posted(city.graph.speedOf(e), units)} is assumed`, how: 'unknown', source: '', date: '' }
    : { what: 'Speed limit', value: `${posted(e.speed.mph, units)}${e.speed.assumedDefault ? ', the city default' : ''}`, ...by(facts.speeds, `record of ${e.speed.date}`), ...(e.speed.assumedDefault ? { how: 'assumed' as const } : {}) })
  const end = city.graph.approachOf(e.id, dir), junction = end && city.graph.junctions[end.junction]
  if (end && junction && junction.approaches.length > 2) out.push(end.unsure ? { what: 'Next junction', value: 'Not known who must stop: be ready to', how: 'unknown', source: '', date: '' }
    : { what: 'Next junction', value: { signal: 'Traffic light', stop: 'You have a stop sign', yield: 'You have a yield sign', none: 'No sign or light for you in the records' }[end.control], ...by(end.control === 'signal' ? facts.signals : facts.signs, `records of ${end.control === 'signal' ? d.signals : d.stops}`) })
  out.push({ what: 'Lanes', value: e.src.oneway ? `${e.src.fwd + e.src.busF}, one-way${against ? ' against you' : ''}${e.divided ? `; ${e.whole} with the other side` : ''}${bus}` : `${e.whole}, two-way${bus}`, how: e.src.lanesKnown ? 'mapped' : 'assumed', ...(e.src.lanesKnown ? mapped : { source: '', date: '' }) })
  const known = e.src.parkL !== null && e.src.parkR !== null, some = e.src.parkL !== false || e.src.parkR !== false, drawn = e.section.strips.some((s) => s.kind === 'park')
  out.push({ what: 'Parked cars', value: !some ? 'No' : drawn ? 'Yes' : 'Yes, though our width estimate leaves no room to show them', how: known ? 'mapped' : 'assumed', ...(known ? mapped : { source: '', date: '' }) })
  out.push({ what: 'Lane widths', value: 'Estimated', how: 'assumed', source: '', date: '' })
  out.push({ what: 'Sidewalks', value: 'Widths, paving, ramps and tree wells are drawn by rule, not surveyed', how: 'assumed', source: '', date: '' })
  out.push({ what: 'Traffic volume', value: 'Unknown; the cars you see are invented', how: 'unknown', source: '', date: '' })
  return out
}
