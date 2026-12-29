// What the player types and what must come first, for every city: a new way to rank cannot lose these (BUG-13, BUG-4).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Search } from '../src/app/search.ts'
import { snap } from '../src/sim/way.ts'
import { CITIES } from '../src/world/cities.ts'
import { pack, sample } from './load.ts'

/** Typed, the first name, and the start of its grey line where two things share a name. */
const FIRST: Record<string, [string, string, string?][]> = {
  'sf-wiggle': [
    // The table of BUG-13, row by row.
    ['ocean beach', 'Ocean Beach'], ['the wiggle', 'The Wiggle', 'Ride'], ['wiggle', 'The Wiggle', 'Ride'], ['dolores park', 'Mission Dolores Park'], ['market st', 'Market Street', 'Street'], ['gg park', 'Golden Gate Park'],
    // And what worked before it.
    ['panhandle', 'Panhandle'], ['golden gate park', 'Golden Gate Park'], ['painted ladies', 'Painted Ladies'], ['twin peaks', 'Twin Peaks'], ['castro', 'The Castro'], ['market and castro', 'Market Street and Castro Street'], ['haight and ashbury', 'Haight Street and Ashbury Street'], ['18th', '18th Street'],
    ['ocean bea', 'Ocean Beach'], ['mission st', 'Mission Street', 'Street'], ['mission', 'The Mission'], ['union sq', 'Union Square'], ['embarcadero', 'The Embarcadero', 'Ride'], ['blue heron lake', 'Blue Heron Lake', 'Water'], ['valencia', 'Valencia Street'], ['dolores park cafe', 'Dolores Park Cafe'], ['ocean beach cafe', 'Ocean Beach Cafe'], ['castro station', 'Castro', 'Station'], ['oracle park', 'Oracle Park'], ['balmy alley', 'Balmy Alley'],
  ],
  saskatoon: [
    ['over the river', 'Over the river', 'Ride'], ['river', 'Over the river', 'Ride'], ['broadway', 'Broadway'], ['broadway ave', 'Broadway Avenue', 'Street'], ['broadway bridge', 'Broadway Bridge'], ['bessborough', 'The Bessborough'], ['victoria park', 'Victoria Park', 'Park'], ['kinsmen', 'Kinsmen Park', 'Park'], ['meewasin', 'Meewasin Trail'],
    ['broadway main', 'Broadway Avenue and Main Street'], ['2nd ave', '2nd Avenue South'], ['20th st', '20th Street East'], ['college dr', 'College Drive'], ['downtown', 'Downtown'], ['five corners', 'Five Corners'], ['saskatchewan river', 'South Saskatchewan River', 'Water'], ['central library', 'Frances Morrison Central Library'],
  ],
  'new-york': [
    ['over the east river', 'Over the East River', 'Ride'], ['east river park', 'John V. Lindsay East River Park'], ['manhattan bridge', 'Manhattan Bridge'], ['brooklyn bridge', 'Brooklyn Bridge'], ['washington sq', 'Washington Square'], ['washington square park', 'Washington Square Park', 'Park'], ['tompkins', 'Tompkins Square'], ['bedford ave', 'Bedford Avenue', 'Street'],
    ['bedford grand', 'Bedford Avenue and Grand Street'], ['bedford and grand', 'Bedford Avenue and Grand Street'], ['broadway', 'Broadway', 'Street'], ['domino park', 'Domino Park'], ['dumbo', 'Dumbo'], ['5th ave', '5th Avenue', 'Street'], ['delancey st', 'Delancey Street', 'Street'], ['mccarren', 'McCarren Park', 'Park'],
  ],
  baku: [
    ['harbour', 'From the harbour to the Old City', 'Ride'], ['old city', 'İçəri Şəhər (Old City)'], ['icerisheher', 'İçəri Şəhər (Old City)'], ['icherisheher', 'İçəri Şəhər (Old City)'], ['içəri şəhər', 'İçəri Şəhər (Old City)'], ['maiden tower', 'Qız Qalası (Maiden Tower)'], ['qiz qalasi', 'Qız Qalası (Maiden Tower)'], ['flame towers', 'Alov Qüllələri (Flame Towers)'],
    ['fountain square', 'Fəvvarələr meydanı (Fountain Square)'], ['nizami st', 'Nizami küçəsi', 'Street'], ['nizami kucesi', 'Nizami küçəsi'], ['28 may', '28 May'], ['seafront', 'Bulvar (the seafront)'], ['neftciler', 'Neftçilər prospekti', 'Street'], ['azadliq meydani', 'Azadlıq Meydanı'], ['aziz aliyev', 'Əziz Əliyev küçəsi'], ['nizami and azerbaycan', 'Nizami küçəsi and Azərbaycan prospekti'],
  ],
}
for (const c of CITIES) {
  const own = pack(c.id), it = (name: string, f: (s: Search) => void) => test(`${c.name}: ${name}`, { skip: own.skip }, () => f(new Search(own.load())))
  it('what is typed gives the name expected, first', (s) => {
    for (const [typed, name, detail = ''] of FIRST[c.id]) { const [hit] = s.find(typed); assert.equal(hit?.name, name, `"${typed}"`); assert.ok(hit.detail.startsWith(detail), `"${typed}" is a ${hit.detail}, not a ${detail}`) }
  })
  it('its rides are found by name, and one lands where they begin, facing the way they go', (s) => {
    for (const r of [c.ride, ...Object.values(c.more ?? {})]) { const [hit] = s.find(r.name); assert.equal(hit.name, r.name); assert.ok(hit.detail.includes(r.detail) && hit.metres! > 500 && Number.isFinite(hit.look)); assert.ok(snap(own.load(), hit.p)) }
  })
  it('the words for what the map covers name only what the search finds', (s) => {
    const names = c.covers.match(/28 May|\p{Lu}[\p{L}'’]*(?: \p{Lu}[\p{L}'’]*)*|downtown|river/gu)!; assert.ok(names.length > 1)
    for (const n of names) assert.ok(s.find(n).some((x) => n.toLowerCase().split(' ').every((w) => x.name.toLowerCase().includes(w))), n)
  })
  it('a park or a sight goes before every shop, stop and toilet that has the same words', (s) => {
    const { places } = own.load().streets, parks = places.filter((p) => p.kind === 'park' && p.find && p.name.length > 5)
    for (const p of parks.filter((_, i) => i % sample(6, 1) === 0)) { const top = s.find(p.name)[0]; assert.ok(!top.place || !['food', 'shop', 'service', 'stop', 'water'].includes(top.place.kind), `"${p.name}" gives the ${top.place?.what} ${top.name}`) }
  })
  it('a street lands on that street, by where one looks', (s) => {
    const city = own.load(), names = [...new Set(city.graph.edges.filter((e) => e.src.kind === 'street' && e.src.bikeOk && !e.inner && e.src.name).map((e) => e.src.name))]
    const lost: string[] = []; let all = 0
    for (const n of names.filter((_, i) => i % sample(25, 1) === 0)) { const hit = s.find(n).find((x) => x.name === n && x.detail === 'Street'); assert.ok(hit, n); all++; if (snap(city, hit.p)?.edge.src.name !== n) lost.push(`${n}: ${snap(city, hit.p)?.edge.src.name}`) }
    assert.ok(lost.length <= Math.max(1, all * 0.04), `${lost.length} of ${all}: ${lost.join('; ')}`)
  })
}
test('nothing there finds nothing, and small words alone too', { skip: pack('sf-wiggle').skip }, () => { const s = new Search(pack('sf-wiggle').load()); for (const t of ['nowhere at all', 'and', 'the', ' ', 'qqqq']) assert.ok(t === ' ' || !s.find(t).length, t) })
