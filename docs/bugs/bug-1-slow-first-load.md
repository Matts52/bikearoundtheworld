# BUG-1: The first loading screen is far too slow

Status: partly: the first screen is up in under a second since [cycle 9](../cycles/cycle-9-photoreal.md); the city behind it got slower there. Measured again 2026-12-28 in [research 14](../research/14-the-start-after-photoreal.md): first pedal 9.0 to 11.9 s, press to riding 10.8 to 19 s behind the world map; the causes are cut into [BUG-48](bug-48-starting-a-city-blocks-six-seconds.md) (six seconds of page-thread work), [BUG-49](bug-49-the-cast-downloads-before-the-first-pedal.md) (nine megabytes of cast) and [BUG-42](bug-42-freezes-just-after-the-start.md) (pipelines compiled in the first frames), with the plan in [FRQ-25](../frq/frq-25-instant-start.md). Before: open, reported by Matt, the player, 2026-12-26. Severity: high. **Matt's verdict: far too slow, and unacceptable.** **Partly better since the city loads in tiles ([larger map](../cycles/cycle-2-larger-map.md)): first pedal 4.5 s, from 6.1; longest block 0.6 s, from 1.8. Not fixed: the targets below are not met.** Timed again on 2026-12-27, title screen and Saskatoon included: see "Measured again" below. The lasting fix is [FRQ-25](../frq/frq-25-instant-start.md). The sections between describe the state before the city loaded in tiles.

## What happens

Open the game and a progress bar stands alone for about 6 seconds in San Francisco and 7.5 in Saskatoon. Then press "Ride the Wiggle" and wait again, about 3 seconds in the one press timed. That is about 9 seconds from opening the page to riding, on a fast laptop.

**Expected:** the title screen comes almost at once, and a ride starts soon after it is chosen.

## To reproduce

1. `npm run build`, then `npm run preview`, and open the address it prints. `npm run dev` is as slow.
2. Watch the bar until the title screen appears.
3. Press "Ride the Wiggle" and wait for the ride.

## Measured

Commit `b3a4c03`, Apple M1 Pro with 32 GB, headless Chrome, WebGPU, 1920 by 1080, empty cache, 50 Mbit/s with 40 ms latency. **The computer was busy (load 18 to 28 on 10 cores), so a quiet one may be faster.** Runs of the same thing differed by 11% at most.

| Seconds | San Francisco | Saskatoon | San Francisco, `npm run dev`, no line limit |
|---|--:|--:|--:|
| **Opening to title screen**, two runs | **5.9, 6.0** | **7.6, 7.3** | **6.6, 6.0** |
| Fetching the city | 0.8 | 1.0 | 0.1 |
| Raising the buildings | 1.1 | 0.5 | 1.3 |
| **Planting trees** | **2.1** | **3.8** | **2.3** |
| **Painting the road** | **1.3** | **1.4** | **1.6** |
| Pressing "Ride the Wiggle" to riding, one run | 3.0 | not measured | not measured |

`npm run perf:load`, five runs straight into a ride: first pedal after 6.7 s, page blocked for 5.2 s in all, longest block 2.0 s, 4.9 MB downloaded, 597 MB of script memory.

## Why

**It is work on the page, not the download.** With no line limit it is just as slow. The whole city is built on the page's only thread before the title screen may appear.

A profile of one start in `npm run dev`, 6.4 s sampled, points to:

| Where | Cost | What it does |
|---|--:|---|
| `spread` in `src/render/parks.ts` | 1.3 s | Scatters plants and rocks by trying random points over the box round each park area, and tests each against the outline. Most of "Planting trees" |
| `buildings` in `src/render/buildings.ts` | 0.9 s | Makes the walls of all 8,414 buildings, near or far |
| `settle` in `src/render/view.ts` | 1.2 s | Paints the ground and raises the sidewalks round the start |

The second wait comes from `begin` in `src/app/game.ts`: it runs `settle` again at the ride's own start, and fills the streets with traffic. How the 3 seconds divide was not profiled.

## Measured again, 2026-12-27

Commit `de14df6`, the same machine and line, still busy (load 6 to 36 over two sittings). Three runs each time, by `node scripts/probes/first-visit.ts`. From [research 9, finding 7](../research/09-performance-investigation.md#7-the-start).

| Seconds | San Francisco | Saskatoon | Target below |
|---|--:|--:|--:|
| **Opening to title screen** | **4.0 to 4.4** | **2.9 to 3.0** | 2 |
| The same on a second visit, nothing to download | 3.1 to 3.4 | 2.7 to 2.8 | |
| **Press to riding** | **1.7 to 2.3** | 0.1 to 0.3 | 1 |
| Longest block before the title screen | 0.57 to 0.62 | 0.48 to 0.50 | 0.2 |

**Still work on the page, not the download.** A second visit saves under a second. Where the time goes now, San Francisco, from a profile of one start:

| Where | Cost | What it does |
|---|--:|---|
| `View.settle` in `src/render/view.ts`, the bar's "Painting the road" | 1.7 to 2.1 s | Paints ground pictures round the start (0.65 s), builds sidewalk pieces (0.63 s) and tile meshes (0.38 s) |
| `Land`'s constructor in `src/render/land.ts`, "Laying out the streets" | 0.56 s | Colours the far ground by testing every corner of the whole map against every park and water outline |
| Downloading | 1.0 s | 4.45 MB of ground heights for the whole city |
| `openCity`, "Connecting the lanes" | 0.3 s | Reads the streets, unpacks heights, builds the lane graph |
| First frames | 0.3 to 0.4 s | Shaders built on first use |

Two functions are a quarter of all of it: `Pavement.at` (0.43 to 0.46 s) and `inside` (0.42 s). Of the old causes, `spread` is no longer among the first thirty functions, and building walls are down to 0.2 s.

The press is `begin` in `src/app/game.ts` running `settle` again at the ride's start. In Saskatoon the suggested ride starts where the title screen already looks, so there is little left to do.

## Why no check caught it

- **The budget allows it.** [The quality PRD](../prd/02-quality.md) gives 10 s to first pedal, so `perf:load` says "within". The player disagrees.
- **`perf:load` skips the title screen**, so it does not show the two waits a player gets, and it does not cover Saskatoon.
- **It has crept up.** [The sidewalks](../cycles/cycle-2-sidewalks.md) added about 1.3 s and were passed because the total was under 10.

## Done when

Targets are proposals; **Matt has not agreed the numbers.** Same machine and line as above, not busy, both cities:

- Title screen within 2 s of opening the page.
- Riding within 1 s of pressing Ride.
- No block over 200 ms while loading, so the bar keeps moving.
- The quality PRD has the agreed budgets, and `perf:load` measures the title screen, the press and both cities against them.
- Parks and streets look the same in `npm run play:shots`, and `npm run perf` is no worse.

## Where to start

Suggestions, not tried:

1. Make `spread` cheaper, or plant only the parks near the rider first.
2. Show the title screen before the city is finished, and build the rest behind it.
3. Prepare the suggested ride's start while the title screen is up.
4. Build by squares near the rider: [FRQ-9](../frq/frq-9-load-as-you-ride.md) and [ADR 0003](../adr/0003-load-the-city-in-tiles.md). The lasting answer, but it waits for FRQ-2. **Its part A, a smaller download, would not fix this bug.** Its parts 0 and C are the ones that bear on it.

## Not tested

A quiet computer, a base laptop, a visible window, WebGL 2, Safari, Firefox and a real network. A second visit was timed on 2026-12-27, on a local server that sends no caching rules; a real host may differ ([CHORE-21](../chores/chore-21-choose-a-host.md)).
