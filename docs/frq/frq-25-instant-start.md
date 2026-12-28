# FRQ-25: An instant start

Status: the first screen is instant since [cycle 9](../cycles/cycle-9-photoreal.md); the city behind it is not. Before: requested, 2026-12-27, as part of [FRQ-24](frq-24-world-class-speed.md). Requirement: RIDE-1. Evidence: [research 9, finding 7](../research/09-performance-investigation.md#7-the-start). Closes [BUG-1](../bugs/bug-1-slow-first-load.md) and is part C of [FRQ-9](frq-9-load-as-you-ride.md). Lead: `gameplay-engineer` agent.

## Request

The title screen at once, and a ride soon after it is chosen. On a second visit, sooner still.

## Today

| Seconds, San Francisco | First visit | Second visit |
|---|--:|--:|
| Opening to title screen | 4.0 to 4.4 | 3.1 to 3.4 |
| Press to riding | 1.7 to 2.3 | 1.7 to 1.9 |
| Downloaded before the title screen | 6.38 MB | 0.01 MB, but 42 questions to the server |

Saskatoon: 2.9 to 3.0 s to the title screen.

Of the four seconds, one is the download and three are work on the page's thread: 1.8 to 2.1 s painting ground and building sidewalks and tile meshes round the start, 0.6 s colouring far ground, 0.3 s building the lane graph, 0.3 to 0.4 s of first frames while shaders are built. **The title screen waits for all of it, though it shows none of it that a still picture could not.** The press then does the painting again at the ride's own start.

## Scope

Parts ship alone, in this order. A and B are small and close most of BUG-1's own targets.

| Part | What changes | Where | Owner | Size |
|---|---|---|---|---|
| **A. Title first** | The title screen is plain page content and appears as soon as the page does, before any city work. The city builds behind it; the main button waits, or takes the press and starts when ready | `index.html`, `src/ui/main.ts`, `src/ui/home.ts` | `gameplay-engineer` agent; the `game-designer` agent says what stands behind the title for the first second | Small |
| **B. Get ready while the title is up** | The suggested ride's start is fetched, built and painted before the press, so the press only starts the clock. `begin` does not `settle` what is already settled | `src/app/game.ts`, `src/ui/home.ts` | `gameplay-engineer` agent | Small |
| **C. Do less before the first picture** | Only what the first picture needs is built first: coarse ground pictures then fine ones; the nearest sidewalk pieces, then the rest in slices. Far ground's colours come from the pipeline, not from 0.56 s of outline tests. Shaders are built ahead with the renderer's own call for that | `src/render/land.ts`, `src/render/view.ts`, `src/render/pavement.ts`, `pipeline` | `rendering-engineer` agent; pack changes by the `geospatial-engineer` agent | Medium |
| **D. A second visit starts from the device** | Every pack file's address carries the pack's hash, so the browser may keep it for a year and ask nothing. A service worker keeps the code and the files near the last ride | `src/app/game.ts`, `vite.config.ts`, a new worker file | `architect` agent, after [CHORE-21](../chores/chore-21-choose-a-host.md) | Medium |
| **E. Less code before the title** | The title screen's code is split from the game's. three.js, 83% of the script, loads while the title is read | `vite.config.ts`, `src/ui` | `gameplay-engineer` agent | Small |
| **F. Fetch sooner** | The page asks for the pack's first files at the same moment as the script, not after the script has run | `index.html` | `gameplay-engineer` agent | Small |

Parts C and D lean on other tasks: the pack's shape on [FRQ-29](frq-29-a-binary-city-pack.md), work off the thread on [FRQ-28](frq-28-work-off-the-pages-thread.md). Neither needs to wait for them: C can bake one array into today's pack, D can cache today's files.

**Not asked for here:** a smaller pack (FRQ-29), a city that is built in a worker (FRQ-28), riding with no connection at all.

## Watch out

- **A press that does nothing is worse than a wait.** If the button is shown before the ride is ready, it must say so, and take the press. [BUG-10](../bugs/bug-10-start-shows-nothing.md), from the design audit, is this fault as it stands today. That audit also saw "End ride" take about 3.5 s to bring the title back, which nothing here measured.
- **The first picture must be true.** Coarse ground first is fine; a road without its bike lane for a second is not. Paint the lanes at the coarse size, not after.
- **Nothing the bike can touch may be late.** The ride still waits for the tiles within reach, as now, and says why.
- **A stale cache must not mix packs.** Files from two builds of a city must never be used together: the hash in the address is what prevents it. Test a new pack over an old cache.
- **The rider's save must survive** a service worker's update.
- **Measure both cities.** Saskatoon's start has the same shape on a quarter of the download.

## Done when

On the reference machine, quiet, 50 Mbit/s with 40 ms each way, both cities, measured by the command from [CHORE-15](../chores/chore-15-measure-the-start-the-player-gets.md):

- Title screen within 1.0 s on a first visit and 0.5 s on a second. (BUG-1's own target of 2 s is the first step.)
- Riding within 0.5 s of the press, when the press comes two seconds or more after the title.
- No block over 50 ms once the title is up; none over 200 ms before it.
- At most 1 MB before the title screen. A second visit downloads nothing and asks for at most one file.
- `npm run play:shots -- --tour` shows the same first picture, and the same ride, as before.
- A new pack over an old cache loads the new city. A test proves it.

## Questions for the player

- May the title show over a still picture or a plain sky for the first second, with the live city fading in behind?
- If you press before the city is ready: start as soon as it is, or keep the button dim until then?

## Not tested

None of it is built. The split of the 1.8 to 2.1 s is from one profile on a busy machine. How long shaders take on a cold graphics driver, a slow disk, a phone or a slow line was not measured. Whether a service worker suits the host is [CHORE-21](../chores/chore-21-choose-a-host.md)'s question.
