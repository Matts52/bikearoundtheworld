// Answers, for any street: what is this, how do we know, how old is it?
import { type FactKind, type FactSource, posted } from './cities.ts'
import type { City } from './city.ts'
import type { Dir, Edge } from './graph.ts'
import { isLink } from './section.ts'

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
/** A map says what someone drew, a city what it recorded. `date` is how old this one record is; a map is as old as the day it was fetched. */
const by = (s: ReturnType<typeof sourceOf>, date: string): Pick<Fact, 'how' | 'source' | 'date'> => (s.kind === 'map' ? { how: 'mapped', source: s.name, date: s.date } : { how: 'recorded', source: s.name, date })
/** What holds where no limit is posted, when that is the law: which law, of when, which number. Null where the default is the city's own. */
export function lawful(city: City): string | null {
  const s = sourceOf(city, 'usual')
  return s.kind === 'law' ? `${posted(city.settings.speed, city.graph.rules.units)} by law where none is posted (${s.name}, ${s.date})` : null
}

const BIKEWAY = { path: 'Path away from traffic', separated: 'Separated bikeway', buffered: 'Buffered bike lane', lane: 'Painted bike lane', shared: 'Marked route, shared with cars', none: 'None' }

/** Lanes to name and to draw: of this piece going `dir`, bus lanes with them, and of the whole road with its other half. The one place words and tables take them from. */
export const lanesOf = ({ src, whole }: Edge, dir: Dir) => ({ yours: dir === 1 ? src.fwd + src.busF : src.back + src.busB || src.fwd + src.busF, whole, counted: src.lanesKnown })
/** On which hand a bikeway of its own runs beside this street, as one rides it. */
export const bikewayOn = ({ src }: Edge, dir: Dir) => (!src.bikewayOn ? null : src.bikewayOn === 'both' ? 'on both sides' : (src.bikewayOn === 'right') === (dir === 1) ? 'on the right' : 'on the left')

