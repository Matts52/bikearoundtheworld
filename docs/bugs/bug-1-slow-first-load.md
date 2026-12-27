# BUG-1: The first loading screen is far too slow

Status: open, reported by Matt, the player, 2026-12-26. Severity: high. **Matt's verdict: far too slow, and unacceptable.** **Partly better since the city loads in tiles ([larger map](../cycles/cycle-2-larger-map.md)): first pedal 4.5 s, from 6.1; longest block 0.6 s, from 1.8. Not fixed: the targets below are not met, and the title screen and Saskatoon were not timed again.** The rest of this page describes the state before that.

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

A quiet computer, a base laptop, a visible window, WebGL 2, Safari, Firefox, a real network, and a second visit with a warm cache.
