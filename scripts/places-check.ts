// Takes 20 places at random from the pack and lists what the city's own records hold beside each, for a person to judge.
// Usage: npm run check:places [-- --seed 4]. San Francisco only: another --city is told so, and nothing runs. City records are used here to check only; nothing from them enters the pack.
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { projection } from '../src/geo/coords.ts'
import { rng } from '../src/geo/random.ts'
import type { PackInfo, PackStreets } from '../src/world/pack.ts'
import { plain } from '../src/world/places.ts'
import { onlyHome } from './scenes.ts'

onlyHome('check:places', 'the one city with a second record to compare with')

const DIR = new URL('../data/packs/sf-wiggle/', import.meta.url), json = (n: string) => { const b = readFileSync(new URL(n, DIR)); return JSON.parse((b[0] === 0x1f && b[1] === 0x8b ? gunzipSync(b) : b).toString()) }
const info: PackInfo = json('pack.json'), { places }: PackStreets = json('streets.json'), { toLonLat } = projection(info.origin)
const at = process.argv.indexOf('--seed'), seed = at < 0 ? 4 : Number(process.argv[at + 1]), chance = rng(seed), left = places.slice(), sample = Array.from({ length: 20 }, () => left.splice(Math.floor(chance() * left.length), 1)[0])
const soda = async (id: string, params: Record<string, string>) => { const r = await fetch(`https://data.sf.gov/resource/${id}.json?${new URLSearchParams(params)}`, { headers: { 'user-agent': 'city-data-audit' }, signal: AbortSignal.timeout(25_000) }); if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() as Promise<Record<string, string>[]> }
const beside = async (p: (typeof sample)[number]) => {
  const [lon, lat] = toLonLat(...p.p)
  if (p.what === 'bicycle parking') return (await soda('hn4j-6fx5', { $where: `within_circle(shape,${lat},${lon},25)`, $limit: '5' })).map((r) => `rack: ${r.location ?? ''} ${r.address ?? ''} ${r.install_yr ?? ''}`)
  const rows = await soda('g8m3-pdis', { $select: 'dba_name,full_business_address,dba_start_date,dba_end_date,location_end_date', $where: `within_circle(location,${lat},${lon},70)`, $limit: '2000' })
  const words = plain(p.name).split(' ').filter((w) => w.length > 2 && !/^(the|and|san|francisco|cafe|bar|restaurant)$/.test(w))
  const like = rows.map((r) => ({ r, n: words.filter((w) => plain(r.dba_name ?? '').includes(w)).length })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n).slice(0, 3)
  return like.map(({ r }) => { const end = r.dba_end_date ?? r.location_end_date; return `${r.dba_name}, ${r.full_business_address}, from ${r.dba_start_date?.slice(0, 10)}${end ? `, CLOSED ${end.slice(0, 10)}` : ', open'}` })
}
const found = await Promise.all(sample.map((p) => beside(p).catch((e: Error) => [`unavailable: ${e.message}`])))
console.log(`Pack ${info.hash}, seed ${seed}`)
sample.forEach((p, i) => console.log(`\n${i + 1}. ${p.name} | ${p.what} | ${p.address ?? p.street} | ${p.id} | record of ${p.date}\n   ${found[i].join('\n   ') || 'nothing beside it in these records'}`))
