// The fixed places each city is measured at, in one list, and which build and city a command was asked for.
// A new city adds an entry to PLACES. `perf:load` needs none: it starts on the city's suggested ride.
import { existsSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import type { Page } from 'playwright-core'
import { HOME } from '../src/world/cities.ts'

export interface Places {
  /** For `npm run perf`: a name, what to ask the game for, and the seconds to measure. `ride=wiggle` is the suggested ride in every city.
   * The densest streets first, then the suggested ride, ridden by the pilot, which also loads new ground. Look: 0 is east, 90 north. */
  scenes: [string, string, number][]
  /** For `npm run traffic:report`: hard junctions, as a name, a longitude and a latitude. */
  junctions: [string, number, number][]
  /** For `npm run perf:tiles`: from end to end of the city, then two far places for the map. Left out where the city is too small for a fast ride. */
  across?: [from: [number, number], to: [number, number], a: [number, number], b: [number, number]]
}
export const PLACES: Record<string, Places> = {
  [HOME]: {
    scenes: [['valencia', 'ride=-122.42178,37.7646&look=265', 4], ['market', 'ride=-122.4238,37.7715&look=40', 4], ['scott', 'ride=-122.4354,37.7731&look=85', 4], ['wiggle', 'ride=wiggle&auto', 10],
      ['montgomery', 'ride=-122.4022,37.7887&look=40', 4], ['embarcadero', 'ride=-122.38791,37.78459&look=95', 4], ['chinatown', 'ride=-122.4061,37.7942&look=90', 4], ['bayside', 'ride=embarcadero&auto', 10]],
    junctions: [['Duboce and Church', -122.42945, 37.76937], ['Market and Octavia', -122.4238, 37.7715], ['Valencia and 16th', -122.42178, 37.7646], ['Market and Church', -122.4288, 37.7675], ['Fell and Divisadero', -122.4368, 37.77405], ['Castro and 18th', -122.4349, 37.761]],
    across: [[-122.4425, 37.773], [-122.5085, 37.7655], [-122.42723, 37.76935], [-122.505, 37.765]],
  },
  saskatoon: {
    // Shops and street trees; the towers; the riverbank with most of the trees; the ride over Broadway Bridge.
    scenes: [['broadway', 'ride=-106.6566,52.1193&look=90', 4], ['downtown', 'ride=-106.66,52.1296&look=180', 4], ['trail', 'ride=-106.65737,52.12594&look=50', 4],
      // The southeast: houses with a garage in front and their garages, on a street with two rows of parked cars.
      ['rosewood', 'ride=-106.5563,52.0930&look=90', 4], ['river', 'ride=wiggle&auto', 10]],
    // From the hard places of the fidelity-check skill, at the junctions of the built pack.
    junctions: [['Broadway and 12th, Five Corners', -106.65671, 52.11984], ['Broadway and 8th', -106.65676, 52.11463], ['University Bridge, west end', -106.65336, 52.13029], ['University Bridge, east end', -106.6435, 52.12891], ['19th under the freeway', -106.66814, 52.12438], ['3rd and Spadina, the roundabout', -106.66397, 52.12471],
      ['8th and Preston', -106.6226, 52.1147], ['Taylor and Preston', -106.6228, 52.1074], ['Boychuk and Rosewood', -106.5731, 52.0914], ['Stonebridge Common and Gordon', -106.6246, 52.0828]],
    // From Eastview over Circle Drive to the middle of Rosewood, 4 km; then the riverbank to the university.
    across: [[-106.6103, 52.1032], [-106.5536, 52.0944], [-106.65737, 52.12594], [-106.645, 52.132]],
  },
  'new-york': {
    scenes: [['chrystie', 'ride=-73.9934,40.7199&look=240', 4], ['2nd-av', 'ride=-73.9907,40.7235&look=60', 4], ['bridge', 'ride=-73.9720,40.7135&look=160', 4], ['own-ride', 'ride=wiggle&auto', 10]],
    // The hard places of scripts/play.ts that are junctions.
    junctions: [['Chrystie and Delancey', -73.9934, 40.7199], ['1st Avenue and St Marks', -73.9845, 40.7272], ['2nd Avenue and Houston', -73.9907, 40.7235], ['Allen and Delancey', -73.99, 40.7186], ['Mott and Canal', -73.9983, 40.7167], ['Bedford and Grand', -73.9612, 40.7149]],
    across: [[-74.005, 40.733], [-73.957, 40.7], [-74.005, 40.71], [-73.957, 40.715]],
  },
  baku: {
    // The Old City's lanes and walls; the densest shops; the long view of the seafront and the Flame Towers; the ride by the sea.
    scenes: [['old-city', 'ride=49.83612,40.36632&look=90', 4], ['nizami', 'ride=49.83778,40.37227&look=20', 4], ['seafront', 'ride=49.8417,40.36877&look=200', 4], ['sea-ride', 'ride=wiggle&auto', 10]],
    // Read off the built pack: a roundabout with lights, a cycleway beside turning traffic, two where nobody knows who must stop, four lanes that become one.
    junctions: [['Azneft, the roundabout', 49.83528, 40.36248], ['Bülbül and 28 May', 49.84332, 40.37507], ['Bülbül and Neftçilər', 49.84559, 40.37028], ['Behbudov and Hacıbəyli', 49.84738, 40.37321], ['Ələsgərov and Əliyeva, no signs known', 49.84418, 40.37669], ['İstiqlaliyyət by the Old City', 49.83469, 40.36915]],
    // From below the Flame Towers over the Old City and the shops of Nizami to the north-east corner: 3 km.
    across: [[49.826, 40.362], [49.857, 40.379], [49.8417, 40.36877], [49.83, 40.379]],
  },
}

/** The word after --name. */
export const flag = (name: string, fallback = '') => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? fallback : process.argv[i + 1] ?? fallback }
export const has = (name: string) => process.argv.includes(`--${name}`)
const stop = (line: string, code = 1): never => { console.log(line); process.exit(code) }

