# Feature requests

What the player asked for, before it becomes work. A request says what is wanted and why, what stands in the way, and how we would know it is done. It is not a promise or a design.

Written 2026-12-26, then revised against the first playable version (pull request 2, commit `50aed64`, pack `3813cb75085b`). Under "Today", measurements and pictures are from that build unless a file says otherwise.

| ID | Request | Requirement | Size | Already in the backlog | Status |
|---|---|---|---|---|---|
| [FRQ-1](frq-1-saskatoon.md) | A map of Saskatoon | CITY-3 | Large | Was "A second city", last | done in [cycle 2, Saskatoon](../cycles/cycle-2-saskatoon.md) |
| [FRQ-2](frq-2-richer-san-francisco.md) | More direct routes, and a larger San Francisco | ROUTE-2, ROUTE-4, RIDE-1 | A: small. B: large | No | built in [cycle 2, larger map](../cycles/cycle-2-larger-map.md), waiting for the player to ride it |
| [FRQ-3](frq-3-traffic-and-people-toggles.md) | Turn traffic and pedestrians on and off | LIFE-1 | A: small. B: large | B only: "People on foot", second | done, in [cycle 2, traffic and people](../cycles/cycle-2-traffic-and-people.md) |
| [FRQ-4](frq-4-places-and-landmarks.md) | Places and landmarks | CITY-1, EXPL-1 | Medium | Partly: "Exploration rewards" | done, in [cycle 2, places](../cycles/cycle-2-places.md) |
| [FRQ-5](frq-5-better-graphics.md) | Better graphics | CITY-1 | Large, in slices | Partly: "Playtest leftovers" | built, waiting for the player to look: [cycle 2, graphics](../cycles/cycle-2-graphics.md) |
| [FRQ-6](frq-6-better-menus.md) | A better menu experience | RIDE-2 | Medium | Partly: map legend and narrow screens | built in [cycle 2, menus](../cycles/cycle-2-menus.md), waiting for the player and a real gamepad |
| [FRQ-7](frq-7-realistic-riders-and-vehicles.md) | More realistic riders and vehicles | CITY-1, LIFE-1 | Medium | No; was FRQ-5 slice 6 | built in [cycle 2, movers](../cycles/cycle-2-movers.md), waiting for the player's verdict |
| [FRQ-8](frq-8-better-parks.md) | Parks that feel like the real ones | CITY-1, EXPL-1 | Medium | No | built in [cycle 2, parks](../cycles/cycle-2-parks.md), waiting for the player's verdict |
| [FRQ-9](frq-9-load-as-you-ride.md) | Load the city as you ride | RIDE-1, CITY-1, CITY-3 | Medium, in parts | No; continues FRQ-2 part B | requested; scoped in [ADR 0003](../adr/0003-load-the-city-in-tiles.md) |
| [FRQ-10](frq-10-baku.md) | A map of Baku | CITY-3 | Large, in five stages | 40, as one line | requested; planned in [the Baku lifecycle](../cycles/baku-lifecycle.md); waits for a test of the ground heights |
| [FRQ-11](frq-11-hills-from-rough-heights.md) | Hills from rough heights | RIDE-1, CITY-1, CITY-2 | Spike: small. The rest: large | No | requested, for Baku |
| [FRQ-12](frq-12-a-source-for-each-fact.md) | Every fact names its own source | CITY-2 | Medium | No | requested, for Baku |
| [FRQ-13](frq-13-a-mostly-unknown-city.md) | A city that is mostly unknown | ROUTE-1, ROUTE-4, LIFE-1 | Large | No | requested, for Baku |
| [FRQ-14](frq-14-names-in-two-languages.md) | Names in two languages | CITY-2, EXPL-1 | Medium | No | requested, for Baku |
| [FRQ-15](frq-15-streets-for-walking.md) | Streets for walking | RIDE-1 | A: small. B: large | No | requested, for Baku; only part A is planned |
| [FRQ-16](frq-16-buildings-and-trees-without-a-survey.md) | Buildings and trees where nobody surveyed them | CITY-1 | Medium | No | requested, for Baku |
| [FRQ-17](frq-17-world-class-speed.md) | World-class speed: the map of the work | RIDE-1, RIDE-2, CITY-1 | Very large; 32 tasks | 41, as one line; takes in parts of 22, 23, 25 and 38 | requested; budgets proposed, not agreed |
| [FRQ-18](frq-18-instant-start.md) | An instant start | RIDE-1 | Large, in parts | Partly: [BUG-1](../bugs/bug-1-slow-first-load.md) | requested; parts A and B can start |
| [FRQ-19](frq-19-a-lighter-scene.md) | A lighter scene: fewer objects and draws | CITY-1 | Large, in parts | No | requested; five parts can start, three wait for research |
| [FRQ-20](frq-20-detail-by-distance.md) | Detail by distance, and the far city | CITY-1 | Large | No; takes over FRQ-9 part B | requested; after FRQ-19 part A |
| [FRQ-21](frq-21-work-off-the-pages-thread.md) | Work off the page's thread | RIDE-1, CITY-1 | Large | No | requested; waits for a decision record |
| [FRQ-22](frq-22-a-binary-city-pack.md) | A binary city pack | CITY-1, CITY-3 | Large, in parts | No; builds FRQ-9 part A | requested; waits for two research answers |
| [FRQ-23](frq-23-ground-without-big-pictures.md) | Ground without big pictures | CITY-1 | Large | No | requested; waits for research |
| [FRQ-24](frq-24-steady-frames-on-any-machine.md) | Steady frames on any machine | RIDE-2 | Medium | Partly: frame times on a base laptop | requested; two parts wait for a way to time the graphics card |

