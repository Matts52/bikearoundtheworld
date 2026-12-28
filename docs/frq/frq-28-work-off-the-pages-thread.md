# FRQ-28: Work off the page's thread

Status: partly in [cycle 9](../cycles/cycle-9-photoreal.md): ground, the world map and picture files; measured, a worker for tiles gains nothing before FRQ-29. Before: requested, 2026-12-27, as part of [FRQ-24](frq-24-world-class-speed.md). Requirements: RIDE-1, CITY-1. Evidence: [research 9, findings 3 and 7](../research/09-performance-investigation.md#3-the-frames-that-stall). Lead: `architect` agent. **Waits for the decision record from [RQ-2](../research/10-performance-open-questions.md#rq-2-bake-it-build-it-in-a-worker-or-leave-it).**

## Request

The page's thread draws and listens to the rider. Everything else happens somewhere that cannot make it late.

## Today

There is no worker anywhere in `src`. On the one thread that also draws every frame and reads every key:

| Work | Cost | When |
|---|--:|---|
| Opening the city: reading, unpacking, lane graph, router, search list | 0.6 to 0.9 s | Before the title screen |
| Colouring far ground, painting near ground, building sidewalks and tile meshes | 2.4 to 2.7 s | Before the title screen, and 0.14 to 0.32 s again at each ride's start |
| One ground picture | 10 to 21 ms | 9.5 times a second while riding |
| Sidewalk pieces | up to 2.8 ms a frame | As the rider moves |
| A step of tile meshes | up to 9.8 ms | As tiles arrive |
| A route across the map | 13 to 61 ms | Each time one is asked for |
| A step of traffic and people | 0.4 ms, worst 2.4 | Every frame |

`geo`, `world`, `sim` and `route` use no clock, no chance and nothing of the page, so they can run in a worker unchanged.

## Scope

In the shape RQ-2 chooses. Some of this may be baked by the pipeline and never run on the player's machine at all; that is the better answer wherever the bytes allow.

| Part | What moves | Size |
|---|---|---|
| **A. Tiles** | A worker fetches a tile, reads it and builds the arrays for its buildings, sidewalks and parked cars. The page receives arrays ready for the graphics card and only hands them over | Large |
| **B. Opening the city** | Reading, unpacking and the lane graph happen off the thread while the title screen is up ([FRQ-25](frq-25-instant-start.md)) | Medium |
| **C. Routes** | The planner asks a worker. It never freezes, however large the map | Small |
| **D. Ground pictures** | Only if [RQ-3](../research/10-performance-open-questions.md#rq-3-what-should-the-ground-be-made-of) keeps pictures | Medium |
| **E. The simulation** | Only if [RQ-7](../research/10-performance-open-questions.md#rq-7-can-the-simulation-run-without-making-garbage-and-off-the-pages-thread) says yes | Large |

## Watch out

- **Late is not empty.** A tile, a sidewalk or a route that has not come back is `unknown`. It must never look like calm, open ground, and nothing the bike can touch may depend on it having arrived.
- **The same seed gives the same ride**, whatever order the workers answer in. A test rides once with a worker answering at once, once slowly and once failing, and ends in the same place with the same totals, as `tests/nearby.test.ts` does for downloads.
- **Hand over, do not copy.** Arrays are transferred. A city held twice, once on each thread, would double script memory: say what each thread holds.
- **A worker that fails must be heard.** Its errors reach the page and the player, not a silent gap.
- **It must still run with no worker**: the same code on the page's thread, for tests in Node, for `npm run dev`, and for a browser that refuses.
- **Layers.** A worker is `app` code that calls `world`, `route` or `sim`; `render` receives arrays. `scripts/check-layers.mjs` must still pass, and must learn about worker files.
- **Sharing memory between threads needs special headers from the host** ([CHORE-21](../chores/chore-21-choose-a-host.md)). Do not depend on it before the host is chosen.

## Done when

- On a crossing of the map at 45 m/s, the browser reports no block over 50 ms after the title screen, and tile, sidewalk and ground work on the page's thread is under 1 ms at the 99th percentile.
- `npm run perf:tiles` still shows `framesHeldForTiles` 0, at 50 and at 5 Mbit/s.
- The test above passes: instant, slow and failing workers give the same ride.
- Script memory, with arrays, is no higher than before.
- `npm run check` passes, with workers covered by tests that run in Node.

## Not tested

Nothing is built. How long it takes to hand a tile's arrays from a worker to the page was not measured. Safari's and Firefox's workers, and painting in a worker on either, were not tried.