/** The city after --city, or San Francisco. */
export const city = flag('city', HOME)
export const placesOf = (id: string): Places => PLACES[id] ?? stop(`No places to measure in "${id}" yet: add them to scripts/scenes.ts. There are some for ${Object.keys(PLACES).join(', ')}.`)
/** For a command made for San Francisco alone. Asked for another city it neither passes nor fails: it says so and stops. */
export function onlyHome(command: string, why: string) { if (city !== HOME) stop(`${command} covers San Francisco only (${why}): nothing was checked in "${city}".`, 2) }

/** The build to measure: the one at --url, the one in the folder after --dist, or dist/. */
const folder = flag('dist', 'dist'), other = resolve(folder) !== resolve('dist'), name = basename(resolve(folder))
/** What to call the results: --label, or the folder of another build. Another city is always named, so no run overwrites a different one. */
export const label = flag('label', other ? (name === 'dist' ? basename(dirname(resolve(folder))) : name) : 'now'), file = city === HOME ? label : `${label}-${city}`
/** Serves the build and makes sure it holds the city: the game opens San Francisco in place of a city it does not know. */
export async function open(port: number) {
  if (has('url') && has('dist')) stop('Give --url or --dist, not both.')
  if (!has('url') && !existsSync(join(folder, 'index.html'))) stop(`No build in ${folder}. Run: npm run build`)
  const { preview } = await import('vite'), server = has('url') ? null : await preview({ build: { outDir: resolve(folder) }, preview: { port, strictPort: false }, logLevel: 'error' })
  const base = has('url') ? flag('url') : server!.resolvedUrls!.local[0], from = has('url') ? base : folder
  const pack: string | undefined = await fetch(new URL(`${city}/pack.json`, base)).then((r) => r.json()).then((p) => p.hash, () => undefined)
  if (!pack) { await server?.close(); stop(`The build in ${from} has no city pack for "${city}".`) }
  /** The address of a start in the city. San Francisco is not named, as a player would not. */
  const at = (query: string) => `${base}?seed=1&${city === HOME ? '' : `city=${city}&`}${query}${has('webgl') ? '&webgl' : ''}`
  return { at, about: { build: from, city, pack }, close: async () => { await server?.close() } }
}
/** Throws when the game that opened is in another city. Builds from before there were two know only San Francisco. */
export async function inCity(page: Page) {
  const id = await page.evaluate(() => (window as any).game.id as string | undefined) ?? HOME
  if (id !== city) throw new Error(`Asked for "${city}", but this build opened "${id}"`)
}
