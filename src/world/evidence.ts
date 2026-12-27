// Answers, for any street: what is this, how do we know, how old is it?
import type { City } from './city.ts'
import type { Dir, Edge } from './graph.ts'

export interface Fact { what: string; value: string; how: 'recorded' | 'mapped' | 'assumed' | 'unknown'; source: string; date: string }
const BIKEWAY = { path: 'Path away from traffic', separated: 'Separated bikeway', buffered: 'Buffered bike lane', lane: 'Painted bike lane', shared: 'Marked route, shared with cars', none: 'None' }

export function evidence(city: City, e: Edge, dir: Dir): Fact[] {
  const { sources } = city.info, d = city.data.dates, osm = 'OpenStreetMap', sf = 'DataSF', bike = city.graph.bike(e, dir), out: Fact[] = []
  const mapped = { source: osm, date: sources.streets.taken }
  if (e.src.kind === 'path') { out.push({ what: 'Bikeway', value: 'Path or cycle track', how: 'mapped', ...mapped }); return out }
  const n = e.src.busF + e.src.busB, bus = n ? `, ${n} for buses (taxis may use some)` : ''
  const against = e.src.oneway && dir === -1
  out.push(bike ? { what: 'Bikeway, your way', value: BIKEWAY[bike.type] + (bike.barrier ? ` (${bike.barrier.replaceAll(';', ',')})` : '') + (bike.disputed ? '. Records disagree; the newest is shown' : ''), how: 'recorded', source: sf, date: bike.year ? `${bike.year}, record of ${bike.date}` : `record of ${bike.date}` }
    : !e.src.name || e.src.cls === 'service' ? { what: 'Bikeway, your way', value: 'Not looked up: this street has no name to match', how: 'unknown', source: '', date: '' }
    : city.data.unsure?.includes(e.id) ? { what: 'Bikeway, your way', value: 'Not known: a city record runs along here, but its street name does not match', how: 'unknown', source: '', date: '' }
    : { what: 'Bikeway, your way', value: city.data.beside?.includes(e.id) ? 'None on the road. The city lists a path beside it' : 'None in the city\'s records', how: 'recorded', source: sf, date: `most records of ${d.bikeways}` })
  const across = !against && (dir === 1 ? e.src.crossF : e.src.crossB)
  if (across) out.push({ what: 'Turn lane', value: 'Cars turning at the next junction cross or share your side', how: 'mapped', ...mapped })
  if (e.src.cls !== 'service') out.push({ what: across ? 'Double parking' : 'Turn lanes, double parking', value: 'Not known here; they make a street harder to ride', how: 'unknown', source: '', date: '' })
  if (bike && bike.type !== 'shared' && bike.type !== 'none') out.push({ what: 'Bikeway at junctions', value: 'The records do not say how it ends or meets turning cars', how: 'unknown', source: '', date: '' })
  out.push(!e.speed ? { what: 'Speed limit', value: 'Unknown', how: 'unknown', source: '', date: '' }
    : { what: 'Speed limit', value: `${e.speed.mph} mph${e.speed.assumedDefault ? ', the city default' : ''}`, how: e.speed.assumedDefault ? 'assumed' : 'recorded', source: sf, date: `record of ${e.speed.date}` })
  out.push({ what: 'Lanes', value: e.src.oneway ? `${e.src.fwd + e.src.busF}, one-way${against ? ' against you' : ''}${e.divided ? `; ${e.whole} with the other side` : ''}${bus}` : `${e.whole}, two-way${bus}`, how: e.src.lanesKnown ? 'mapped' : 'assumed', ...(e.src.lanesKnown ? mapped : { source: '', date: '' }) })
  const known = e.src.parkL !== null && e.src.parkR !== null, some = e.src.parkL !== false || e.src.parkR !== false, drawn = e.section.strips.some((s) => s.kind === 'park')
  out.push({ what: 'Parked cars', value: !some ? 'No' : drawn ? 'Yes' : 'Yes, though our width estimate leaves no room to show them', how: known ? 'mapped' : 'assumed', ...(known ? mapped : { source: '', date: '' }) })
  out.push({ what: 'Lane widths', value: 'Estimated', how: 'assumed', source: '', date: '' })
  out.push({ what: 'Traffic volume', value: 'Unknown; the cars you see are invented', how: 'unknown', source: '', date: '' })
  return out
}