Sizes are guesses. Requirements are in [the product PRD](../prd/01-product.md).

**FRQ-11 to FRQ-16 were not asked for by the player one by one.** The player asked for Baku. These are the parts of FRQ-10 that a player would notice, split out on 2026-12-27 so each can be scoped, built and judged alone. What the game does wrong is in [bugs](../bugs/README.md); work nobody plays is in [chores](../chores/README.md).

**FRQ-17 to FRQ-24 are one request from the player, on 2026-12-27: a game that is world class in speed.** FRQ-17 is the map: budgets, order and what needs what. FRQ-18 to FRQ-24 are its large parts. Its defects are BUG-8 to BUG-14, its measuring is CHORE-13 to CHORE-20, and its open questions are in [research 9](../research/09-performance-open-questions.md).

## Suggested order

A suggestion for the `game-director` agent; the [backlog](../backlog.md) has not been changed.

| When | What | Why |
|---|---|---|
| Next cycle | FRQ-2 part A, FRQ-3 part A, FRQ-5 slice 1 | Small, and the player meets them in the first minutes |
| Next cycle, if it fits | FRQ-4 steps 1 and 2 | Naming a destination makes the better routes easy to ask for |
| After that | FRQ-3 part B, FRQ-6 | People on foot are a P0 gap that the [final gate](../critiques/cycle-1.md) also named. Menus come once there are places and switches to put in them |
| Alongside | Other FRQ-5 slices | Each ships alone |
| Later | FRQ-2 part B, then FRQ-1 | Both need the game to handle more than one small area. Doing the larger area first tests that in a city we already know |
| With FRQ-2 part B | FRQ-9 | It builds on the loader made there, and keeps the start small as the map grows |
| Any time | FRQ-10 stage 0, beside stage A | Stage 0 keeps no code and decides whether Baku is worth building. Stage A fixes six latent bugs and is worth doing either way. The rest comes after a yes, in the order of [the lifecycle](../cycles/baku-lifecycle.md); its small area does not need FRQ-9 |
| Speed, added 2026-12-27 | FRQ-17 to FRQ-24, with the bugs, chores and research questions they name | FRQ-17 has the order: see, mend, ask, rebuild, reach. [BUG-8](../bugs/bug-8-memory-grows-as-you-ride.md), a leak, is small and comes first |

The gate also said what comes before any release to others: a person judging ten minutes of riding, and the safety, code and fidelity critics looking at the final build. No request here replaces that.

## Life of a request

`requested` > `accepted` (in the backlog) > `in cycle N` > `done`, or `declined` with the reason. The `game-director` agent decides, and asks the player when unsure.

To add one: copy the headings of an existing file, take the next number and add a row above. Numbers are never reused.
