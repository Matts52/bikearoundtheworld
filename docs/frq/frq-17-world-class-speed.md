# FRQ-17: World-class speed

Status: requested by Matt, the player, 2026-12-27. Requirements: RIDE-1, RIDE-2, CITY-1. Evidence: [research 8](../research/08-performance-investigation.md). **The budgets below are proposals. Matt has not agreed them.**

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

Proposed, for the player and the `game-director` agent to change. Reasons are judgement until [RQ-9](../research/09-performance-open-questions.md#rq-9-what-does-world-class-mean-in-numbers) finds references. Each is for the reference machine, which nobody has named yet ([CHORE-18](../chores/chore-18-name-the-machines.md)); until then, this M1 Pro when quiet.

| What | Budget now | Measured | Proposed | Reason |
|---|--:|--:|--:|---|
| Script in a frame, middle | none | 8.7 to 9.8 ms | **4 ms** | Half of a 120 Hz frame; a machine half as fast still holds 60 |
| Script in a frame, 99th percentile | none | 15.8 to 17.3 ms | **8 ms** | |
| Slowest frame in a five minute ride | none | 32 to 34 ms | **16.7 ms** | Never miss a frame at 60 Hz |
| Frame, middle and 99th | 16.7 and 33 ms | 16.7 and 16.8 ms | 16.7 and 16.7 ms; 8.3 on a 120 Hz screen | |
| Graphics card's time in a frame | none | not measurable today | set after [CHORE-13](../chores/chore-13-time-the-graphics-card.md) | |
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
| Key to screen | none | not measured | set after [RQ-8](../research/09-performance-open-questions.md#rq-8-how-long-from-key-to-screen) | |

The fallback's 30 frames a second on WebGL 2 stays as it is.

## The tasks

Thirty-two, in four kinds: eight chores, nine research questions, eight bugs and seven requests. Sizes are guesses.

| Wave | Task | What | Owner | Size |
|---|---|---|---|---|
| **0. See** | [CHORE-13](../chores/chore-13-time-the-graphics-card.md) | Time the graphics card; a sharp screen | `performance-engineer` agent | Medium |
| | [CHORE-14](../chores/chore-14-measure-the-start-the-player-gets.md) | Measure the start the player gets | `performance-engineer` agent | Small |
| | [CHORE-15](../chores/chore-15-a-memory-command.md) | A memory command | `performance-engineer` agent | Small |
| | [CHORE-16](../chores/chore-16-a-simulation-benchmark.md) | A simulation benchmark | `traffic-engineer` agent | Small |
| | [CHORE-19](../chores/chore-19-frame-parts-without-wrapping.md) | Frame parts without wrapping | `gameplay-engineer` agent | Small |
| | [CHORE-18](../chores/chore-18-name-the-machines.md) | Name the machines; a quiet baseline | `performance-engineer` agent, with the player | Small |
| | [RQ-2](../research/09-performance-open-questions.md#rq-2-bake-it-build-it-in-a-worker-or-leave-it), [RQ-6](../research/09-performance-open-questions.md#rq-6-how-coarse-can-the-pack-be-before-the-ride-changes), [RQ-9](../research/09-performance-open-questions.md#rq-9-what-does-world-class-mean-in-numbers) | Where work should happen; how coarse the pack may be; what world class means | `architect`, `geospatial-engineer`, `performance-engineer` agents | 1 to 2 days each |
| **1. Mend** | [BUG-8](../bugs/bug-8-memory-grows-as-you-ride.md) | Memory grows as you ride | `rendering-engineer` agent | Small |
| | [BUG-9](../bugs/bug-9-ground-painting-stalls-frames.md) | Ground painting stalls frames | `rendering-engineer` agent | Medium |
| | [BUG-11](../bugs/bug-11-people-on-foot-cost.md) | People on foot cost 5% of a frame | `rendering-engineer` agent | Small |
| | [BUG-13](../bugs/bug-13-tile-slices-overrun.md) | Tile work overruns its slice | `rendering-engineer` agent | Small |
| | [BUG-14](../bugs/bug-14-uneven-simulation-steps.md) | Simulation steps are uneven | `traffic-engineer` agent | Medium |
| | [BUG-10](../bugs/bug-10-garbage-while-riding.md) | 102 MB of garbage a second | One slice per owner | Medium, in slices |
| | [BUG-1](../bugs/bug-1-slow-first-load.md) | The first loading screen is too slow | With FRQ-18 parts A and B | |
| **2. Ask** | [RQ-1](../research/09-performance-open-questions.md#rq-1-which-of-the-renderers-fast-paths-pay) | Which renderer fast paths pay | `rendering-engineer` agent | 2 days |
| | [RQ-3](../research/09-performance-open-questions.md#rq-3-what-should-the-ground-be-made-of) | What the ground should be made of | `rendering-engineer` agent | 3 days |
| | [RQ-4](../research/09-performance-open-questions.md#rq-4-what-do-shadows-cost-and-what-is-cheaper), [RQ-5](../research/09-performance-open-questions.md#rq-5-how-many-dots-and-how-are-edges-smoothed) | Shadows; dots and smoothing | `rendering-engineer` agent | 1 day each |
| | [RQ-7](../research/09-performance-open-questions.md#rq-7-can-the-simulation-run-without-making-garbage-and-off-the-pages-thread), [RQ-8](../research/09-performance-open-questions.md#rq-8-how-long-from-key-to-screen) | Simulation without garbage; key to screen | `traffic-engineer`, `performance-engineer` agents | 1 to 2 days each |
| **3. Rebuild** | [FRQ-18](frq-18-instant-start.md) | An instant start | `gameplay-engineer` agent leads | Large, in parts |
| | [FRQ-19](frq-19-a-lighter-scene.md) | A lighter scene: fewer objects and draws | `rendering-engineer` agent | Large, in parts |
| | [FRQ-22](frq-22-a-binary-city-pack.md) | A binary city pack | `geospatial-engineer` agent, format by the `architect` agent | Large, in parts |
| | [CHORE-20](../chores/chore-20-choose-a-host.md), [CHORE-17](../chores/chore-17-a-gate-on-counts.md) | Choose a host; a gate on counts | `architect`, `performance-engineer` agents | Small, medium |
| **4. Reach** | [FRQ-20](frq-20-detail-by-distance.md) | Detail by distance, and the far city | `rendering-engineer` agent | Large |
| | [FRQ-21](frq-21-work-off-the-pages-thread.md) | Work off the page's thread | `architect` agent leads | Large |
| | [FRQ-23](frq-23-ground-without-big-pictures.md) | Ground without big pictures | `rendering-engineer` agent | Large |
| | [FRQ-24](frq-24-steady-frames-on-any-machine.md) | Steady frames on any machine | `rendering-engineer` and `gameplay-engineer` agents | Medium |
| | [BUG-12](../bugs/bug-12-graphics-memory.md) | 650 to 880 MB on the graphics card | Closes with FRQ-19 and FRQ-23 | |

**What needs what.**

- Everything in wave 1 can start now. Each has a probe in [`scripts/probes`](../../scripts/probes/README.md) that gives its before and after; the chores in wave 0 turn those probes into commands and can run alongside.
- RQ-1 before FRQ-19 parts C to E. RQ-2 before FRQ-18 part C, FRQ-21 and FRQ-22. RQ-3 before FRQ-23. RQ-6 before FRQ-22 part B. RQ-4 and RQ-5 need CHORE-13.
- FRQ-22 changes the pack; FRQ-18, FRQ-20 and FRQ-21 read it. Agree the format first ([RQ-2](../research/09-performance-open-questions.md#rq-2-bake-it-build-it-in-a-worker-or-leave-it)).
- [FRQ-9](frq-9-load-as-you-ride.md) is not replaced. Its part A (ground as you ride) is built as FRQ-22 part B, its part B (the far city) as FRQ-20 part D, its part C (a quicker start) as FRQ-18.

**One owner per file at a time.** Tasks that meet in the same file; run them one after another, or split the file first:

| File | Tasks |
|---|---|
| `src/render/pavement.ts` | BUG-8, BUG-10, FRQ-21 |
| `src/render/land.ts`, `src/render/paint.ts` | BUG-9, BUG-10, FRQ-18, FRQ-23 |
| `src/render/view.ts` | BUG-13, CHORE-19, FRQ-18, FRQ-19, FRQ-24 |
| `src/render/walkers.ts`, `src/world/pavement.ts` | BUG-11, BUG-10 |
| `src/render/movers.ts`, `src/render/buildings.ts` | FRQ-19, then FRQ-20 |
| `src/sim` | BUG-14, BUG-10, RQ-7 |
| `src/app/game.ts` | CHORE-19, FRQ-18, BUG-10 |
| `pipeline`, `src/world/pack.ts` | FRQ-22, then FRQ-18 part C and FRQ-20 part D |
| `scripts/perf.ts`, `scripts/load.ts`, `scripts/perf-tiles.ts` | CHORE-13, CHORE-14, CHORE-15 in that order of file; and CHORE-5 of the Baku plan |

**Beside the Baku work.** [The Baku lifecycle](../cycles/baku-lifecycle.md) was planned on the same day and meets this plan in three places:

- **The speed commands.** [CHORE-5](../chores/chore-5-commands-for-any-city.md) gives them a `--city`; CHORE-13 to CHORE-15 change the same three files. Do them together or in turn.
- **The pack.** Baku's stages compare San Francisco's and Saskatoon's packs byte for byte after every merge, and [FRQ-12](frq-12-a-source-for-each-fact.md) changes what a pack says about its sources. [FRQ-22](frq-22-a-binary-city-pack.md) changes every byte on purpose: it lands between Baku's stages, as one named difference, with the two formats agreed together.
- **What a height is.** [FRQ-11](frq-11-hills-from-rough-heights.md) gives a block a grade and a band where heights are rough; [RQ-6](../research/09-performance-open-questions.md#rq-6-how-coarse-can-the-pack-be-before-the-ride-changes) asks how far heights may be rounded. Both end in the same test: a slope class and a stress level must not move.

## To pick up a task

1. Read its page, and the finding in [research 8](../research/08-performance-investigation.md) that it names.
2. Take the "before" number with the probe or command it names, three times, with the machine's load written beside it.
3. Ask the `performance-engineer` agent for the allowance, as `CLAUDE.md` requires for anything that touches the scene, the pack, start-up or the frame loop.
4. Build it with the `sdlc-cycle` skill. One thing at a time.
5. Take the "after" number the same way, old and new in turns. Run `npm run check`, and `npm run play:shots -- --tour` when anything on screen could have changed.
6. Write the record in `docs/cycles`, set the task's status, and say what was not tested. Someone who did not build it reviews it.

## Watch out

- **Never buy speed with truth.** A coarser height, a rounded wall or a simpler junction must not change a slope, a stress level, a right of way or what the bike can touch. [RQ-6](../research/09-performance-open-questions.md#rq-6-how-coarse-can-the-pack-be-before-the-ride-changes) sets the limits; tests hold them.
- **Missing is `unknown`, and late is not empty.** A tile, a ground square or a worker's answer that has not come must never look like calm, open ground.
- **Road paint is information.** Bike lanes, crossings and stop lines must stay as readable as today at every distance.
- **The same seed gives the same ride.** `geo`, `world`, `sim` and `route` keep no clock and no unseeded chance, in a worker or out of one.
- **WebGL 2 must still work.** Every new path needs a fallback and a run with `--webgl`.
- **Counts before times.** On a shared machine, trust draws, triangles, bytes and megabytes; treat milliseconds as a comparison within one sitting.
- **Do not tune for the test.** The fixed scenes are four places. A change that helps them and hurts the Panhandle is not a gain.

## Done when

- The player has agreed or changed the budgets, and [the quality PRD](../prd/02-quality.md) holds them.
- Every budget has a command that measures it, and [CHORE-17](../chores/chore-17-a-gate-on-counts.md) fails when a count slips.
- All of them are met on the named reference machine, quiet, in a visible window, on WebGPU; and the fallback's budget on WebGL 2.
- A 30 minute ride across the map and back shows no growth.
- Pictures of every screen and hard place look the same or better to someone who did not do the work, and the fidelity and safety critics find nothing new.
- **The player rides it and says it is fast.**

## Questions for the player

1. **Are these the right budgets?** Too strict costs months; too loose is not what you asked for.
2. **Which machine is the base laptop?** Yours, or an older one you can borrow? ([CHORE-18](../chores/chore-18-name-the-machines.md))
3. **What matters most to you: the start, smoothness while riding, or how it runs on weaker machines?** This plan assumes that order.
4. **Is a 120 Hz screen a goal?** It halves the time a frame may take.
5. **May the title screen show before the city is ready?** With a still picture or a plain backdrop for the first second ([FRQ-18](frq-18-instant-start.md)).

## Not tested

Everything in research 8's own list: a quiet machine, a base laptop, a visible window, the graphics card, WebGL 2, other browsers and systems, a real network, thirty minutes. No fix here has been built, except one line tried from outside the game for BUG-8. The proposed budgets have not been shown to be reachable.
