// Who made what is in the game: the city's records from its own pack, then every photograph, model, sound and typeface from the ledger that ships with the game.
import type { PackInfo } from '../world/pack.ts'
import { cityOf } from '../world/cities.ts'
import { h, written } from './dom.ts'
import type { Desk, Page } from './side.ts'

interface Made { what: string; author: string; page: string; licence: string; changed: string }
const LICENCES: Record<string, [string, string]> = {
  'CC0-1.0': ['CC0', 'https://creativecommons.org/publicdomain/zero/1.0/'], 'CC-BY-4.0': ['CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/'], 'CC-BY-3.0': ['CC BY 3.0', 'https://creativecommons.org/licenses/by/3.0/'], MIT: ['MIT', 'https://opensource.org/license/mit'],
  'OFL-1.1': ['Open Font Licence', 'https://openfontlicense.org/'], 'Apache-2.0': ['Apache 2.0', 'https://www.apache.org/licenses/LICENSE-2.0'], 'public-domain': ['public domain', 'https://creativecommons.org/publicdomain/mark/1.0/'],
}
const TITLES: Record<string, string> = { surfaces: 'Surfaces', skies: 'Skies', world: 'World map', type: 'Typeface', trees: 'Trees and plants', vehicles: 'Vehicles', people: 'People', sounds: 'Sounds' }
const link = (href: string, text: string) => h('a', { href, target: '_blank', rel: 'noreferrer' }, text)
const day = (d: string) => (/^\d{4}-\d{2}-\d{2}$/.test(d) ? written(d) : d)
async function read<T>(url: string): Promise<T | null> { try { const r = await fetch(url); return r.ok && !/html/.test(r.headers.get('content-type') ?? '') ? ((await r.json()) as T) : null } catch { return null } }

/** The records behind one city, each with its licence and date, and the words some licences ask for. */
export const records = (info: Pick<PackInfo, 'sources'>) => [
  h('ul.made', {}, ...Object.values(info.sources).map((s) => h('li', {}, link(s.url, s.name), h('span', {}, `${s.licence}. ${day(s.taken)}`)))),
  ...Object.values(info.sources).flatMap((s) => (s.notice ? [h('p.small.notice', {}, s.notice)] : [])),
]
const things = (all: Record<string, Made[]>) => Object.entries(all).filter(([, rows]) => rows.length).map(([kind, rows]) => h('section.group', {}, h('h2', {}, TITLES[kind] ?? kind[0].toUpperCase() + kind.slice(1)),
  h('ul.made', {}, ...rows.map((r) => h('li', {}, link(r.page, r.what), h('span', {}, `${r.author}. `, LICENCES[r.licence] ? link(LICENCES[r.licence][1], LICENCES[r.licence][0]) : r.licence, r.changed && r.changed !== 'None' ? `. ${r.changed}` : ''))))))

export function credits(d: Desk): Page {
  const city = cityOf(d.city()), place = h('div', {}, h('p.small', {}, 'Loading')), rest = h('div')
  const el = h('div', {}, h('section.group', {}, h('h2', {}, city.name), place), rest, h('section.group', {}, h('h2', {}, 'Program'), h('ul.made', {}, h('li', {}, link('https://threejs.org', 'three.js'), h('span', {}, 'three.js authors. MIT')))))
  void (d.game ? Promise.resolve(d.game.city.info) : read<PackInfo>(`${d.base}${city.id}/pack.json`)).then((info) => place.replaceChildren(...(info ? records(info) : [h('p.small', {}, 'The list for this city could not be read.')])))
  void read<Record<string, Made[]>>(`${d.base}stock/credits.json`).then((all) => rest.replaceChildren(...(all ? things(all) : [h('p.small', {}, 'The list of borrowed things could not be read.')])))
  return { el }
}
