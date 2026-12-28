# FRQ-24: World-class speed

Status: about half in [cycle 9](../cycles/cycle-9-photoreal.md); frame, start and memory budgets not proven on a quiet machine. Before: requested by Matt, the player, 2026-12-27. Requirements: RIDE-1, RIDE-2, CITY-1. Evidence: [research 9](../research/09-performance-investigation.md). **The budgets below are proposals. Matt has not agreed them.**

This is the map of the speed work. It holds no work of its own: every row below is a task that one agent can pick up by its ID.

## Request

"We want this to be a world-class game in terms of how fast and performant it is, and it should use cutting-edge resource methodologies where necessary." Define the tasks that would get it there.

## Today

Measured on an M1 Pro with other work running, no window, WebGPU, 1920 by 1080. Counts are firm; times are not.

**The game meets its present budget on this machine.** The present budget is not world class: it allows ten seconds to the first pedal and asks nothing of memory, of the title screen or of a single slow frame.

| | Today | Why it is not enough |
|---|---|---|
| Starting | Title screen after 4.0 to 4.4 s; riding 1.7 to 2.3 s after the press; a second visit 3.1 to 3.4 s | The player called an earlier, slower start "unacceptable" ([BUG-1](../bugs/bug-1-slow-first-load.md)). A title screen needs no city |
| A frame | 8.7 to 9.8 ms of script, 94% of it the renderer; worst 32 to 34 ms | No room for a 120 Hz screen (8.3 ms in all) or a machine half as fast |
| The scene | 3,200 objects, 690 to 830 draws, 2.5 to 4.0 million triangles | Cost follows objects and draws. `low` still draws 1.7 million triangles |
| Stalls | Ground pictures painted on the page's thread, 10 to 21 ms each | A dropped frame is felt even when the average is fine |
| Memory | 102 MB of garbage a second; 650 to 880 MB on the graphics card; **a leak of about 140 MB a minute at speed** | A laptop with 8 GB shares it with everything else |
| Download | 6.4 MB before the title screen, 4.45 of it ground for the whole city | Half or less is possible |
| Measuring | No command sees the graphics card, a sharp screen, the title screen, the simulation or memory behind arrays | The leak hid there. So could anything else |

## What "world class" would mean

