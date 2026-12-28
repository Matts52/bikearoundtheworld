# Research 14: The start, measured again after the photoreal cycle

2026-12-28. Commit `cc9c5ec`, packs `sf-wiggle 7ddc029ff73e` and `new-york 83e55da6b38c`, three.js 0.188, Chrome via Playwright, WebGPU, 1920 by 1080, headless, M1 Pro with 32 GB. **The machine carried other work throughout (load 5 to 18 on 10 cores): counts and bytes are firm, times are for comparing with each other.** [CHORE-29](../chores/chore-29-measure-on-a-quiet-machine.md) still owes the quiet numbers.

The player asked again for world-class performance, the start first. [Research 9](09-performance-investigation.md) measured the start before [the photoreal cycle](../cycles/cycle-9-photoreal.md) rebuilt the look, the menu and the assets; this record measures what the player gets now, and names what stands in the way. It changes no game code. One probe was added: `scripts/probes/player-start.ts`, the world-map path.

## In short

| | Finding | Number | Task |
|--:|---|---|---|
| 1 | The world map is up almost at once; the ride is not | Map in 0.3 to 0.5 s; press to riding 10.8 to 19 s | [FRQ-25](../frq/frq-25-instant-start.md) |
| 2 | First pedal straight into a ride is at the old budget and far from the proposed one | 9.0 to 11.9 s (middle 10.5) in San Francisco, 8.5 to 11.2 in New York | [BUG-1](../bugs/bug-1-slow-first-load.md) |
| 3 | **"Painting the road" tripled in the photoreal cycle**: about six seconds of page-thread work per start | 6.2 s (was 1.8 to 2.1) | [BUG-48](../bugs/bug-48-starting-a-city-blocks-six-seconds.md) |
| 4 | **The first frames of a cold browser block about 3.5 s**: pipelines compile on first draw and nothing compiles ahead | 3.47 to 3.49 s first run, 0.65 to 0.81 warm | [BUG-42](../bugs/bug-42-freezes-just-after-the-start.md) |
| 5 | **The download before the first pedal quadrupled**, and about 9 MB of it is the cast, the same in every city | 24.3 MB in San Francisco, 20.9 in New York (was 6.5) | [BUG-49](../bugs/bug-49-the-cast-downloads-before-the-first-pedal.md), [FRQ-29](../frq/frq-29-a-binary-city-pack.md) |
| 6 | `Pavement.at` is still the hottest single function of the start, untouched since research 9 named it | 0.9 s of 5.9 busy | [BUG-48](../bugs/bug-48-starting-a-city-blocks-six-seconds.md) slice 1 |
| 7 | The idle prefetch behind the world map warms the city but not the cast or the tiles, so it saves little | Press after 6 s idle: 12.4 s against 12.8 to riding | [BUG-49](../bugs/bug-49-the-cast-downloads-before-the-first-pedal.md), [FRQ-25](../frq/frq-25-instant-start.md) part B |
| 8 | Riding is unchanged in shape: the renderer is nearly all of a frame, and the garbage is as it was | 73.6% of busy; 101 MB a second | [FRQ-26](../frq/frq-26-a-lighter-scene.md), [BUG-19](../bugs/bug-19-garbage-while-riding.md) |
| 9 | New York's streets draw more than the budget allows and single frames top 100 ms | script median 14 to 14.6 ms, 1,080 to 1,108 draws, 8.5 to 9 M triangles | [FRQ-26](../frq/frq-26-a-lighter-scene.md), [FRQ-27](../frq/frq-27-detail-by-distance.md), [BUG-46](../bugs/bug-46-memory-over-budget.md) |
| 10 | No gate caught any of this | Creep found by hand, twice now | [CHORE-30](../chores/chore-30-a-gate-on-the-start.md) |

## 1. The start the player gets

`node scripts/probes/player-start.ts`, San Francisco, empty cache each run, 50 Mbit/s with 40 ms each way. Two presses: the moment the map is up, and after six idle seconds, when the quiet prefetch (`soon` in `src/ui/main.ts`) has fetched the game's code and the chosen city's first files. Load 8 to 15; the slowest row landed on a load spike.

| Press | Map up, s | Press to loading done, s | Press to riding, s | Longest block, ms | MB in all | Requests |
|---|--:|--:|--:|--:|--:|--:|
| At once | 0.29, 0.47 | 5.4, 11.9 | 12.8, 19.0 | 584 to 868 | 23.9 | 64 |
| After 6 s idle | 0.27, 0.28 | 4.2, 4.3 | 10.8, 12.4 | 345 to 368 | 23.9 | 69 to 73 |

