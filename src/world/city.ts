import type { PackCity, PackInfo, PackStreets } from './pack.ts'
import { PACK_VERSION, unpackHeights } from './pack.ts'
import { Ground } from './ground.ts'
import { LaneGraph } from './graph.ts'

export interface City { info: PackInfo; streets: PackStreets; data: PackCity; ground: Ground; far: Int16Array; graph: LaneGraph }

export function openCity(info: PackInfo, streets: PackStreets, data: PackCity, ground: ArrayBuffer, far: ArrayBuffer): City {
  if (info.version !== PACK_VERSION) throw new Error(`This city pack is version ${info.version}; the game needs ${PACK_VERSION}. Rebuild it.`)
  return { info, streets, data, ground: new Ground(unpackHeights(new Int16Array(ground), info.ground.nx), info.ground), far: new Int16Array(far), graph: new LaneGraph(streets, data) }
}
