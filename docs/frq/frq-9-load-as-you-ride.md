# FRQ-9: Load the city as you ride

Status: requested, 2026-12-26. Requirements: RIDE-1, CITY-1, CITY-3. Budget: [the quality PRD](../prd/02-quality.md). Technical scoping: [ADR 0003](../adr/0003-load-the-city-in-tiles.md), proposed.

## Request

Load assets only as the player moves about the world, so that the program as a whole has less to load.

## Today

There are no model or picture files to put off: shapes and textures are made by code in the browser. What loads is the code and the city pack, and what costs time and memory is building the scene from it.

Two versions matter. `main` loads and builds the whole city before the first pedal stroke. The branch for [FRQ-2](frq-2-richer-san-francisco.md) (`pick-up-frq2-complete-986fdcce`, commit `9cbcaa8`, not merged or pushed yet) covers a map seven times larger and already loads buildings, street trees and shop signs in 256 m squares.

| One start with an empty cache | `main` (`2198750`) | FRQ-2 branch |
|---|--:|--:|
| Map | 4.7 square km | 32 square km |
| Downloaded, up to 3 s after the first picture | 4.9 MB | 6.4 MB |
| of that, ground heights | 3.3 MB | 4.4 MB |
| of that, squares near the rider | none | 0.6 MB, 43 files |
| Script memory just after | 582 MB | 83 MB |
| Time the page was blocked | 5.2 s | 2.4 s |

One run each, WebGPU, high picture, hidden window, M1 Pro. Sizes barely change between runs. **The blocked times do:** the machine was very busy, so they only hint at the order of things.

What this says:

1. **Loading by squares works.** Memory fell to a seventh on a map seven times the size.
2. **Ground is now the largest download**, 69% of it, and all of it comes at the start, including hills the player may never see.
3. **The far city is missing.** Buildings load to 950 m and nothing stands beyond. From above the roofs, `main` shows them to the edge of its map; the branch shows bare green ground.
4. **Parks do not load by squares yet.** FRQ-8's trees and park things were merged into `main` after the branch last took it in.

## Scope

In order. Each part ships alone, after FRQ-2's loader is merged.

| Part | What the player gets | Size |
|---|---|---|
| **0. One loader for everything** | Parks, and whatever else was built for the whole city at once, come and go with their square | Medium |
| **A. Ground as you ride** | A start of about 2 MB in place of 6.4 | Medium |
| **B. The far city** | Simple blocks beyond the near squares, so a hilltop view is a city | Medium |
| **C. A quicker start** | Things not needed for the first pedal stroke come after it | Small |

Sizes are guesses. The streets, their stress levels and the search list still load whole: a route may cross the entire map.

**Not asked for here:** a larger map (FRQ-2 part B), a second city (FRQ-1), riding with no connection.

## Watch out

- **Slow lines must not change the ride.** Nothing the bike can touch, and no slope it rides on, may depend on what has arrived. If a square is late, the ride waits and says why.
- **Routes must not change either.** Climb and stress are the same whether or not the ground there has loaded.
- **Missing is not empty.** A square that failed to load must never look like open, calm ground.
- **No stutter for the saving.** Building a square mid-ride can cost frames; the budget is for the worst ones too.
- **Offline.** Today a ride goes on if the connection drops. With squares it stops at the edge of what has loaded.

## Done when

Measured on the FRQ-2 map, on a named machine that is not busy:

- The first pedal stroke needs at most 3 MB, and comes within 10 s at 50 Mbit/s.
- Making the map larger adds only streets, search and coarse ground to the start: a test holds the size per square km.
- A ride across the whole map at the electric bike's top pedalled speed never waits for a square at 5 Mbit/s.
- Frame budget holds on that ride, on WebGPU and WebGL 2: 16.7 ms median, 33 ms at the 99th percentile.
- Memory shows no growth trend over 30 minutes that cross the map and come back.
- The same ride with instant, slow and failing downloads ends in the same place with the same totals. A test proves it.
- From three hilltops, pictures show a city to the horizon, and the player sees nothing pop into place near the street.

## Questions for the player

- What bothers you most: the wait at the start, the size of the download, or stutter and memory while riding? This scoping assumes the wait and the download.
- Should the game keep going without a connection? If so, a "keep this area" choice is a request of its own.
