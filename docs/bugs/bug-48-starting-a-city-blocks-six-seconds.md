# BUG-48: Starting a city does about six seconds of work on the page's thread

Status: open, found by measurement on 2026-12-28 ([research 14](../research/14-the-start-after-photoreal.md)). Severity: high: it is most of the wait the player called unacceptable in [BUG-1](bug-1-slow-first-load.md). Owner: split below; the `performance-engineer` agent holds the total. Part of [FRQ-25](../frq/frq-25-instant-start.md), an instant start.

## What happens

Choosing a city, the loading bar stands at "Painting the road" for about six seconds: 6.2 to 6.3 s in San Francisco, 5.9 s in New York (`npm run perf:load`, commit `cc9c5ec`). Before [the photoreal cycle](../cycles/cycle-9-photoreal.md) the same stage took 1.8 to 2.1 s. The download is not the cause: the network is quiet for most of it, and the page's thread is busy for 5.9 of the 6.5 s a profile sampled.

**Expected:** the ride starts well under a second after the city's files are there ([FRQ-24](../frq/frq-24-world-class-speed.md) proposes 0.5 s from the press; BUG-1's own target is 1 s).

## To reproduce

`npm run build`, then `npm run perf:load` and read the "Painting the road" row; or `node scripts/probes/player-start.ts` for the same wait as the player meets it, behind the world map and the arrival flight.

For the attribution: `npx vite build --minify false --outDir artifacts/dist-profile`, then `node scripts/probes/profile.ts --dist artifacts/dist-profile` and read the loading profile (it is also written to `artifacts/perf/profile-loading.cpuprofile`, which Chrome's developer tools open).

## Why: where the six seconds go

One profiled start of San Francisco (`?ride=wiggle`, WebGPU, M1 Pro at load 5 to 6, local server, no line limit): 5,895 ms busy of 6,472 sampled. By function, with everything below it on the stack:

| Work | ms on the stack | What it is |
|---|--:|---|
| `View.settle` | 2,568 | Builds and paints everything within 450 m before the ride may start |
| of that, `View.toil` → `build` | 1,630 | Tile meshes: buildings (`raise`), landmarks, parked cars, props, signals |
| of that, ground painting (`write`, `paintAll`, `Painter.steps`) | ~750 | Writing down what lies on each ground square, before a worker draws it |
| of that, sidewalks (`Slabs.make`) | ~780 | Marching the half-metre grid; `Pavement.at` under it |
| **`Pavement.at`** (`src/world/pavement.ts`) | **888 (592 in itself)** | The sidewalk under a point, a fresh object and arrays per call. **The same function was a quarter of the start a year of cycles ago ([research 9, finding 7](../research/09-performance-investigation.md#7-the-start)) and has never been touched** |
| The flat pictures of far **trees**: `fill`, `portrait`, `skeleton`, `shrunk`, `grow` in `src/render/leaves.ts` and `grow.ts` | ~1,000 | Whole trees drawn into pictures on the page's thread. Corrected 2026-12-28: this row first blamed the people in `crew.ts`, which has no such functions |
| First frames: `renderObject`, `getNodeBuilderState`, `_createBindings` | ~630 | Materials met for the first time; the cold-driver case is far worse ([BUG-42](bug-42-freezes-just-after-the-start.md)) |
| `Land` far ground and plain squares (`land`, `height`, `farLand`) | ~300 | Colouring far ground by testing corners against outlines |
| `openCity` (lane graph, heights, junctions) | 263 | Fine as it is |
| Traffic warm-up: `Traffic.fill`, then 90 steps of 1/30 s in `Game.begin` | not split out | Runs whole on the thread between the press and the first frame |

The press also waits for about 60 tile fetches (40 ms of latency each, over six connections on today's host-less setup); they overlap the work above but stretch the tail.

## Fixed when

On this machine quiet, or the reference machine once [CHORE-19](../chores/chore-19-name-the-machines.md) names one, measured by `npm run perf:load` and `node scripts/probes/player-start.ts`, San Francisco and New York:

- "Painting the road" takes at most 1.5 s, and no single block in it is over 200 ms.
- First pedal (straight into a ride, empty cache, 50 Mbit/s) within 5 s; [FRQ-25](../frq/frq-25-instant-start.md)'s own targets stay the goal beyond it.
- `npm run play:shots -- --tour` shows the same picture, and `npm run perf` is no worse: this bug is about when work happens, not what is drawn.

## Where to start

Each slice stands alone and is worth taking alone. Take the before and after numbers with the commands above, three times, machine load written beside each.

1. **`Pavement.at` and `Slabs.make`** (`rendering-engineer` agent, `src/world/pavement.ts`, `src/render/pavement.ts`): memoise or batch the per-point lookups, reuse arrays, or build sidewalk pieces in a worker ([RQ-2](../research/10-performance-open-questions.md#rq-2-bake-it-build-it-in-a-worker-or-leave-it) asked where; nobody answered). ~0.9 s at the start, and 321 MB of the ride's garbage besides ([BUG-19](bug-19-garbage-while-riding.md)).
2. **The cast off the start's path** ([BUG-49](bug-49-the-cast-downloads-before-the-first-pedal.md), `rendering-engineer` agent): ~1 s.
3. **Tile meshes faster or elsewhere** (`rendering-engineer` agent, `src/render/view.ts`, `src/render/buildings.ts`): `settle` may use bigger slices than `toil`'s 3 ms but still yields between steps; the mesh building itself could move to a worker or the pipeline (RQ-2 again). ~1.6 s.
4. **Traffic warm-up in slices or earlier** (`traffic-engineer` agent, `src/app/game.ts` `begin`): the 90 warm-up steps can run while the flight is still in the air, or a few per frame; the ride must still start with traffic that looks settled, and the same seed must give the same ride.
5. **Shaders ahead of first use**: [BUG-42](bug-42-freezes-just-after-the-start.md), separately owned.

## Not tested

A quiet machine, a visible window, WebGL 2, Saskatoon and Baku (both smaller; Saskatoon's stage was ~1.6 s before photoreal), a real network and host. The split of `settle` between its parts is from one profile; take it again before building against it.
