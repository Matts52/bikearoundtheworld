# ADR 0003: Load the city in tiles

Status: proposed, 2026-12-26. The technical scoping for [FRQ-9](../frq/frq-9-load-as-you-ride.md). Accepted when part A meets its gate. Builds on the loader of [FRQ-2](../frq/frq-2-richer-san-francisco.md). **Done with FRQ-2:** parks, bridges, street trees and sidewalks by tile, and the pack's hash in tile addresses (decision 7). **Not done:** holding a ride without touching its speed, and everything in parts A to C. The text below was written before that merge; its file names are the FRQ-2 branch's (`9cbcaa8`) unless they say `main`.

## What exists

`src/app/nearby.ts` keeps 256 m tiles open around the rider: asks to 950 m, four at a time, lets go at 1,250 m, tries again after a failure, and holds the ride unless everything within 160 m is there. `Solid.open` and `View.raise` build a tile, the second in slices of 3 ms a frame; `View.raze` frees it. `Land` already paints near ground in finer squares and shows plain colours beyond 1,500 m.

We extend this. We do not add a second loader or a tile library: [3D Tiles](../research/02-platform.md) would bring a format for finished meshes, while our models are made in the browser from small records.

## Decisions

| # | Decision | Why | Rejected |
|---|---|---|---|
| 1 | **Three rings.** Whole city: streets, records, search, coarse ground. Near: full ground, buildings, trees, parks. Far: plain blocks | Routing needs all streets; the eye needs the skyline; only the near ring needs detail | Streets by tile: routes would have to load the map to cross it |
| 2 | **Ground in the same 256 m tiles**, 2 m apart as now, with one extra row on each side for slopes | One grid, one loader, one set of rules | 512 m tiles: the same bytes in about a quarter of the files. Go back to this if the number of requests hurts |
| 3 | **Coarse ground for the whole city, 16 m apart** | Exactly the spacing `Land` uses for squares over 640 m away, so far ground looks the same | 8 m: 0.63 MB against 0.19, and still wrong on slopes |
| 4 | **Street heights in the pack**, every 5 m along each street, taken from the 2 m ground. The router uses only these | A route's climb cannot depend on what has loaded | Routing on coarse ground: see the errors below |
| 5 | **The simulation reads only full ground**, and the ride holds until it is there | Same seed and inputs, same ride | Falling back to coarse ground under the bike |
| 6 | **Holding freezes the ride and changes nothing in it** | Now it sets the speed to 0, so a slow line alters the ride | |
| 7 | **Tile addresses carry the pack's hash** | They are fixed names today: after a rebuild, a browser could join old cached tiles to new streets | Asking the server about every tile, every time |
| 8 | **Far blocks are one box a building**, in 1,024 m squares, made from the same footprints and heights | 53,202 buildings in 0.41 MB. True size, no invented fronts | Keeping full buildings to the horizon: that is the memory we just saved |

### Measured, from the FRQ-2 pack (`5e9c5f5781e1`)

Compressed sizes. Bytes only, so the busy machine does not matter.

| Ground | Whole map | Within 450 m | Within 950 m |
|---|--:|--:|--:|
| Today: one file | 4.45 MB | | |
| 256 m tiles | 4.80 MB, 640 files | 0.13 to 0.17 MB | 0.42 to 0.54 MB, 53 to 60 files |
| 512 m tiles | 4.55 MB, 189 files | 0.14 to 0.23 MB | 0.49 to 0.54 MB, 16 to 20 files |

Five places from the Mission to Ocean Beach. Buildings, trees and signs within 950 m of the same places: 0.35 to 0.80 MB.

| Coarse ground | Size | Slope error over 25 m on streets, 95th / 99th percentile |
|---|--:|--:|
| 8 m | 0.63 MB | 0.3 / 1.1 points |
| 16 m | 0.19 MB | 1.8 / 3.8 points |
| 32 m | 0.05 MB | 3.7 / 7.0 points |

[ADR 0001](0001-platform-and-architecture.md) allows 1 point, so none of them is fit for routing or riding. Street heights for all 547 km come to 0.11 MB.

### What the start would weigh (estimate)

| | Now | After part A |
|---|--:|--:|
| Code | 0.35 MB | 0.35 MB |
| Streets, records and search | 0.91 MB | 0.91 MB |
| Ground | 4.45 MB | 0.30 MB coarse and street heights, 0.14 MB near |
| Hills beyond the map | 0.13 MB | 0.13 MB |
| Buildings, trees and signs before the first pedal | 0.25 MB | 0.25 MB |
| **Before the first pedal** | **6.1 MB** | **2.1 MB** |

"Now" is less than the 6.4 MB in FRQ-9 because that run went on for 3 s after the first picture. Parks are in neither column; their trees add about 0.02 MB on the whole of `main`'s map.

