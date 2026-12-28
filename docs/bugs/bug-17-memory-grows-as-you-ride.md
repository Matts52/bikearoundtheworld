# BUG-17: Memory grows as you ride

Status: cause fixed in the code 2026-12-28 and held by `tests/memory.test.ts`; open until the long rides under "What is left" are measured. Found by measurement 2026-12-27 ([research 9, finding 5](../research/09-performance-investigation.md#5-memory-grows-as-you-ride)). Severity: high. Owner: `rendering-engineer` agent. Size: small. Part of [FRQ-24](../frq/frq-24-world-class-speed.md).

## What happens

Ride across the map and the memory behind the game's number arrays never comes back. Crossing San Francisco and returning at 45 m/s, about 16 km in six minutes:

| Seconds | 0 | 60 | 120 | 180 | 240 | 300 | 360 |
|---|--:|--:|--:|--:|--:|--:|--:|
| Memory behind number arrays, MB | 189 | 499 | 544 | 638 | 692 | 717 | 1,016 |
| Script memory, MB | 86 | 127 | 109 | 119 | 118 | 116 | 132 |

About 50 MB for each kilometre. If it follows distance and not time, which was not tested, an hour's ride at 20 km/h would take a gigabyte. A system short of memory may close a tab that large; that was not tested.

**Expected:** the budget in [the quality PRD](../prd/02-quality.md): no growth.

## To reproduce

`npm run build`, then `node scripts/probes/memory.ts`. Seven minutes. Add `--tell-slabs` to see it stop.

## Why

`Slabs.drop` in `src/render/pavement.ts` removes a far sidewalk piece from the scene and frees its shape, but does not dispose the mesh. three.js keeps a record of every mesh it has drawn until the mesh, its material or the light set is disposed; freeing the shape alone clears the record's buffers and keeps the record. The record holds the mesh, and the mesh holds its arrays. Sidewalk pieces share one material that is never disposed, so their records live for ever.

`View.raze` in `src/render/view.ts` already disposes each tile's meshes, with a comment that says why. Ground pictures escape by having a material each, which they dispose.

**Tested:** with the mesh disposed in `drop`, done from the probe and not in the game, the same ride held between 150 and 300 MB for five minutes with no trend.

## The fix, 2026-12-28

`Slabs.drop` now disposes the mesh as well as its shape. In every city: the code is shared.

Every place in `src/render` that takes a mesh out of the scene has been read:

| Place | Tells the renderer |
|---|---|
| Sidewalks, `pavement.ts` | It did not. It does now |
| Tiles, `View.raze`: buildings, landmarks, shop boards, wires, park things, signal lights, parked cars far off | Yes, each mesh |
| Trees and street furniture, `pool.ts`, when a pool grows | Yes, each mesh |
| Ground pictures, `land.ts` | Through a material of their own. The mesh is now told too |
| Place names, the route line, markers | Through materials of their own |
| Bridges, viaducts, piers, the skyline, vehicles, riders, people on foot, parked cars near by | Never taken out: hidden or used again |

Paint is part of the ground pictures. The tests cover sidewalks, tiles, pools and ground pictures; each was seen to fail with its call taken out.

**Measured in Baku**, before the call was in the game, by the speed test of 2026-12-28 on a busy machine: memory behind number arrays went from 49 to 303 MB in 15.7 km. With the meshes disposed from the probe it ended at 66 MB after 18.4 km. The game with the fix built in has not been measured yet.

## Why no check caught it

`npm run perf:tiles` reads `usedJSHeapSize`, which leaves out the memory behind number arrays. It showed script memory swinging between 350 and 573 MB and no growth. The 30 minute ride the `perf-check` skill asks for has never been done.

## What is left

- `node scripts/probes/memory.ts`, or the command from [CHORE-16](../chores/chore-16-a-memory-command.md), on the fixed game, without `--tell-slabs`: no trend in any of its three memory numbers over six minutes at 45 m/s, and over 30 minutes once.
- The traffic's store of paths (`Traffic.legs` in `src/sim/traffic.ts`) has a bound, or a note that says why the number of paths in a city is bound enough. It grew from 245 to 3,317 entries in San Francisco and from 148 to 2,444 in Baku. For the `traffic-engineer` agent.
- `npm run perf` on a quiet machine is no worse.

## Not tested

A ride at riding speed, thirty minutes, WebGL 2 (the fallback keeps its records differently), Saskatoon, New York. Whether memory on the graphics card itself also grew: the renderer's own count rose from 471 to 856 MB without the fix and from 463 to 707 with it, but it swings by 200 MB with where the rider is.
