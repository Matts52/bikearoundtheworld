// Answers, for any street: what is this, how do we know, how old is it?
import { posted } from './cities.ts'
import type { City } from './city.ts'
import type { Dir, Edge } from './graph.ts'

export interface Fact { what: string; value: string; how: 'recorded' | 'mapped' | 'assumed' | 'unknown'; source: string; date: string }
const BIKEWAY = { path: 'Path away from traffic', separated: 'Separated bikeway', buffered: 'Buffered bike lane', lane: 'Painted bike lane', shared: 'Marked route, shared with cars', none: 'None' }

export function evidence(city: City, e: Edge, dir: Dir): Fact[] {
  const { sources } = city.info, { records, bikeways } = city.settings, { units } = city.graph.rules, d = city.data.dates, osm = 'OpenStreetMap', bike = city.graph.bike(e, dir), out: Fact[] = []
  const mapped = { source: osm, date: sources.streets.taken }
  if (e.src.kind === 'path') { out.push({ what: 'Bikeway', value: 'Path or cycle track', how: 'mapped', ...mapped }); if (e.src.shared) out.push({ what: 'People on foot', value: 'Share this path. Ride slowly and pass wide', how: 'mapped', ...mapped }); return out }
  const onMap = bikeways === 'map', litByMap = city.settings.signals === 'map'
  const n = e.src.busF + e.src.busB, bus = n ? `, ${n} for buses (taxis may use some)` : ''
  const against = e.src.oneway && dir === -1
  out.push(bike ? { what: 'Bikeway, your way', value: BIKEWAY[bike.type] + (bike.barrier ? ` (${bike.barrier.replaceAll(';', ',')})` : '') + (bike.disputed ? '. Records disagree; the newest is shown' : '') + (city.data.sideUnsure?.includes(e.id) ? '. The map does not say which side of the street it is on: assumed' : ''), ...(onMap ? { how: 'mapped' as const, ...mapped } : { how: 'recorded' as const, source: records, date: bike.year ? `${bike.year}, record of ${bike.date}` : `record of ${bike.date}` }) }
    : onMap ? { what: 'Bikeway, your way', value: 'None on the map', how: 'mapped', ...mapped }
    : !e.src.name || e.src.cls === 'service' ? { what: 'Bikeway, your way', value: 'Not looked up: this street has no name to match', how: 'unknown', source: '', date: '' }
    : city.data.bikeUnsure?.includes(e.id) ? { what: 'Bikeway, your way', value: 'Not known: a city record runs along here, but its name or its direction does not fit', how: 'unknown', source: '', date: '' }
    : { what: 'Bikeway, your way', value: city.data.beside?.includes(e.id) ? 'None on the road. The city lists a path beside it' : 'None in the city\'s records', how: 'recorded', source: records, date: `most records of ${d.bikeways}` })
  if (e.src.noCars) out.push({ what: 'Private cars', value: `Not allowed. Buses${e.src.hail ? ', taxis and some ride-hail cars' : ' and taxis'} still drive here`, how: 'mapped', ...mapped })
  const across = !against && (dir === 1 ? e.src.crossF : e.src.crossB)
  if (across) out.push({ what: 'Turn lane', value: 'Cars turning at the next junction cross or share your side', how: 'mapped', ...mapped })
  if (e.src.cls !== 'service') out.push({ what: across ? 'Double parking' : 'Turn lanes, double parking', value: 'Not known here; they make a street harder to ride', how: 'unknown', source: '', date: '' })
  if (bike && bike.type !== 'shared' && bike.type !== 'none') out.push({ what: 'Bikeway at junctions', value: 'The records do not say how it ends or meets turning cars', how: 'unknown', source: '', date: '' })
  out.push(!e.speed ? { what: 'Speed limit', value: `Unknown; ${posted(city.graph.speedOf(e), units)} is assumed`, how: 'unknown', source: '', date: '' }
    : { what: 'Speed limit', value: `${posted(e.speed.mph, units)}${e.speed.assumedDefault ? ', the city default' : ''}`, how: e.speed.assumedDefault ? 'assumed' : 'recorded', source: records, date: `record of ${e.speed.date}` })
  const end = city.graph.approachOf(e.id, dir), junction = end && city.graph.junctions[end.junction]
  if (end && junction && junction.approaches.length > 2) out.push(end.unsure ? { what: 'Next junction', value: 'Not known who must stop: be ready to', how: 'unknown', source: '', date: '' }
    : { what: 'Next junction', value: { signal: 'Traffic light', stop: 'You have a stop sign', yield: 'You have a yield sign', none: litByMap ? 'No sign for you in the records, and no light on the map' : 'No sign or light for you in the records' }[end.control], ...(end.control === 'signal' && litByMap ? { how: 'mapped' as const, ...mapped } : { how: 'recorded' as const, source: end.control === 'none' && litByMap ? `${records}, ${osm}` : records, date: `records of ${end.control === 'signal' ? d.signals : d.stops}` }) })
  out.push({ what: 'Lanes', value: e.src.oneway ? `${e.src.fwd + e.src.busF}, one-way${against ? ' against you' : ''}${e.divided ? `; ${e.whole} with the other side` : ''}${bus}` : `${e.whole}, two-way${bus}`, how: e.src.lanesKnown ? 'mapped' : 'assumed', ...(e.src.lanesKnown ? mapped : { source: '', date: '' }) })
  const known = e.src.parkL !== null && e.src.parkR !== null, some = e.src.parkL !== false || e.src.parkR !== false, drawn = e.section.strips.some((s) => s.kind === 'park')
  out.push({ what: 'Parked cars', value: !some ? 'No' : drawn ? 'Yes' : e.src.noCars && !known ? 'Not known. None drawn, because private cars may not drive here' : (e.src.tightL || e.src.tightR) && !known ? 'Not known. None drawn, because a bike path runs there' : 'Yes, though our width estimate leaves no room to show them', how: known ? 'mapped' : !drawn && some && (e.src.noCars || e.src.tightL || e.src.tightR) ? 'unknown' : 'assumed', ...(known ? mapped : { source: '', date: '' }) })
  out.push({ what: 'Lane widths', value: 'Estimated', how: 'assumed', source: '', date: '' })
  out.push({ what: 'Sidewalks', value: 'Widths, paving, ramps and tree wells are drawn by rule, not surveyed', how: 'assumed', source: '', date: '' })
  out.push({ what: 'Traffic volume', value: 'Unknown; the cars you see are invented', how: 'unknown', source: '', date: '' })
  return out
}