**While riding:** about 8 new tiles every 256 m, some 190 KB. At the 11.4 m/s the motor and a hard push reach, that is under 0.1 Mbit/s, with 790 m, or over a minute, between asking for a tile and needing it. So the line's speed is not the risk; the work to build each tile is.

**A map of 120 square km**, about the whole city: ground alone would be about 17 MB in one file. In tiles, the start would be about 6 MB in all, most of it streets and search. Scaled by area, not measured.

## Changes

| Where | Change | Part |
|---|---|---|
| `src/world/pack.ts` | New `PACK_VERSION`. `main` and the FRQ-2 branch both say 5 for different formats, so the merge needs a new number too | 0 |
| `src/app/game.ts`, `src/app/nearby.ts` | Pack hash in tile addresses; hold without touching speed | 0 |
| `main`: `src/render/parks.ts`, `parkland.ts`, `trees.ts`, `src/world/standing.ts`, `paint.ts` | Take one tile's things in place of the whole city's; give them back in `raze`. Same for the sidewalk and street tree work now on other branches | 0 |
| `pipeline/build.ts` | Put the ground's corner on the tile grid (it starts at -7381, -2642). Write ground tiles, coarse ground, street heights. **Every height is sampled again, so the `fidelity-check` skill must run** | A |
| `src/world/ground.ts` | Full tiles where open, coarse elsewhere; `full(p)` says which. `height`, `grade` and `normal` keep their shape, so about 20 callers do not change | A |
| `src/route/router.ts`, `gpx.ts`, `src/ui/scout.ts` | Use street heights. Both ends and bridges as now | A |
| `src/render/view.ts`, `land.ts` | Build a tile only when full ground lies under all of it; paint ground again when its heights arrive | A |
| `pipeline/build.ts`, new `src/render/skyline.ts` | Write and draw far blocks; hide those whose near tile is up, in the same frame | B |
| `src/ui/main.ts`, `src/render/land.ts` | Fetch search and shop records after the first picture; make far plain ground in steps | C |

Layers stay as they are: `app` fetches, `world` holds, `render` draws. `geo`, `world`, `sim` and `route` still never fetch or read a clock.

## Risks

| Risk | What we do |
|---|---|
| Buildings near a tile's edge reach up to 160 m into the next, and stand on its ground | Ask for ground first and one tile further out. Raise a tile only when the ground under all its walls is full |
| Results depend on the order tiles arrive | Tests open the same tiles in several orders and compare walls, parked cars and heights, as FRQ-2 does for walls |
| Cracks where full and coarse ground meet | `Land` already hangs a skirt round each square. Look at it on a hill at 640 m |
| Street heights follow the middle of a street, while a route runs at its side and cuts through junctions | The gate on climb and steepness in part A. If it fails, store heights along the riding line |
| Hitches when a tile is built or its pictures reach the graphics card | Keep the 3 ms slices; measure the worst frame, not the median. Move reading and mesh making to a worker only if that fails: it is a larger change |
| Unpacking ground on the page's only thread | Compressed files are unpacked by the browser. Measure before doing more |
| Far blocks flash as near ones replace them | Swap in one frame; compare from three hilltops in daylight and fog |
| A host that does not keep many small files well | Not known: no host has been chosen |

## Order and gates

0. **FRQ-2's loader merges**, with parks by tile. Gate: `npm run perf` no worse than `main` beside Buena Vista and in the Panhandle, and pictures of six parks unchanged.
1. **A, ground.** Try the format first: one hill, one bridge, tiles opened in two orders. Gate: at most 3 MB before the first pedal; every route in the route tests keeps its climb to within 1 m and its steepest part to within 1 point; `fidelity-check` skill passed.
2. **B, far city.** Gate: at most 0.5 MB, fetched after the first pedal, and at most 1 ms a frame.
3. **C, start.** Profile first. The one run we have blamed "Laying out the streets" for 1.1 s, probably the plain ground made for the whole map at once. That was on a busy machine.

B does not need A, so they can swap if the player minds the missing skyline more than the wait.

Every part ends with the `perf-check` skill, old and new in turns, and a ride across the map with downloads instant, slowed to 5 Mbit/s, and failing one time in five. Load time and download size need a script of their own; one is being written on the `create-performance-engineer-a2c50f06` branch, and the numbers here came from it.

## Not measured

Load time on a quiet machine or a real network; graphics memory; WebGL 2 loading; Safari, Firefox and Windows; any of the proposals running. Sizes of the new files are from the real pack; the start's total is a sum of them.

## Open

- Riding without a connection: the browser could keep tiles for a chosen area. Not in this scope.
- Whether walks, park shapes and search records (about half of `streets.json`) should move into tiles later. It saves up to 0.4 MB at the start, but the map screen draws parks everywhere and search needs every place.
