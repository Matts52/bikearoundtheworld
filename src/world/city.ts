import type { PackCity, PackInfo, PackStreets } from './pack.ts'
import { PACK_VERSION, unpackGrids } from './pack.ts'
import { cityOf, type CitySettings } from './cities.ts'
import { type Deck, Ground, SEA, type Sea } from './ground.ts'
import { type Edge, LaneGraph } from './graph.ts'
import { Grid } from '../geo/polyline.ts'

export interface City { settings: CitySettings; info: PackInfo; streets: PackStreets; data: PackCity; ground: Ground; far: Int16Array; graph: LaneGraph }

/** `ground` as it came, or already unpacked by someone who wants to take a breath in between. */
export function openCity(info: PackInfo, streets: PackStreets, data: PackCity, ground: ArrayBuffer | Int16Array[], far: ArrayBuffer): City {
  if (info.version !== PACK_VERSION) throw new Error(`This city pack is version ${info.version}; the game needs ${PACK_VERSION}. Rebuild it.`)
  const settings = cityOf(info.id), graph = new LaneGraph(streets, data, settings), heights = new Int16Array(far)
  // A mapped shore goes first. Elsewhere low ground looks like the sea, unless heights are counted from another base, and only a pack that says so keeps riders out of it.
  const shore: Sea | undefined = streets.sea ? { rings: streets.sea, ...(typeof info.sea === 'object' ? { level: info.sea.level } : {}), ...(streets.flow ? { flow: streets.flow } : {}) } : info.base ? undefined : { below: SEA, ...(info.sea ? {} : { looks: true }) }
  return { settings, info, streets, data, ground: new Ground((Array.isArray(ground) ? ground : unpackGrids(new Int16Array(ground), info.ground)).map((z, i) => ({ z, g: info.ground[i] })), info.base, decksOf(graph, data.decks ?? {}), { z: heights, g: info.far }, shore), far: heights, graph }
}
/** How wide each bridge is. Widths are INFERRED like those of streets; bridges side by side share the space between them, so no gap opens over the water. */
function decksOf(graph: LaneGraph, heights: Record<number, number[]>): Deck[] {
  const edges = Object.keys(heights).map((id) => graph.edges[Number(id)]), near = new Grid<Edge>(40)
  for (const e of edges) { const xs = e.src.pts.map((p) => p[0]), ys = e.src.pts.map((p) => p[1]); near.add(e, Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)) }
  return edges.map((e) => {
    const own = e.section.left + 0.5, reach = { left: own, right: own }
    for (const side of ['left', 'right'] as const) {
      let gap = Infinity, path = false
      const q = e.line.place(e.line.length / 2)
      for (const o of [...near.around(q.p, 40)].sort((a, b) => a.id - b.id)) {
        if (o === e || (o.src.kind === 'freeway') !== (e.src.kind === 'freeway')) continue
        const h = o.line.nearest(q.p), at = h.d
        if (at > own + o.section.left + 7 || h.s < 1 || h.s > o.line.length - 1 || Math.abs(Math.cos(h.heading - q.heading)) < 0.95) continue
        const left = -(h.p[0] - q.p[0]) * Math.sin(q.heading) + (h.p[1] - q.p[1]) * Math.cos(q.heading) > 0
        if (left === (side === 'left') && at < gap) { gap = at; path = o.src.kind === 'path' }
      }
      if (gap < Infinity && e.src.kind !== 'path') reach[side] = path ? Math.max(1, gap - 1.6) : gap / 2
    }
    return { edge: e.id, line: e.line, ...reach, z: heights[e.id], closed: e.src.kind === 'freeway' }
  })
}
