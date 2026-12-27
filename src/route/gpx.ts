import type { Vec } from '../geo/coords.ts'
import { projection } from '../geo/coords.ts'
import { dist } from '../geo/polyline.ts'
import type { FactKind } from '../world/cities.ts'
import type { City } from '../world/city.ts'
import { lawful, sourceOf } from '../world/evidence.ts'
import type { Route, Router } from './router.ts'

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

const list = (words: string[]) => { const last = words[words.length - 1], rest = words.slice(0, -1); return rest.length ? `${rest.join(', ')}${last.includes(' and ') ? ',' : ' and'} ${last}` : last }
/** Who says what in an exported route, one phrase for each source. The streets are always the map's, and so its bikeways need no word of their own. */
function said(city: City): string {
  const word = { bikeways: 'bikeways', speeds: 'speeds', signals: 'signals', signs: city.data.yields ? 'stop and yield signs' : 'stop signs' }, kinds = Object.keys(word) as (keyof typeof word & FactKind)[], from = new Map<string, typeof kinds>()
  for (const k of kinds) { const { name } = sourceOf(city, k); from.set(name, [...(from.get(name) ?? []), k]) }
  const parts = [...from].map(([name, all]) => {
    const { kind, date } = sourceOf(city, all[0]), words = list(all.map((k) => word[k]))
    if (kind === 'map') return all.every((k) => k === 'bikeways') ? '' : `${words} from ${name} too, which does not show them all`
    return `${words} from ${name}, ${all[0] === 'bikeways' ? `most bikeway records dated ${date}` : `records of ${date}`}`
  }), law = lawful(city), ground = sourceOf(city, 'ground')
  return `${['', ...parts.filter(Boolean)].join('; ')}.${law ? ` Speed limit: ${law}.` : ''}${ground.kind === 'survey' ? '' : ` Heights are estimates from ${ground.name}, ${ground.date}, not measured.`}`
}

/** A GPX track with the things to watch for as waypoints. */
export function toGpx(city: City, route: Route, name: string): string {
  const { toLonLat } = projection(city.info.origin), at = (p: Vec) => { const [lon, lat] = toLonLat(p[0], p[1]); return `lat="${lat.toFixed(6)}" lon="${lon.toFixed(6)}"` }
  const s = city.info.sources, z = city.ground.follow(route.pts, route.z0)
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="bike-game" xmlns="http://www.topografix.com/GPX/1/1">
<metadata><name>${esc(name)}</name><desc>${esc(`Planned in a game. Streets from OpenStreetMap, downloaded ${s.streets.taken}${said(city)} Streets change: check signs and conditions as you ride. Stress levels are estimates, not a promise. ${route.atLeast ? 'Some facts were missing, so parts may be more stressful than shown. ' : ''}Turn bans come from the map and may be incomplete.`)}</desc><copyright author="OpenStreetMap contributors"><license>https://www.openstreetmap.org/copyright</license></copyright></metadata>
${route.watch.map((w) => `<wpt ${at(w.p)}><ele>${z[route.pts.reduce((best, p, i) => (dist(p, w.p) < dist(route.pts[best], w.p) ? i : best), 0)].toFixed(1)}</ele><name>${esc(w.kind === 'stress' ? 'Busy' : w.kind === 'turn' ? 'Left turn' : w.kind[0].toUpperCase() + w.kind.slice(1))}</name><desc>${esc(w.text)}</desc></wpt>`).join('\n')}
<trk><name>${esc(name)}</name><trkseg>
${route.pts.map((p, i) => `<trkpt ${at(p)}><ele>${z[i].toFixed(1)}</ele></trkpt>`).join('\n')}
</trkseg></trk></gpx>
`
}

function withoutComments(text: string): string {
  let out = '', at = 0
  for (;;) {
    const from = text.indexOf('<!--', at)
    if (from < 0) return out + text.slice(at)
    out += text.slice(at, from)
    const to = text.indexOf('-->', from)
    if (to < 0) return out
    at = to + 3
  }
}
/** Reads a GPX track or route and finds the closest rideable line in this city, with the metres of it that could not be followed. Throws with a plain reason when it cannot. */
export function fromGpx(city: City, router: Router, text: string): { route: Route; missed: number } {
  const { toLocal } = projection(city.info.origin), pts: Vec[] = []
  if (text.length > 20e6) throw new Error('This file is too large to read here.')
  // One pass, so a damaged file cannot stall the game: tags never contain "<", and comments are cut first.
  const value = (tag: string, name: string) => Number(tag.match(new RegExp(`(?:^|\\s)${name}\\s*=\\s*["']\\s*([-+\\d.eE]+)\\s*["']`))?.[1] ?? NaN)
  for (const [, tag] of withoutComments(text).matchAll(/<(?:[A-Za-z][\w.-]{0,40}:)?(?:trkpt|rtept)(\s[^<>]*)>/g)) {
    if (tag.length > 400) continue
    const lat = value(tag, 'lat'), lon = value(tag, 'lon')
    if (Math.abs(lat) <= 90 && Math.abs(lon) <= 180) pts.push(toLocal(lon, lat))
  }
  if (pts.length < 2) throw new Error('This file has no track or route points.')
  const [w, s, e, n] = city.info.bounds, here = pts.filter((p) => p[0] > w && p[0] < e && p[1] > s && p[1] < n)
  if (here.length < 2) throw new Error('This ride is outside the area the game covers.')
  const found = router.match(here.filter((p, i) => i === 0 || dist(p, here[i - 1]) > 0.5))
  if (!found) throw new Error('No rideable line was found near this track.')
  return found
}