export function evidence(city: City, e: Edge, dir: Dir): Fact[] {
  const { units } = city.graph.rules, d = city.data.dates, bike = city.graph.bike(e, dir), out: Fact[] = [], bikeways = sourceOf(city, 'bikeways'), speeds = sourceOf(city, 'speeds'), signals = sourceOf(city, 'signals'), signs = sourceOf(city, 'signs')
  // Streets are the map's in every city. What we assume, we assume from it, by our own rule.
  const mapped = { source: 'OpenStreetMap', date: city.info.sources.streets.taken }, inferred = { how: 'assumed' as const, source: 'our own rule, from OpenStreetMap', date: mapped.date }
  /** Nobody knows, with who was asked. */
  const silent = (s: typeof speeds) => ({ how: 'unknown' as const, source: s.name, date: s.date })
  if (e.src.kind === 'path') {
    out.push(bike?.disputed ? { what: 'Bikeway', value: `Not known which kind: the map ${bike.unsaid ? 'draws it beside the cars and does not say what parts the two' : 'calls it both a painted lane and a cycleway of its own'}`, ...silent(bikeways) } : { what: 'Bikeway', value: e.src.crosses ? 'Cycle track, crossing a road' : bike?.carfree ? 'Painted, on a street closed to cars' : 'Path or cycle track', how: 'mapped', ...mapped })
    if (e.src.shared) out.push({ what: 'People on foot', value: 'Share this path. Ride slowly and pass wide', how: 'mapped', ...mapped })
    return out
  }
  if (e.src.turned) out.push({ what: 'One-way', value: `Not certain: the map says one-way, and a drive of ${e.src.turned} seems to have gone the other way. The signs decide`, ...silent({ ...bikeways, name: 'OpenStreetMap', date: mapped.date }) })
  const onMap = bikeways.kind === 'map'
  const n = e.src.busF + e.src.busB, rules = city.settings.law?.rules, bus = n ? `, ${n} for buses${rules?.busLanesClosed ? ', closed to bikes by law' : ' (taxis may use some)'}` : ''
  const against = e.src.oneway && dir === -1
  // The map shows a bikeway and not which way it runs: whom it serves is our reading, and the other way is not "none".
  const unsaid = city.data.bikeInferred?.includes(e.id) ?? false, taken = `which way it runs: we take it as ${e.src.oneway && (dir === 1) === !!bike ? 'going with the cars' : bike ? 'running your way' : 'running the other way'}`
  out.push(unsaid && bike ? { what: 'Bikeway, your way', value: `${BIKEWAY[bike.type]}. The map does not say ${taken}`, ...inferred }
    : unsaid ? { what: 'Bikeway, your way', value: `Not known: the map shows a bikeway and does not say ${taken}`, ...silent(bikeways) }
    : bike ? { what: 'Bikeway, your way', value: BIKEWAY[bike.type] + (bike.barrier ? ` (${bike.barrier.replaceAll(';', ',')})` : '') + (bike.disputed ? '. Records disagree; the newest is shown' : '') + (city.data.sideUnsure?.includes(e.id) ? '. The map does not say which side of the street it is on: assumed' : ''), ...by(bikeways, bike.year ? `${bike.year}, record of ${bike.date}` : `record of ${bike.date}`) }
    : onMap && e.src.bikewayOn ? { what: 'Bikeway, your way', value: `None on the street itself. One runs beside it, ${bikewayOn(e, dir)}`, ...by(bikeways, '') }
    : onMap && bikeways.silence === 'unknown' ? { what: 'Bikeway, your way', value: 'Not known: the map shows none', ...silent(bikeways) }
    : onMap ? { what: 'Bikeway, your way', value: 'None on the map', ...by(bikeways, '') }
    : !e.src.name || e.src.cls === 'service' ? { what: 'Bikeway, your way', value: 'Not looked up: this street has no name to match', how: 'unknown', source: '', date: '' }
    : city.data.bikeUnsure?.includes(e.id) ? { what: 'Bikeway, your way', value: 'Not known: a city record runs along here, but its name or its direction does not fit', how: 'unknown', source: '', date: '' }
    : { what: 'Bikeway, your way', value: city.data.beside?.includes(e.id) ? 'None on the road. The city lists a path beside it' : 'None in the city\'s records', ...by(bikeways, `most records of ${d.bikeways}`) })
  if (e.src.noCars) out.push({ what: 'Private cars', value: `Not allowed. Buses${e.src.hail ? ', taxis and some ride-hail cars' : ' and taxis'} still drive here`, how: 'mapped', ...mapped })
  const across = !against && (dir === 1 ? e.src.crossF : e.src.crossB)
  if (across) out.push({ what: 'Turn lane', value: 'Cars turning at the next junction cross or share your side', how: 'mapped', ...mapped })
  if (e.src.cls !== 'service') out.push({ what: across ? 'Double parking' : 'Turn lanes, double parking', value: 'Not known here; they make a street harder to ride', how: 'unknown', source: '', date: '' })
  if (bike && bike.type !== 'shared' && bike.type !== 'none') out.push({ what: 'Bikeway at junctions', value: `${onMap && bikeways.silence === 'unknown' ? 'The map does' : 'The records do'} not say how it ends or meets turning cars`, how: 'unknown', source: '', date: '' })
  const law = lawful(city), guess = posted(city.graph.speedOf(e), units), none = speeds.kind === 'map' ? 'none on the map here' : 'none on record here'
  // Where limits come from a map, a missing one is a range of levels in the score, not one number: name none here.
  out.push(speeds.kind === 'map' && (!e.speed || e.speed.assumedDefault) ? { what: 'Speed limit', value: `Not known: ${none}${law ? `. ${law}` : ''}`, ...silent(speeds) }
    : law && (!e.speed || e.speed.assumedDefault) ? { what: 'Speed limit', value: `Not known: ${none}. ${law}${guess === posted(city.settings.speed, units) ? '' : `; ${guess} is assumed`}`, ...silent(speeds) }
    : !e.speed ? { what: 'Speed limit', value: `Unknown; ${guess} is assumed`, how: 'unknown', source: '', date: '' }
    : { what: 'Speed limit', value: `${posted(e.speed.mph, units)}${e.speed.assumedDefault ? ', the city default' : ''}`, ...by(speeds, `record of ${e.speed.date}`), ...(e.speed.assumedDefault ? { how: 'assumed' as const } : {}) })
  const end = city.graph.approachOf(e.id, dir), junction = end && city.graph.junctions[end.junction]
  // The graph marks streets only, and a busway ends here too. One silent source is enough: a light nobody listed is not "no light".
  const unlisted = end?.control === 'none' ? [signs, signals].find((s) => s.silence === 'unknown') : undefined
  // Signs from the city and lights from the map: who has none is said with both names.
  const both = signs.name !== signals.name && signals.kind === 'map' && signs.kind !== 'map'
  if (end && junction && junction.approaches.length > 2) out.push(unlisted ? { what: 'Next junction', value: `Not known who must stop: ${unlisted.kind === 'map' ? 'the map shows' : 'the records list'} no sign or light for you. ${rules?.rightFirst ? 'If there is none, traffic from the right goes first. ' : ''}Be ready to`, ...silent(unlisted) }
    : end.unsure ? { what: 'Next junction', value: 'Not known who must stop: be ready to', how: 'unknown', source: '', date: '' }
    : { what: 'Next junction', value: { signal: 'Traffic light', stop: 'You have a stop sign', yield: 'You have a yield sign', none: both ? 'No sign for you in the records, and no light on the map' : `No sign or light for you ${signs.kind === 'map' ? 'on the map' : 'in the records'}` }[end.control], ...by(end.control === 'signal' ? signals : end.control === 'none' && both ? { ...signs, name: `${signs.name}, ${signals.name}` } : signs, `records of ${end.control === 'signal' ? d.signals : d.stops}`) })
  out.push({ what: 'Lanes', value: e.src.oneway ? `${lanesOf(e, 1).yours}, one-way${against ? ' against you' : ''}${e.divided ? `; ${e.whole} with the other side` : ''}${bus}` : `${e.whole}, two-way${bus}`, ...(lanesOf(e, dir).counted ? { how: 'mapped' as const, ...mapped } : inferred) })
  const known = e.src.parkL !== null && e.src.parkR !== null, some = e.src.parkL !== false || e.src.parkR !== false, drawn = e.section.strips.some((s) => s.kind === 'park')
  // Where none are drawn for want of cars or room beside a bike path, nobody knows whether any stand there.
  const why = drawn || known || !some ? null : e.src.noCars ? 'private cars may not drive here' : isLink(e.src) ? 'it is a turning lane or a ramp' : e.src.tightL || e.src.tightR ? 'a bike path runs there' : e.src.bareL || e.src.bareR ? 'it is a main road, fast or with nothing built near it' : e.median ? 'that side is the middle of a divided street' : null
  out.push({ what: 'Parked cars', value: !some ? 'No' : drawn ? 'Yes' : why ? `Not known. None drawn, because ${why}` : 'Yes, though our width estimate leaves no room to show them', ...(known ? { how: 'mapped' as const, ...mapped } : why ? { how: 'unknown' as const, source: '', date: '' } : inferred) })
  out.push({ what: 'Lane widths', value: 'Estimated', ...inferred })
  out.push({ what: 'Sidewalks', value: 'Widths, paving, ramps and tree wells are drawn by rule, not surveyed', ...inferred })
  out.push({ what: 'Traffic volume', value: 'Unknown; the cars you see are invented', how: 'unknown', source: '', date: '' })
  return out
}
