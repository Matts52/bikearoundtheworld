// Traffic lights run real phases, but the city publishes no timings, so these are ASSUMED and the game says so.
import type { Junction } from '../world/graph.ts'
export type Light = 'green' | 'yellow' | 'red'
export const TIMING = { green: 20, yellow: 3.5, clear: 1.5 }
const PHASE = TIMING.green + TIMING.yellow + TIMING.clear

/** The light a group of approaches sees at time t, and seconds until it changes. */
export function light(j: Junction, group: number, t: number): { light: Light; left: number } {
  if (j.groups < 2) return { light: 'green', left: 99 }
  const cycle = PHASE * j.groups, at = (((t + ((j.id * 7919) % 97)) % cycle) + cycle) % cycle, from = group * PHASE, into = (((at - from) % cycle) + cycle) % cycle
  if (into < TIMING.green) return { light: 'green', left: TIMING.green - into }
  if (into < TIMING.green + TIMING.yellow) return { light: 'yellow', left: TIMING.green + TIMING.yellow - into }
  return { light: 'red', left: cycle - into }
}
/** Cars are held once all these phases have had red for long enough to clear the junction. `left`: seconds until the first of them gets green again. */
export function held(j: Junction, groups: number[], t: number): { held: boolean; left: number } {
  let left = Infinity
  for (const g of groups) { const l = light(j, g, t); if (l.light !== 'red' || PHASE * (j.groups - 1) + TIMING.clear - l.left < TIMING.clear) return { held: false, left: 0 }; left = Math.min(left, l.left) }
  return { held: true, left }
}
