# FRQ-25: An instant start

Status: the first screen is instant since [cycle 9](../cycles/cycle-9-photoreal.md). The ride behind it starts in about 5 s since cycle 11, where it took about 9 ([BUG-48](../bugs/bug-48-starting-a-city-blocks-six-seconds.md#cycle-11-2026-12-28)); parts C, G and H are mostly built, B is begun, D and I are open. The table below is from before that, [research 14](../research/14-the-start-after-photoreal.md). Before: requested, 2026-12-27, as part of [FRQ-24](frq-24-world-class-speed.md). Requirement: RIDE-1. Evidence: [research 9, finding 7](../research/09-performance-investigation.md#7-the-start), then research 14. Closes [BUG-1](../bugs/bug-1-slow-first-load.md) and is part C of [FRQ-9](frq-9-load-as-you-ride.md). Lead: `gameplay-engineer` agent.

## Request

The first screen at once, and a ride soon after a city is chosen. On a second visit, sooner still.

## Today (2026-12-28, commit `cc9c5ec`; details and caveats in research 14)

| Seconds, San Francisco | Measured | Proposed target |
|---|--:|--:|
| Opening to the world map | 0.3 to 0.5 | 1.0 first visit, 0.5 second |
| Press to riding, the arrival flight included | 10.8 to 19.0 | about 3, the flight's own length |
| First pedal straight into a ride (`perf:load`) | 9.0 to 11.9 | |
| Longest block after the press | 345 to 3,458 ms | 50 ms |
| Downloaded before the world map | 0.05 MB measured | 1 MB |
| Downloaded before the first pedal | 24.3 MB (New York 20.9) | 3 MB |

The press is three waits in a row: about six seconds of page-thread work building the start ([BUG-48](../bugs/bug-48-starting-a-city-blocks-six-seconds.md)), the cast's nine megabytes and sheets ([BUG-49](../bugs/bug-49-the-cast-downloads-before-the-first-pedal.md)), and up to 3.5 s of pipeline compilation in the first frames of a cold browser ([BUG-42](../bugs/bug-42-freezes-just-after-the-start.md)). The arrival flight covers about three seconds of it by design; it cannot cover twelve.

## Scope

Parts ship alone. A, E and F landed with cycle 9's world map; the rest are open, and the three bugs above are the sharpest pieces cut out of C, G and H so one agent each can take them now.

| Part | What changes | Where | Owner | State |
|---|---|---|---|---|
| **A. Title first** | The first screen is plain page content, before any city work | `index.html`, `src/ui/main.ts` | `gameplay-engineer` agent | **Done in cycle 9**: the world map, 27 KB of code, up in half a second |
| **B. Get ready while the first screen is up** | What the press will need is fetched and built behind the map: today's `soon` prefetch covers the code and five city files, not the cast, the start's tiles or the sheets and pipelines built from them. Extend it, idle-slice by idle-slice, until a press two seconds after the map is mostly a flight | `src/ui/main.ts`, `src/ui/world/map.ts`, `src/app/game.ts` | `gameplay-engineer` agent | Open; measured in research 14, finding 7 |
| **C. Do less before the first picture** | Only what the first picture needs is built before the ride; the rest in slices behind it. The concrete slices with numbers are [BUG-48](../bugs/bug-48-starting-a-city-blocks-six-seconds.md) | `src/render`, `src/world/pavement.ts`, `src/app/game.ts` | `rendering-engineer` agent leads | Open; the six seconds are attributed |
| **D. A second visit starts from the device** | Every pack and stock file's address carries a content hash, so the browser keeps it for a year and asks nothing; a service worker keeps the code. Blocked on no host being chosen ([CHORE-21](../chores/chore-21-choose-a-host.md)) | `vite.config.ts`, `src/app/game.ts`, a worker file | `architect` agent | Open; the local server hides the cost today |
| **E. Less code before the title** | The map's code split from the game's; three.js comes later | `vite.config.ts`, `src/ui` | `gameplay-engineer` agent | **Done in cycle 9** |
| **F. Fetch sooner** | The first files asked for with the page, not after the script | `index.html`, `src/ui/main.ts` | `gameplay-engineer` agent | Done enough: the map needs almost nothing; the press prefetch is part B |
| **G. Pipelines ahead of first use** | Shaders and pipelines compiled behind the loading bar, not in the first frames | `src/render/view.ts` | `rendering-engineer` agent | Open: [BUG-42](../bugs/bug-42-freezes-just-after-the-start.md) |
| **H. The cast after the ride** | People, vehicles and props stream in behind the ride, as the photographed surfaces already do | `src/render/crew.ts`, `vehicles.ts`, `movers.ts` | `rendering-engineer` agent | Open: [BUG-49](../bugs/bug-49-the-cast-downloads-before-the-first-pedal.md) |
| **I. The city's own files smaller** | Ground as you ride, binary tiles, columns | `pipeline`, `src/world/pack.ts` | `geospatial-engineer` agent | Open: [FRQ-29](frq-29-a-binary-city-pack.md), unchanged |

## Watch out

- **A press that does nothing is worse than a wait.** The flight is the cover for loading; when loading outlasts it, the bar must say what it waits for. It does.
- **The first picture must be true.** Coarse ground first is fine; a road without its bike lane for a second is not. Stand-ins for the cast are today's behaviour and [BUG-45](../bugs/bug-45-things-appear-late.md) wants them gone within 30 m, not multiplied.
- **Nothing the bike can touch may be late.** The ride still waits for the tiles within reach, as now, and says why.
- **A stale cache must not mix packs** (part D): the hash in the address is what prevents it. Test a new pack over an old cache.
- **Measure all four cities.** The cast is the same bytes everywhere; the cities differ in ground and tiles.

## Done when

On the reference machine, quiet, 50 Mbit/s with 40 ms each way, all cities, measured by `node scripts/probes/player-start.ts` until [CHORE-15](../chores/chore-15-measure-the-start-the-player-gets.md) folds it into `perf:load`, and gated by [CHORE-30](../chores/chore-30-a-gate-on-the-start.md):

- World map within 1.0 s of opening the page on a first visit; 0.5 s on a second.
- Riding within 3.5 s of the press (the flight's own length plus half a second), when the press comes two seconds or more after the map; within 0.5 s of the flight's end always.
- No block over 50 ms once the map is up; none over 200 ms before it.
- At most 1 MB before the map, 3 MB more before the first pedal at today's truth; what streams in later is not counted. A second visit downloads nothing and asks for at most one file.
- `npm run play:shots -- --tour` shows the same first picture, and the same ride, as before.

## Questions for the player

- Is the arrival flight the right length to hide a three-second load, or would you rather land sooner on a fast line?
- If you press before the city is ready: start the flight at once and stretch it, as today, or keep the button dim?

## Not tested

Parts B, C, D, G, H, I are unbuilt. The press numbers were taken on a busy machine; a second visit was not timed at all, since the local server sends no caching headers. How long the pipelines take on a genuinely cold driver, a slow disk, a phone or a slow line was not measured.