Proposed, for the player and the `game-director` agent to change. Reasons are judgement until [RQ-9](../research/10-performance-open-questions.md#rq-9-what-does-world-class-mean-in-numbers) finds references. Each is for the reference machine, which nobody has named yet ([CHORE-19](../chores/chore-19-name-the-machines.md)); until then, this M1 Pro when quiet.

| What | Budget now | Measured | Proposed | Reason |
|---|--:|--:|--:|---|
| Script in a frame, middle | none | 8.7 to 9.8 ms | **4 ms** | Half of a 120 Hz frame; a machine half as fast still holds 60 |
| Script in a frame, 99th percentile | none | 15.8 to 17.3 ms | **8 ms** | |
| Slowest frame in a five minute ride | none | 32 to 34 ms | **16.7 ms** | Never miss a frame at 60 Hz |
| Frame, middle and 99th | 16.7 and 33 ms | 16.7 and 16.8 ms | 16.7 and 16.7 ms; 8.3 on a 120 Hz screen | |
| Graphics card's time in a frame | none | not measurable today | set after [CHORE-14](../chores/chore-14-time-the-graphics-card.md) | |
| Draw calls at `high` | none | 690 to 830 | **250** | |
| Triangles at `high` | none | 2.5 to 4.0 million | **1.5 million** | |
| Objects in the scene | none | 3,200 | **500** | |
| Title screen, first visit | none | 4.0 to 4.4 s | **1.0 s** | It needs no city |
| Title screen, second visit | none | 3.1 to 3.4 s | **0.5 s** | Nothing to download |
| Press to riding | none | 1.7 to 2.3 s | **0.5 s** | The start can be made ready while the title is up |
| Longest block once the title is up | none | 135 to 316 ms | **50 ms** | Menus and the bar never freeze |
| Download before the title screen | 30 MB in all | 6.4 MB | **1 MB** | |
| Download before the first pedal | 3 MB in [FRQ-9](frq-9-load-as-you-ride.md) | 6.5 MB | **3 MB** | |
| Garbage while riding | none | 102 MB a second | **5 MB a second** | Small collections become rare, large ones nearly never |
| Memory on the graphics card | none | 650 to 880 MB | **300 MB** | |
| Script memory with its arrays | no growth | 270 MB at the start, 1,150 after six minutes | **250 MB, level** | |
| Simulation step, worst | 4 ms | 4.0 ms normal, 5.5 heavy | **2 ms** normal, 4 heavy | |
| Key to screen | none | not measured | set after [RQ-8](../research/10-performance-open-questions.md#rq-8-how-long-from-key-to-screen) | |

The fallback's 30 frames a second on WebGL 2 stays as it is.

## The tasks

Thirty-two, in four kinds: eight chores, nine research questions, eight bugs and seven requests. Sizes are guesses.

| Wave | Task | What | Owner | Size |
|---|---|---|---|---|
| **0. See** | [CHORE-14](../chores/chore-14-time-the-graphics-card.md) | Time the graphics card; a sharp screen | `performance-engineer` agent | Medium |
| | [CHORE-15](../chores/chore-15-measure-the-start-the-player-gets.md) | Measure the start the player gets | `performance-engineer` agent | Small |
| | [CHORE-16](../chores/chore-16-a-memory-command.md) | A memory command | `performance-engineer` agent | Small |
| | [CHORE-17](../chores/chore-17-a-simulation-benchmark.md) | A simulation benchmark | `traffic-engineer` agent | Small |
| | [CHORE-20](../chores/chore-20-frame-parts-without-wrapping.md) | Frame parts without wrapping | `gameplay-engineer` agent | Small |
| | [CHORE-19](../chores/chore-19-name-the-machines.md) | Name the machines; a quiet baseline | `performance-engineer` agent, with the player | Small |
| | [RQ-2](../research/10-performance-open-questions.md#rq-2-bake-it-build-it-in-a-worker-or-leave-it), [RQ-6](../research/10-performance-open-questions.md#rq-6-how-coarse-can-the-pack-be-before-the-ride-changes), [RQ-9](../research/10-performance-open-questions.md#rq-9-what-does-world-class-mean-in-numbers) | Where work should happen; how coarse the pack may be; what world class means | `architect`, `geospatial-engineer`, `performance-engineer` agents | 1 to 2 days each |
| **1. Mend** | [BUG-17](../bugs/bug-17-memory-grows-as-you-ride.md) | Memory grows as you ride | `rendering-engineer` agent | Small |
| | [BUG-18](../bugs/bug-18-ground-painting-stalls-frames.md) | Ground painting stalls frames | `rendering-engineer` agent | Medium |
| | [BUG-20](../bugs/bug-20-people-on-foot-cost.md) | People on foot cost 5% of a frame | `rendering-engineer` agent | Small |
| | [BUG-22](../bugs/bug-22-tile-slices-overrun.md) | Tile work overruns its slice | `rendering-engineer` agent | Small |
| | [BUG-23](../bugs/bug-23-uneven-simulation-steps.md) | Simulation steps are uneven | `traffic-engineer` agent | Medium |
| | [BUG-19](../bugs/bug-19-garbage-while-riding.md) | 102 MB of garbage a second | One slice per owner | Medium, in slices |
| | [BUG-1](../bugs/bug-1-slow-first-load.md) | The first loading screen is too slow | With FRQ-25 parts A and B | |
| **2. Ask** | [RQ-1](../research/10-performance-open-questions.md#rq-1-which-of-the-renderers-fast-paths-pay) | Which renderer fast paths pay | `rendering-engineer` agent | 2 days |
| | [RQ-3](../research/10-performance-open-questions.md#rq-3-what-should-the-ground-be-made-of) | What the ground should be made of | `rendering-engineer` agent | 3 days |
| | [RQ-4](../research/10-performance-open-questions.md#rq-4-what-do-shadows-cost-and-what-is-cheaper), [RQ-5](../research/10-performance-open-questions.md#rq-5-how-many-dots-and-how-are-edges-smoothed) | Shadows; dots and smoothing | `rendering-engineer` agent | 1 day each |
| | [RQ-7](../research/10-performance-open-questions.md#rq-7-can-the-simulation-run-without-making-garbage-and-off-the-pages-thread), [RQ-8](../research/10-performance-open-questions.md#rq-8-how-long-from-key-to-screen) | Simulation without garbage; key to screen | `traffic-engineer`, `performance-engineer` agents | 1 to 2 days each |
| **3. Rebuild** | [FRQ-25](frq-25-instant-start.md) | An instant start | `gameplay-engineer` agent leads | Large, in parts |
| | [FRQ-26](frq-26-a-lighter-scene.md) | A lighter scene: fewer objects and draws | `rendering-engineer` agent | Large, in parts |
| | [FRQ-29](frq-29-a-binary-city-pack.md) | A binary city pack | `geospatial-engineer` agent, format by the `architect` agent | Large, in parts |
| | [CHORE-21](../chores/chore-21-choose-a-host.md), [CHORE-18](../chores/chore-18-a-gate-on-counts.md) | Choose a host; a gate on counts | `architect`, `performance-engineer` agents | Small, medium |
| **4. Reach** | [FRQ-27](frq-27-detail-by-distance.md) | Detail by distance, and the far city | `rendering-engineer` agent | Large |
| | [FRQ-28](frq-28-work-off-the-pages-thread.md) | Work off the page's thread | `architect` agent leads | Large |
| | [FRQ-30](frq-30-ground-without-big-pictures.md) | Ground without big pictures | `rendering-engineer` agent | Large |
| | [FRQ-31](frq-31-steady-frames-on-any-machine.md) | Steady frames on any machine | `rendering-engineer` and `gameplay-engineer` agents | Medium |
| | [BUG-21](../bugs/bug-21-graphics-memory.md) | 650 to 880 MB on the graphics card | Closes with FRQ-26 and FRQ-30 | |

**What needs what.**

- Everything in wave 1 can start now. Each has a probe in [`scripts/probes`](../../scripts/probes/README.md) that gives its before and after; the chores in wave 0 turn those probes into commands and can run alongside.
- RQ-1 before FRQ-26 parts C to E. RQ-2 before FRQ-25 part C, FRQ-28 and FRQ-29. RQ-3 before FRQ-30. RQ-6 before FRQ-29 part B. RQ-4 and RQ-5 need CHORE-14.
- FRQ-29 changes the pack; FRQ-25, FRQ-27 and FRQ-28 read it. Agree the format first ([RQ-2](../research/10-performance-open-questions.md#rq-2-bake-it-build-it-in-a-worker-or-leave-it)).
- [FRQ-9](frq-9-load-as-you-ride.md) is not replaced. Its part A (ground as you ride) is built as FRQ-29 part B, its part B (the far city) as FRQ-27 part D, its part C (a quicker start) as FRQ-25.

**One owner per file at a time.** Tasks that meet in the same file; run them one after another, or split the file first:

| File | Tasks |
|---|---|
| `src/render/pavement.ts` | BUG-17, BUG-19, FRQ-28 |
| `src/render/land.ts`, `src/render/paint.ts` | BUG-18, BUG-19, FRQ-25, FRQ-30 |
| `src/render/view.ts` | BUG-22, CHORE-20, FRQ-25, FRQ-26, FRQ-31 |
| `src/render/walkers.ts`, `src/world/pavement.ts` | BUG-20, BUG-19 |
| `src/render/movers.ts`, `src/render/buildings.ts` | FRQ-26, then FRQ-27 |
| `src/sim` | BUG-23, BUG-19, RQ-7 |
| `src/app/game.ts` | CHORE-20, FRQ-25, BUG-19 |
| `pipeline`, `src/world/pack.ts` | FRQ-29, then FRQ-25 part C and FRQ-27 part D |
| `scripts/perf.ts`, `scripts/load.ts`, `scripts/perf-tiles.ts` | CHORE-14, CHORE-15, CHORE-16 in that order of file; and CHORE-5 of the Baku plan |

**Beside the Baku work.** [The Baku lifecycle](../cycles/baku-lifecycle.md) was planned on the same day and meets this plan in three places:

- **The speed commands.** [CHORE-5](../chores/chore-5-commands-for-any-city.md) gives them a `--city`; CHORE-14 to CHORE-16 change the same three files. Do them together or in turn.
- **The pack.** Baku's stages compare San Francisco's and Saskatoon's packs byte for byte after every merge, and [FRQ-12](frq-12-a-source-for-each-fact.md) changes what a pack says about its sources. [FRQ-29](frq-29-a-binary-city-pack.md) changes every byte on purpose: it lands between Baku's stages, as one named difference, with the two formats agreed together.
- **What a height is.** [FRQ-11](frq-11-hills-from-rough-heights.md) gives a block a grade and a band where heights are rough; [RQ-6](../research/10-performance-open-questions.md#rq-6-how-coarse-can-the-pack-be-before-the-ride-changes) asks how far heights may be rounded. Both end in the same test: a slope class and a stress level must not move.

**Beside the design audit.** [The design and feel critique](../critiques/cycle-3-design-and-feel.md) landed the same day and meets this plan in two places:

- **The start.** [BUG-10](../bugs/bug-10-start-shows-nothing.md) is about what the player sees while waiting: empty cards over the loading bar, and nothing at all after the press. [FRQ-25](frq-25-instant-start.md) is about how long the wait is. Both change `src/ui/main.ts` and the title screen; [FRQ-17](frq-17-first-two-minutes.md) changes the same first minutes. Fix what is shown first, since it is small; then shorten the wait under it.
- **The corner map.** [FRQ-18](frq-18-lighter-hud.md) changes what `src/ui/hud.ts` shows; slice 4 of [BUG-19](../bugs/bug-19-garbage-while-riding.md) changes how often it is redrawn. One owner at a time.

## To pick up a task

1. Read its page, and the finding in [research 9](../research/09-performance-investigation.md) that it names.
2. Take the "before" number with the probe or command it names, three times, with the machine's load written beside it.
3. Ask the `performance-engineer` agent for the allowance, as `CLAUDE.md` requires for anything that touches the scene, the pack, start-up or the frame loop.
4. Build it with the `sdlc-cycle` skill. One thing at a time.
5. Take the "after" number the same way, old and new in turns. Run `npm run check`, and `npm run play:shots -- --tour` when anything on screen could have changed.
6. Write the record in `docs/cycles`, set the task's status, and say what was not tested. Someone who did not build it reviews it.

## Watch out

- **Never buy speed with truth.** A coarser height, a rounded wall or a simpler junction must not change a slope, a stress level, a right of way or what the bike can touch. [RQ-6](../research/10-performance-open-questions.md#rq-6-how-coarse-can-the-pack-be-before-the-ride-changes) sets the limits; tests hold them.
- **Missing is `unknown`, and late is not empty.** A tile, a ground square or a worker's answer that has not come must never look like calm, open ground.
- **Road paint is information.** Bike lanes, crossings and stop lines must stay as readable as today at every distance.
- **The same seed gives the same ride.** `geo`, `world`, `sim` and `route` keep no clock and no unseeded chance, in a worker or out of one.
- **WebGL 2 must still work.** Every new path needs a fallback and a run with `--webgl`.
- **Counts before times.** On a shared machine, trust draws, triangles, bytes and megabytes; treat milliseconds as a comparison within one sitting.
- **Do not tune for the test.** The fixed scenes are four places. A change that helps them and hurts the Panhandle is not a gain.

## Done when

- The player has agreed or changed the budgets, and [the quality PRD](../prd/02-quality.md) holds them.
- Every budget has a command that measures it, and [CHORE-18](../chores/chore-18-a-gate-on-counts.md) fails when a count slips.
- All of them are met on the named reference machine, quiet, in a visible window, on WebGPU; and the fallback's budget on WebGL 2.
- A 30 minute ride across the map and back shows no growth.
- Pictures of every screen and hard place look the same or better to someone who did not do the work, and the fidelity and safety critics find nothing new.
- **The player rides it and says it is fast.**

## Questions for the player

1. **Are these the right budgets?** Too strict costs months; too loose is not what you asked for.
2. **Which machine is the base laptop?** Yours, or an older one you can borrow? ([CHORE-19](../chores/chore-19-name-the-machines.md))
3. **What matters most to you: the start, smoothness while riding, or how it runs on weaker machines?** This plan assumes that order.
4. **Is a 120 Hz screen a goal?** It halves the time a frame may take.
5. **May the title screen show before the city is ready?** With a still picture or a plain backdrop for the first second ([FRQ-25](frq-25-instant-start.md)).

## Not tested

Everything in research 9's own list: a quiet machine, a base laptop, a visible window, the graphics card, WebGL 2, other browsers and systems, a real network, thirty minutes. No fix here has been built, except one line tried from outside the game for BUG-17. The proposed budgets have not been shown to be reachable.

**Added 2026-12-27:** [FRQ-34](frq-34-photoreal-city.md), a photoreal city, asks for more graphics memory and a larger download than the budgets proposed here. It proposes to keep these budgets at the lowest picture level and to spend more above it. Matt decides: [CHORE-26](../chores/chore-26-agree-direction-and-budgets.md).

**Added 2026-12-28, after the photoreal cycle shipped:** [research 14](../research/14-the-start-after-photoreal.md) re-measured the start and found it worse where this map had it improving: first pedal 9 to 12 s, the download before it 21 to 24 MB, and the press behind the world map 11 to 19 s to riding. The "Today" table above describes commit `de14df6` and stands as history; research 14 is current. Three new tasks join wave 1, each independent and sized for one agent, and together they are most of BUG-1: [BUG-48](../bugs/bug-48-starting-a-city-blocks-six-seconds.md) (six seconds of page-thread work at every start; `Pavement.at` from finding 7 still unfixed under it), [BUG-49](../bugs/bug-49-the-cast-downloads-before-the-first-pedal.md) (9 MB of people and vehicles fetched and rasterised before the first pedal, the same in every city), and the cause behind [BUG-42](../bugs/bug-42-freezes-just-after-the-start.md) (pipelines compiled in the first frames: 3.5 s cold against 0.7 warm; nothing calls `compileAsync`). [CHORE-30](../chores/chore-30-a-gate-on-the-start.md) joins wave 0 so the start cannot creep a third time, and `scripts/probes/player-start.ts` measures the path the player actually takes until [CHORE-15](../chores/chore-15-measure-the-start-the-player-gets.md) makes it a command. [FRQ-25](frq-25-instant-start.md) carries the updated plan; its parts A, E and F are done.

**Added 2026-12-28, measuring the game at rest:** [research 15](../research/15-what-the-machine-does-when-the-player-stops.md) measured what no command here sees: the game stopped. Every stopped screen is drawn at the screen's full rate — the pause screen at 38 to 43% of a core, the 2D city map at 99.9% ([BUG-55](../bugs/bug-55-stopped-screens-draw-at-full-rate.md)) — and nothing caps the rate on fast screens. [FRQ-58](frq-58-no-work-the-player-cannot-see.md) holds that plan; it owns how often frames are made, while this map owns what a frame costs. [CHORE-31](../chores/chore-31-a-command-that-measures-the-game-at-rest.md) joins wave 0 so rest is measured like motion. Load time was re-checked the same day and is as research 14 left it (first pedal 9.0 s, 24.3 MB): nothing new joins that plan.
