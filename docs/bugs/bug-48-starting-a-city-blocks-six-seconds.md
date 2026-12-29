# BUG-48: Starting a city does about six seconds of work on the page's thread

Status: open, more than half done in cycle 11: "Painting the road" went from about 6 s to 2.4 to 3.2 s and the target is 1.5 s, see [Cycle 11](#cycle-11-2026-12-28). Found by measurement on 2026-12-28 ([research 14](../research/14-the-start-after-photoreal.md)). Severity: high: it is most of the wait the player called unacceptable in [BUG-1](bug-1-slow-first-load.md). Owner: split below; the `performance-engineer` agent holds the total. Part of [FRQ-25](../frq/frq-25-instant-start.md), an instant start.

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

## Cycle 11, 2026-12-28

| Three runs each, in turns | San Francisco before | after | New York before | after |
|---|--:|--:|--:|--:|
| First pedal, s | 8.5 to 8.8 | **4.7 to 5.2** | 8.9 to 9.2 | **5.1 to 5.2** |
| "Painting the road", s | 5.6 to 5.8 | **2.4 to 2.8** | 6.2 to 6.3 | **3.1 to 3.2** |
| Longest block in it, ms | 84 | 122 | 119 | 190 |
| "First frame", s | 0.64 to 0.65 | **0.03 to 0.04** | 0.90 to 0.99 | **0.04 to 0.05** |
| Downloaded before the first pedal, MB | 32.9 | **19.8** | 29.6 | **16.4 to 18.4** |
| Longest wait between frames in the next 8 s, ms | 72 to 105 | 106 to 125 | 99 to 104 | 100 to 119 |

M1 Pro, busy (load 13 to 28), Chrome without a window, WebGPU, `high`, a new browser process and an empty cache for every run, straight into a ride, a 50 Mbit/s line that also holds back workers. Measured with a script of its own and not with `npm run perf:load`: that counts and slows only the page's fetches, and pictures are now fetched by a worker. By its count the old start was 23 MB where 33 MB went over the line.

What changed: sidewalks are worked out without garbage (the same corners, compared number by number in all four cities); far trees are drawn, and pictures opened, in a worker; tiles are asked for while the graphics card gets ready and built as they come; traffic warms up ten steps at a time, and `tests/start.test.ts` holds that to the same ride for the same seed; the start waits for houses within 300 m and ground within 350 m, where it waited for 450 m and for everything in sight.

**Targets:** no block over 200 ms: met. First pedal within 5 s: about met, up to 0.2 s over. "Painting the road" at most 1.5 s: **missed by 0.9 to 1.3 s in San Francisco and by 1.6 to 1.7 s in New York**. Riding no worse: **missed for the first seconds**. What is left out of the start is built then, so `npm run perf`, which reads from 1.5 s after the start, shows medians 1 to 3 ms higher at most places where the bike stands (the machine was too busy to say it closer). Once the building ends, about 3 s after a start, a second by second reading of both builds gives the same, about 10 ms on Valencia Street. Tiles held a frame 0 times.

**What is left.** The page's thread is busy for 94% of the stage, so only less work or other threads will help. From one profile of San Francisco, ms: writing down the ground 580, programs for the graphics card 360, cutting sidewalks 290, growing trees 290, houses 170. Trees need nothing from the city's files and could grow in the worker while those download; writing down the ground is the largest and could be done in `pipeline/`.
