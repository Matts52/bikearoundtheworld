// The question a city's download asks OpenStreetMap for its streets. Kept apart from the download so that a second look at the map (changes.ts) can ask the same one.
import { createHash } from 'node:crypto'
import type { Box } from './pilot-area.ts'

/** `also` asks for more in cities whose own records have less, `natural` is what grows. */
export function streetsQuery(P: Box, also: string[] = [], natural = 'wood|scrub|grassland') {
  const area = `(${P.south},${P.west},${P.north},${P.east})`
  return `[out:json][timeout:120];(
way[highway]${area};
relation[type~"^restriction"]${area};
way[railway~"^(tram|light_rail)$"]${area};
way[leisure~"^(park|playground|pitch|garden|dog_park)$"]${area};
relation[leisure=park]${area};
way[landuse~"^(grass|cemetery)$"]${area};
way[natural~"^(${natural})$"]${area};
${also.map((q) => `${q}${area};\n`).join('')});out body geom;>;out skel qt;`
}
/** A short mark of a question: a changed one is a new download. */
export const mark = (query: string) => createHash('sha256').update(query).digest('hex').slice(0, 8)
export const BAKU_ALSO = ['way[building]', 'relation[building]', 'way["building:part"]', 'way[natural=water]', /* The Caspian is one of these too: its shore is the coastline. */ 'relation[natural=water]["gns:dsg"!="SEA"]', 'way[natural=tree_row]', 'way[railway=funicular]', 'nwr[place~"^(neighbourhood|square)$"]', 'nwr[barrier=city_wall]', 'nwr[historic~"^(castle|citywalls|city_gate)$"]', 'node[highway~"^(crossing|stop|give_way|traffic_signals)$"]']
/** Metres of town asked for past the riding area: the ground from afar goes 4,500 m out, and its last stretch is lost in haze. */
const OUT = 4200
/** Every building around the riding area, outlines and tags only: for the view past its edge. One question a city. The box's own streets are asked for apart, so a new one here leaves them as they are. */
export function aroundQuery(P: Box) {
  const up = OUT / 111_195, wide = up / Math.cos((((P.south + P.north) / 2) * Math.PI) / 180), area = `(${[P.south - up, P.west - wide, P.north + up, P.east + wide].map((v) => v.toFixed(4)).join(',')})`
  return `[out:json][timeout:170];way[building]${area};out tags geom qt;relation[building]${area};out body geom qt;`
}