- **The world map did its job**: first picture in under half a second, 0.05 MB measured to it (worker fetches of the earth's pictures may come after it is first shown).
- **"Press to riding" contains the arrival flight**, which is partly deliberate theatre (about 3 s) meant to cover the loading; it does not cover 10 to 12.
- **The prefetch saves about two of twelve seconds.** It warms `play.js` and five city files (about 7 MB) but neither the cast (9 MB) nor the start's roughly 60 tiles, and it cannot warm the driver's pipelines.

## 2. Straight into a ride

`npm run perf:load` (`?ride=wiggle`, no world map, no flight), two runs per city in one browser process, empty cache each:

| Seconds in each stage | San Francisco | New York |
|---|--:|--:|
| Page and code | 0.11 | 0.11 |
| Fetching the game | 0.18 | 0.18 |
| Fetching the city | 1.13 | 0.53 |
| Connecting the lanes | 0.40 | 0.34 |
| Laying out the streets | 0.16 | 0.10 |
| Mixing the paint, bridges, lights | 0.18 | 0.52 |
| **Painting the road** | **6.2 to 6.3** | **5.9** |
| **First frame, first run of the process** | **3.47** | **3.49** |
| First frame, second run | 0.65 | 0.81 |
| **First pedal, in all** | **11.9, then 9.0** | **11.2, then 8.5** |

Longest block: 3,458 ms on the first run (the first frames), 649 on the second. Research 9's same table read 4.5 s to the first pedal with "Painting the road" at 1.8 to 2.1: the stage tripled while the machine moved from "busy" to "half-busy". Script memory just after loading: 87 to 123 MB, down from 597.

## 3. Where the six seconds go

One profiled start (`node scripts/probes/profile.ts --dist artifacts/dist-profile`, local server, no line limit): 5,895 ms busy of 6,472 sampled; the full split and the task for each slice are in [BUG-48](../bugs/bug-48-starting-a-city-blocks-six-seconds.md). In short: `View.settle` 2.6 s (tile meshes 1.6, ground-painting commands 0.75, sidewalks under it), the cast's sprite sheets about 1.0 s (`crew.ts`), first renders 0.6 s, far-ground colouring 0.3 s, `openCity` 0.26 s. `Pavement.at` alone: 592 ms in itself, 888 with its callees — finding 7 of research 9, still standing. The traffic warm-up (90 steps in `Game.begin`) was not split out and should be timed by whoever takes it.

## 4. What downloads before the first pedal

24.3 MB in San Francisco (95 requests), 20.9 in New York. The top of the table, MB as sent:

| File | SF | NY | What |
|---|--:|--:|---|
| `<city>/ground.bin` | 4.57 | 1.62 | Heights for the whole city ([FRQ-29](../frq/frq-29-a-binary-city-pack.md) part B would make this ~0.1 at the start) |
| `stock/people/people.bin` | 4.37 | 4.37 | **The cast: the same bytes in every city** ([BUG-49](../bugs/bug-49-the-cast-downloads-before-the-first-pedal.md)) |
| `stock/vehicles/models.bin` | 2.33 | 2.33 | Cast |
| `<city>/overview.bin` + `above-*.avif` | 2.2 | 2.6 | The city from above; fetched early for the flight, raced with a 6 s timeout |
| `<city>/streets.json` | 1.50 | 0.98 | Already compressed in the pack |
| `stock/props/*`, `letters`, `trees` sheets | ~3.6 | ~3.6 | Cast and street things |
| `stock/people`, `vehicles` skins (~20 files) | ~3.0 | ~3.0 | Cast |
| `assets/play-*.js` | 0.46 | 0.46 | The game and three.js, gzip; 1.47 MB plain |
| ~60 `tiles/*.json` | ~1.3 | ~0.8 | The start's tiles, a request each |

The cast (people, vehicles, props, letters, trees) is about 9 to 11 MB of it and city-independent. The code before the world map (`index.js` + css) is 27 KB gzip: part E of FRQ-25 is done and holding.

## 5. Riding, for the record

- `npm run perf`, San Francisco (load 8): script median 9.2 to 12.2 ms, p99 29 to 33, worst 31 to 35; 745 to 904 draws, 5.0 to 6.0 M triangles. New York (load 18, inflated): script median 14 to 14.6 ms, worst 102 to 117; 1,080 to 1,108 draws, 8.5 to 9.0 M triangles. The counts match cycle 9's; New York is over the proposed draw and triangle budgets roughly fourfold.
- The riding profile: `_renderObjectDirect` 73.6% of busy time; `updateBefore` of the node materials under it. The shape of [research 9, finding 1](09-performance-investigation.md#1-a-frame-is-nearly-all-renderer) holds after the rewrite of the materials.
- Garbage: **3,037 MB in 30 s, 101 MB a second** — [BUG-19](../bugs/bug-19-garbage-while-riding.md)'s number, unchanged. The biggest makers are also unchanged: `Pavement.at` 233 MB, `Slabs.make` 168, three.js render-list bookkeeping ~200, `Land.update`'s re-listing 99, `Math.hypot` 90.

## What was not measured

A quiet machine (every number above shares the laptop with other sessions); a visible window; the graphics card's time and true memory; WebGL 2; Saskatoon and Baku; a real host with real caching (the local server sends no cache headers, so second visits were not timed — [FRQ-25](../frq/frq-25-instant-start.md) part D and [CHORE-21](../chores/chore-21-choose-a-host.md) stand); a cold driver after a reboot; phones, Safari, Firefox, Windows. The six-second split is one profile. Whether the earth worker's fetches are counted in "MB to map" was not verified.

## To take the numbers again

`npm run build`, then: `npm run perf:load` (and `-- --city new-york`); `node scripts/probes/player-start.ts`; `npx vite build --minify false --outDir artifacts/dist-profile` and `node scripts/probes/profile.ts --dist artifacts/dist-profile`; `npm run perf`. Write the machine's load beside every time (`uptime`). Results land in `artifacts/perf/`.
