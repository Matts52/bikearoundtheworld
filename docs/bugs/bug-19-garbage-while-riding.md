# BUG-19: Riding makes 102 MB of garbage a second

Status: better in [cycle 9](../cycles/cycle-9-photoreal.md): a traffic step makes half to a quarter of the garbage; the whole frame not re-measured. Before: open, found by measurement 2026-12-27 ([research 9, finding 4](../research/09-performance-investigation.md#4-garbage)). Severity: medium. Owner: one slice per owner, below. Size: medium, in slices. Part of [FRQ-24](../frq/frq-24-world-class-speed.md).

## What happens

In 30 seconds of the pilot riding the Wiggle the game made 3,065 MB of memory that was thrown away at once. Script memory climbs 200 MB and falls again every ten to twenty seconds. Each fall is a pause the game does not choose the moment of.

**Expected:** a game that holds its frame makes almost nothing while it runs: objects are made once and used again.

## To reproduce

`node scripts/probes/profile.ts --dist artifacts/dist-profile`. Its third table lists memory made by function. `node scripts/probes/callers.mjs` on the profile it writes says who called each.

## Where it comes from

MB in 30 seconds. Line numbers are the unminified build's, so functions are named by what they are.

| Slice | Owner | Made by | MB | Suggestion, not tried |
|---|---|---|--:|---|
| **1. Geometry questions** | `geospatial-engineer` agent | `Pavement.at`, `Pavement.back` in `src/world/pavement.ts` | 372 | Answer into an object the caller owns; keep no lists per call |
| | | `Line.nearest`, `Line.place` in `src/geo` | 265 | The same: a second form that fills a given point |
| | | `Math.hypot` across the code | 120 | `Math.sqrt(x * x + y * y)`; `hypot` is slow and allocates in this browser |
| **2. Simulation** | `traffic-engineer` agent | `People.move` and `People.blocked` in `src/sim/people.ts` | 242 | With [BUG-23](bug-23-uneven-simulation-steps.md) and [RQ-7](../research/10-performance-open-questions.md#rq-7-can-the-simulation-run-without-making-garbage-and-off-the-pages-thread) |
| | | `Traffic` in `src/sim/traffic.ts`: 28 MB in one named entry, the rest in small ones | 28 and more | Numbers for keys, lists kept between steps |
| **3. Drawing** | `rendering-engineer` agent | `Slabs.make` in `src/render/pavement.ts` | 168 | Arrays of the right size, not lists that grow |
| | | `Land.update` in `src/render/land.ts` | 168 | Walk the tree only when the rider has crossed into another smallest square |
| | | `Signals.update` in `src/render/things.ts` | 105 | Write a lamp only when its light changes |
| | | `Walkers.update` and the colours it reads | 106 | [BUG-20](bug-20-people-on-foot-cost.md) |
| | | Building walls (`quad`), `View.cull`, `Movers.update` | 84 | Typed arrays; test tiles, not every object |
| **4. Screen** | `gameplay-engineer` agent | The small map (`drawMap` in `src/ui/hud.ts`): 26 MB. Labels and saved moments in `src/app/game.ts` were seen in the code, not in the table | 26 and more | Redraw the map when the rider has moved a dot, not every fourth frame |
| **5. The renderer itself** | `rendering-engineer` agent | three.js: `needsRenderUpdate`, its sort, its per-object update, `project` | 396 | Falls with the number of objects: [FRQ-26](../frq/frq-26-a-lighter-scene.md) |
| Lists growing (`push`), text matching (`exec`, `split`) | all | Spread through the above | 229 | Found by `callers.mjs` |

The test pilot was riding, and its own steering made 39 MB; a player's hands make none. The rest, about 700 MB, is in entries under 40 MB each that the table does not name.

## Done when

- Slices 1 to 4 done: under 30 MB a second on the same ride.
- With FRQ-26: under 5 MB a second, the budget [FRQ-24](../frq/frq-24-world-class-speed.md) proposes.
- The same seed gives the same ride: `npm run check` passes with no test changed. `npm run traffic:report` prints the same counts before and after slice 2.
- Script time per frame is no worse, three runs each, in turns.

## Watch out

- **An answer kept in a shared object is a trap**: two callers, one object. Give each caller its own, or return numbers.
- **Do not change what is computed.** `geo`, `world`, `sim` and `route` must give the same bits.
- **One owner per file.** Slices 1 and 3 both reach `Pavement`: do slice 1 first.

## Not tested

Heavy traffic, Saskatoon, WebGL 2. How long a large collection pauses the game was not measured: the profile shows 188 ms of collecting in 30 s, not when.
