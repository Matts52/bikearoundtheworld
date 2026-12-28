import type { Vec } from '../geo/coords.ts'
import { projection } from '../geo/coords.ts'
import { dist } from '../geo/polyline.ts'
import { onMap } from '../world/area.ts'
import type { FactKind } from '../world/cities.ts'
import type { City } from '../world/city.ts'
import { lawful, sourceOf } from '../world/evidence.ts'
import type { Match, Route, Router, Watch } from './router.ts'
import { LEVELS, stressName } from './stress.ts'

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

/** What a stretch is called: its level, or that nobody knows which. */
const stressTitle = ({ level = 3, low }: Watch) => (low === undefined ? LEVELS[level].name : stressName({ level, low, atLeast: false, reason: '', unknown: [] }))
const list = (words: string[]) => { const last = words[words.length - 1], rest = words.slice(0, -1); return rest.length ? `${rest.join(', ')}${last.includes(' and ') ? ',' : ' and'} ${last}` : last }
/** Who says what in an exported route, one phrase for each source. The streets are always the map's, and so its bikeways need no word of their own. */
function said(city: City): string {
  const word = { bikeways: 'bikeways', speeds: 'speeds', signals: 'signals', signs: city.data.yields ? 'stop and yield signs' : 'stop signs' }, kinds = Object.keys(word) as (keyof typeof word & FactKind)[], from = new Map<string, typeof kinds>()
  for (const k of kinds) { const { name } = sourceOf(city, k); from.set(name, [...(from.get(name) ?? []), k]) }
  const parts = [...from].map(([name, all]) => {
    const { kind, date, silence } = sourceOf(city, all[0]), words = list(all.map((k) => word[k]))
    if (kind === 'map') return silence === 'unlisted' || all.every((k) => k === 'bikeways') ? '' : `${words} from ${name} too, which does not show them all`
    return `${words} from ${name}, ${all[0] === 'bikeways' ? `most bikeway records dated ${date}` : `records of ${date}`}`
  }), law = lawful(city), ground = sourceOf(city, 'ground')
  return `${['', ...parts.filter(Boolean)].join('; ')}.${law ? ` Speed limit: ${law}.` : ''}${ground.kind === 'survey' ? '' : ` Heights are estimates, fitted to the streets from measurements made from orbit. Do not plan a hard climb on them.`}`
}

/** A GPX track with the things to watch for as waypoints. */
export function toGpx(city: City, route: Route, name: string): string {
  const { toLonLat } = projection(city.info.origin), at = (p: Vec) => { const [lon, lat] = toLonLat(p[0], p[1]); return `lat="${lat.toFixed(6)}" lon="${lon.toFixed(6)}"` }
  const s = city.info.sources, z = city.ground.follow(route.pts, route.z0), ground = sourceOf(city, 'ground')
  // Where nobody knows the grade there is no height either: the format allows a gap.
  const gaps = route.missing?.noGradeAt ?? [], known = (at: number) => !gaps.some(([from, to]) => at > from - 0.5 && at < to + 0.5), ele = (i: number, at: number) => (known(at) ? `<ele>${z[i].toFixed(1)}</ele>` : '')
  let along = 0
  const metres = route.pts.map((p, i) => (along += i ? dist(p, route.pts[i - 1]) : 0))
  // Where the route asks for more than riding on, the file says so too: it has no turn cards of its own.
  const told: { at: number; p: Vec; name: string; text: string }[] = [...route.watch.map((w) => ({ at: w.at, p: w.p, text: w.text, name: w.level ? stressTitle(w) : w.kind === 'turn' ? 'Left turn' : w.kind[0].toUpperCase() + w.kind.slice(1) })), ...(route.steps ?? []).filter((x) => x.push || x.walk).map((x) => ({ at: x.at, p: x.p, text: x.text, name: x.push ? 'Push across' : 'Maybe push' }))]
  const marks = told.sort((a, b) => a.at - b.at).map((w) => `<wpt ${at(w.p)}>${ele(route.pts.reduce((best, p, i) => (dist(p, w.p) < dist(route.pts[best], w.p) ? i : best), 0), w.at)}<name>${esc(w.name)}</name><desc>${esc(w.text)}</desc></wpt>`).join('\n')
  const line = route.pts.map((p, i) => `<trkpt ${at(p)}>${ele(i, metres[i])}</trkpt>`).join('\n')
  // Heights go on to whoever gets the file, and so do the words their licence asks for, as the pack has them.
  const notice = (marks + line).includes('<ele>') ? s.ground?.notice : undefined
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="bike-game" xmlns="http://www.topografix.com/GPX/1/1">
<metadata><name>${esc(name)}</name><desc>${esc(`${city.settings.unchecked ? `${city.settings.unchecked} ` : ''}Planned in a game. Streets from OpenStreetMap, downloaded ${s.streets.taken}${said(city)} Streets change: check signs and conditions as you ride. Stress levels are estimates, not a promise. ${route.atLeast ? 'Some facts were missing, so parts may be more stressful than shown. ' : ''}Turn bans come from the map and may be incomplete.${notice ? ` ${notice}` : ''}`)}</desc><copyright author="OpenStreetMap contributors"><license>https://www.openstreetmap.org/copyright</license></copyright></metadata>
${marks}
<trk><name>${esc(name)}</name>${ground.kind === 'survey' ? '' : `<src>${esc(`Heights estimated from ${ground.name}, ${ground.date}`)}</src>`}<trkseg>
${line}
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
/** Reads a GPX track or route and finds the closest rideable line in this city, with the metres of it that could not be followed: anywhere (`missed`), before the route begins and after it ends, and `outside` the area. Throws with a plain reason when it cannot. */
export function fromGpx(city: City, router: Router, text: string): Match & { outside: number } {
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
  const inside = (p: Vec) => onMap(city.info, p), here = pts.filter(inside)
  if (here.length < 2) throw new Error('This ride is outside the area the game covers.')
  const found = router.match(here.filter((p, i) => i === 0 || dist(p, here[i - 1]) > 0.5))
  if (!found) throw new Error('No rideable line was found near this track.')
  return { ...found, outside: pts.reduce((m, p, i) => (i && !(inside(p) && inside(pts[i - 1])) ? m + dist(p, pts[i - 1]) : m), 0) }
}
