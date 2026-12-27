import type { PackCity, PackInfo, PackStreets } from './pack.ts'
import { PACK_VERSION, unpackHeights } from './pack.ts'
import { cityOf, type CitySettings } from './cities.ts'
import { type Deck, Ground } from './ground.ts'
import { LaneGraph } from './graph.ts'

export interface City { settings: CitySettings; info: PackInfo; streets: PackStreets; data: PackCity; ground: Ground; far: Int16Array; graph: LaneGraph }

export function openCity(info: PackInfo, streets: PackStreets, data: PackCity, ground: ArrayBuffer, far: ArrayBuffer): City {
  if (info.version !== PACK_VERSION) throw new Error(`This city pack is version ${info.version}; the game needs ${PACK_VERSION}. Rebuild it.`)
  const settings = cityOf(info.id), graph = new LaneGraph(streets, data, settings)
  const sea = streets.sea ? { rings: streets.sea, level: info.sea?.level } : settings.sea
  return { settings, info, streets, data, ground: new Ground(unpackHeights(new Int16Array(ground), info.ground.nx), info.ground, info.base, decksOf(graph, data.decks ?? {}), sea), far: new Int16Array(far), graph }
}
/** How wide each bridge is. Widths are INFERRED like those of streets; bridges side by side share the space between them, so no gap opens over the water. */
function decksOf(graph: LaneGraph, heights: Record<number, number[]>): Deck[] {
  const edges = Object.keys(heights).map((id) => graph.edges[Number(id)])
  return edges.map((e) => {
    const own = e.section.left + 0.5, reach = { left: own, right: own }
    for (const side of ['left', 'right'] as const) {
      let near = Infinity, path = false
      for (const o of edges) {
        if (o === e) continue
        const q = e.line.place(e.line.length / 2), h = o.line.nearest(q.p), at = h.d
        if (at > own + o.section.left + 7 || h.s < 1 || h.s > o.line.length - 1 || Math.abs(Math.cos(h.heading - q.heading)) < 0.95) continue
        const left = -(h.p[0] - q.p[0]) * Math.sin(q.heading) + (h.p[1] - q.p[1]) * Math.cos(q.heading) > 0
        if (left === (side === 'left') && at < near) { near = at; path = o.src.kind === 'path' }
      }
      if (near < Infinity && e.src.kind !== 'path') reach[side] = path ? Math.max(1, near - 1.6) : near / 2
    }
    return { edge: e.id, line: e.line, ...reach, z: heights[e.id], closed: e.src.kind === 'freeway' }
  })
}
