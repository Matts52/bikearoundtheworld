# BUG-2: Memory grows as you ride

Status: open, found by measurement 2026-12-27 ([research 7, finding 5](../research/07-performance-investigation.md#5-memory-grows-as-you-ride)). Severity: high. Owner: `rendering-engineer` agent. Size: small. Part of [FRQ-11](../frq/frq-11-world-class-speed.md).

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

## Why no check caught it

`npm run perf:tiles` reads `usedJSHeapSize`, which leaves out the memory behind number arrays. It showed script memory swinging between 350 and 573 MB and no growth. The 30 minute ride the `perf-check` skill asks for has never been done.

## Done when

- `node scripts/probes/memory.ts`, or the command from [CHORE-3](../chores/README.md#chore-3-a-memory-command), shows no trend in any of its three memory numbers over six minutes at 45 m/s, and over 30 minutes once.
- Every place that takes a mesh out of the scene has been read, and disposes the mesh or says why it need not. Checked so far by reading: tiles, ground pictures, pools, labels, the route line and markers do; sidewalks do not. Not read: bridges, park things, parked cars, landmarks.
- The traffic's store of paths (`Traffic.legs` in `src/sim/traffic.ts`) has a bound, or a note that says why the number of paths in a city is bound enough. It grew from 245 to 3,317 entries on the same ride.
- `npm run perf` is no worse, and sidewalks look the same.

## Not tested

A ride at riding speed, thirty minutes, WebGL 2 (the fallback keeps its records differently), Saskatoon. Whether memory on the graphics card itself also grew: the renderer's own count rose from 471 to 856 MB without the fix and from 463 to 707 with it, but it swings by 200 MB with where the rider is.
