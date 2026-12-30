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
| [FRQ-10](frq-10-baku.md) | A map of Baku | CITY-3 | Large, in five stages | 40, as one line | [built](../cycles/cycle-8-baku-d.md), not checked on the street |
| [FRQ-11](frq-11-hills-from-rough-heights.md) | Hills from rough heights | RIDE-1, CITY-1, CITY-2 | Spike: small. The rest: large | No | [built](../cycles/cycle-8-baku-d.md), every hill an estimate |
| [FRQ-12](frq-12-a-source-for-each-fact.md) | Every fact names its own source | CITY-2 | Medium | No | [built](../cycles/cycle-8-baku-d.md) |
| [FRQ-13](frq-13-a-mostly-unknown-city.md) | A city that is mostly unknown | ROUTE-1, ROUTE-4, LIFE-1 | Large | No | [built](../cycles/cycle-8-baku-d.md) |
| [FRQ-14](frq-14-names-in-two-languages.md) | Names in two languages | CITY-2, EXPL-1 | Medium | No | [built](../cycles/cycle-8-baku-d.md), but for signs in Baku's style |
| [FRQ-15](frq-15-streets-for-walking.md) | Streets for walking | RIDE-1 | A: small. B: large | No | part A [built](../cycles/cycle-8-baku-d.md), and walking the bike |
| [FRQ-16](frq-16-buildings-and-trees-without-a-survey.md) | Buildings and trees where nobody surveyed them | CITY-1 | Medium | No | parts A and B [built](../cycles/cycle-8-baku-d.md) |
| [FRQ-17](frq-17-first-two-minutes.md) | A first two minutes that teach by doing | RIDE-1, RIDE-2, EXPL-1 | Medium | 15, "a livelier first two minutes" | partly in [cycle 9](../cycles/cycle-9-photoreal.md): keys shown on the first ride, no tutorial |
| [FRQ-18](frq-18-lighter-hud.md) | Less on the screen while riding | RIDE-2, ROUTE-1 | Medium | No | built in [cycle 9](../cycles/cycle-9-photoreal.md), waiting for the player's verdict |
| [FRQ-19](frq-19-hills-you-can-feel.md) | Hills and speed you can feel | RIDE-1 | Medium, in slices | No | partly in [cycle 9](../cycles/cycle-9-photoreal.md): camera, standing, tricks |
| [FRQ-20](frq-20-arrival.md) | Arrival as the reason for the ride | ROUTE-2, ROUTE-3, ROUTE-4, EXPL-1 | Medium | 19, "arrival's many buttons" | withdrawn 2026-12-28: the player took route planning out |
| [FRQ-21](frq-21-route-on-the-map.md) | A route that shows its stress and its climb on the map | ROUTE-1 to ROUTE-4 | Medium | No | withdrawn 2026-12-28: the player took route planning out |
| [FRQ-22](frq-22-sound.md) | Sound that carries the ride | RIDE-1, LIFE-1 | Medium, in slices | 9, sound unheard | built in [cycle 9](../cycles/cycle-9-photoreal.md); nobody has listened to it yet |
| [FRQ-23](frq-23-text-and-contrast.md) | Text you can read: sizes and contrast | RIDE-2 | Small to medium | 15, "larger small print" | built in [cycle 9](../cycles/cycle-9-photoreal.md), measured since cycle 11 by `npm run play:looks`; text steps to 200% open |
| [FRQ-24](frq-24-world-class-speed.md) | World-class speed: the map of the work | RIDE-1, RIDE-2, CITY-1 | Very large; 32 tasks | 45, as one line; takes in parts of 22, 23, 25 and 38 | about half in [cycle 9](../cycles/cycle-9-photoreal.md); frame, start and memory budgets not proven on a quiet machine |
| [FRQ-25](frq-25-instant-start.md) | An instant start | RIDE-1 | Large, in parts | Partly: [BUG-1](../bugs/bug-1-slow-first-load.md) | the first screen is instant since [cycle 9](../cycles/cycle-9-photoreal.md); the first pedal takes about 5 s since [cycle 11](../cycles/cycle-11-many-hands.md), was 9; BUG-42, BUG-48 and BUG-49 hold what is left |
| [FRQ-26](frq-26-a-lighter-scene.md) | A lighter scene: fewer objects and draws | CITY-1 | Large, in parts | No | partly in [cycle 9](../cycles/cycle-9-photoreal.md): pools and fewer draws, but more triangles |
| [FRQ-27](frq-27-detail-by-distance.md) | Detail by distance, and the far city | CITY-1 | Large | No; takes over FRQ-9 part B | built for trees, vehicles, people, fronts and the far city in [cycle 9](../cycles/cycle-9-photoreal.md) |
| [FRQ-28](frq-28-work-off-the-pages-thread.md) | Work off the page's thread | RIDE-1, CITY-1 | Large | No | partly in [cycle 9](../cycles/cycle-9-photoreal.md): ground, the world map and picture files; measured, a worker for tiles gains nothing before FRQ-29 |
| [FRQ-29](frq-29-a-binary-city-pack.md) | A binary city pack | CITY-1, CITY-3 | Large, in parts | No; builds FRQ-9 part A | partly in [cycle 9](../cycles/cycle-9-photoreal.md): streets, records and heights packed smaller; tiles are still text |
| [FRQ-30](frq-30-ground-without-big-pictures.md) | Ground without big pictures | CITY-1 | Large | No | built in [cycle 9](../cycles/cycle-9-photoreal.md): one material on small squares |
| [FRQ-31](frq-31-steady-frames-on-any-machine.md) | Steady frames on any machine | RIDE-2 | Medium | Partly: frame times on a base laptop | partly in [cycle 9](../cycles/cycle-9-photoreal.md): resolution follows the frame time |
| [FRQ-32](frq-32-new-york.md) | A map of New York | CITY-3 | Large | No | built in [cycle 3, New York](../cycles/cycle-3-new-york.md), waiting for the player to ride it |
| [FRQ-34](frq-34-photoreal-city.md) | A photoreal city: the map of the work | CITY-1, CITY-3, RIDE-2 | Very large; 30 tasks | 49 | built in [cycle 9](../cycles/cycle-9-photoreal.md), waiting for the player's verdict |
| [FRQ-35](frq-35-light-and-sky.md) | Light and sky like a photograph | CITY-1 | Medium, in parts | No | built in [cycle 9](../cycles/cycle-9-photoreal.md), waiting for the player's verdict |
| [FRQ-36](frq-36-photographed-surfaces.md) | Photographed surfaces: road, walls, roofs, ground | CITY-1 | Large | No | built in [cycle 9](../cycles/cycle-9-photoreal.md), waiting for the player's verdict |
| [FRQ-37](frq-37-each-citys-own-buildings.md) | Each city's own buildings | CITY-1, CITY-2, CITY-3 | Large | No | built in [cycle 9](../cycles/cycle-9-photoreal.md), waiting for the player's verdict |
| [FRQ-38](frq-38-rooms-and-shop-fronts.md) | Rooms behind windows, and real shop fronts | CITY-1, EXPL-1 | Medium | No | built in [cycle 9](../cycles/cycle-9-photoreal.md), waiting for the player's verdict |
| [FRQ-39](frq-39-trees-with-branches-and-leaves.md) | Trees with branches and leaves | CITY-1 | Large | No | built in [cycle 9](../cycles/cycle-9-photoreal.md), waiting for the player's verdict |
| [FRQ-40](frq-40-vehicles-from-real-models.md) | Vehicles from real models | CITY-1, LIFE-1 | Medium | No; follows FRQ-7 | built in [cycle 9](../cycles/cycle-9-photoreal.md), waiting for the player's verdict |
| [FRQ-41](frq-41-people-and-rider.md) | People, and a rider, who look like people | CITY-1, LIFE-1 | Large | Partly: 23, a choice of rider | built in [cycle 9](../cycles/cycle-9-photoreal.md), waiting for the player's verdict |
| [FRQ-42](frq-42-between-kerb-and-wall.md) | What stands between the kerb and the wall | CITY-1, EXPL-1 | Medium | Partly: 30, street-name signs | built in [cycle 9](../cycles/cycle-9-photoreal.md), waiting for the player's verdict |
| [FRQ-43](frq-43-the-city-from-far-and-above.md) | The city from far and above | CITY-1, CITY-3 | Large | No; builds on FRQ-27 part D | built in [cycle 9](../cycles/cycle-9-photoreal.md), waiting for the player's verdict |
| [FRQ-44](frq-44-handlebars-view.md) | A view over the handlebars | RIDE-1, RIDE-2 | Medium | No | built in [cycle 9](../cycles/cycle-9-photoreal.md), waiting for the player's verdict |
| [FRQ-45](frq-45-time-of-day.md) | Time of day | CITY-1 | Medium | No | built in [cycle 9](../cycles/cycle-9-photoreal.md), waiting for the player's verdict |
| [FRQ-46](frq-46-photo-mode.md) | Photo mode, and a clean screen | EXPL-1, RIDE-2 | Small | No | built in [cycle 9](../cycles/cycle-9-photoreal.md), waiting for the player's verdict |
| [FRQ-47](frq-47-picture-levels.md) | Picture levels a player can trust | RIDE-2 | Small | No; beside FRQ-31 | built in [cycle 9](../cycles/cycle-9-photoreal.md): low, medium, high, film |
| [FRQ-48](frq-48-more-to-do-on-the-bike.md) | More to do on the bike | RIDE-1, RIDE-2 | Medium | No | partly in [cycle 9](../cycles/cycle-9-photoreal.md): wheelie, hop, skid, stand, no hands |
| [FRQ-49](frq-49-the-card-chooses-what-to-draw.md) | The graphics card chooses what to draw | CITY-1 | Large | No; after FRQ-26 | requested; waits for research |
| [FRQ-50](frq-50-downtown-and-the-embarcadero.md) | Downtown San Francisco and the Embarcadero | CITY-1, RIDE-1, ROUTE-1, EXPL-1 | Large | 37, as one line | built in [cycle 3, downtown](../cycles/cycle-3-downtown.md), waiting for the player to ride it |
| [FRQ-51](frq-51-towers.md) | Buildings as tall, and as shaped, as the real ones | CITY-1, CITY-2 | Large | No | built in [cycle 3, downtown](../cycles/cycle-3-downtown.md), waiting for the player to ride it |
| [FRQ-52](frq-52-the-bay-shore.md) | The bay shore: water, piers, bridges and freeways | CITY-1, RIDE-1 | Medium | No | built in [cycle 3, downtown](../cycles/cycle-3-downtown.md), waiting for the player to ride it |
| [FRQ-53](frq-53-world-map-menu.md) | A world map to choose a city from, and a side menu that folds away | RIDE-2, CITY-3 | Medium | 56 | built in [cycle 9](../cycles/cycle-9-photoreal.md), waiting for the player's verdict |
| [FRQ-54](frq-54-more-of-new-york.md) | More of New York: west to the Hudson and north past 60th Street | CITY-3 | Large | No | requested |
| [FRQ-55](frq-55-pictures-packed-on-the-card.md) | Photographs that stay packed on the graphics card | RIDE-2 | Medium | No | requested |
| [FRQ-56](frq-56-more-life-on-the-street.md) | More life on the street | LIFE-1 | Medium, in parts | No | requested |
| [FRQ-57](frq-57-a-rider-of-our-own.md) | A rider of our own, unlike the reference's | CITY-1, LIFE-1 | Small | No | built 2026-12-28, waiting for the player's verdict |
| [FRQ-58](frq-58-no-work-the-player-cannot-see.md) | No work the player cannot see: stopped screens nearly free, a calm menu, a frame-rate choice | RIDE-1 | Medium, in parts | No | A, B and C in [cycle 10](../cycles/cycle-10-quiet-when-stopped.md); the player judges the fan |
| [FRQ-59](frq-59-san-francisco-landmarks.md) | More landmarks for San Francisco: the park, the west side and North Beach | CITY-1, EXPL-1 | Medium, in slices | Partly: 21, "an independent look at the landmarks" | built in [cycle 11](../cycles/cycle-11-many-hands.md), 11 of 11 |
| [FRQ-60](frq-60-saskatoon-landmarks.md) | More landmarks for Saskatoon: spires on the riverbank, Broadway and Civic Square | CITY-1, CITY-3, EXPL-1 | Medium, in slices | No | built in [cycle 11](../cycles/cycle-11-many-hands.md), 11 of 11 |
| [FRQ-61](frq-61-new-york-landmarks.md) | More landmarks for New York: Civic Center, the Lower East Side and both banks | CITY-1, CITY-3, EXPL-1 | Medium, in slices | No | built in [cycle 11](../cycles/cycle-11-many-hands.md), 12 and 2 of the far skyline |
| [FRQ-62](frq-62-baku-landmarks.md) | More landmarks for Baku: Government House, the Old City's palaces and the boulevard | CITY-1, CITY-3, EXPL-1 | Medium, in slices | No | built in [cycle 11](../cycles/cycle-11-many-hands.md), 10 of 11: the Palace of Happiness is open |
| [FRQ-63](frq-63-water-that-lies-flat.md) | Water that lies flat, in every city | CITY-1 | Medium | No | built in [cycle 11](../cycles/cycle-11-many-hands.md); levels for Saskatoon only |
| [FRQ-64](frq-64-the-city-beyond-the-boxes.md) | The city beyond the boxes: buildings and a skyline past the riding area | CITY-1 | Medium | No | parts A and B built in [cycle 11](../cycles/cycle-11-many-hands.md), little to see from Traffic Bridge; waiting for Matt |
| [FRQ-65](frq-65-water-that-acts-like-water.md) | Water that looks and acts like water: waves on rivers, current, a living shore | CITY-1 | Medium; after FRQ-63 | No | parts A to C built in [cycle 11](../cycles/cycle-11-many-hands.md), D declined on cost; waiting for Matt |
| [FRQ-66](frq-66-the-view-goes-where-the-hand-goes.md) | The view goes where the hand goes, and looks ahead again when let go | RIDE-2 | Small | No | built 2026-12-28, waiting for the player's verdict |
| [FRQ-67](frq-67-turn-the-city-from-above.md) | Turn the city while hovering over it | MAP-1, RIDE-2 | Small | No | built 2026-12-28, waiting for the player's verdict |
| [FRQ-68](frq-68-the-crescent-hotel-in-baku.md) | The Crescent Hotel in Baku, the arch on the bay | CITY-1, CITY-3, EXPL-1 | Small | No | built 2026-12-29, waiting for the player's verdict |
| [FRQ-69](frq-69-roads-with-a-history-and-richer-shade.md) | Roads with a history, and richer shade | LOOK-1 | Medium | No | built 2026-12-29, waiting for the player's verdict |
| [FRQ-70](frq-70-each-citys-own-weather.md) | Each city's own weather, and weather you choose | CITY-1 | Medium | No | built 2026-12-29, waiting for the player's verdict |
| [FRQ-71](frq-71-southeast-saskatoon.md) | Southeast Saskatoon: Eastview, Lakeview, Briarwood, Rosewood, Stonebridge | CITY-1, CITY-3, SPEED-1 | One cycle | No | built 2026-12-30, waiting for the player's verdict |

Sizes are guesses. Requirements are in [the product PRD](../prd/01-product.md).

**FRQ-11 to FRQ-16 were not asked for by the player one by one.** The player asked for Baku. These are the parts of FRQ-10 that a player would notice, split out on 2026-12-27 so each can be scoped, built and judged alone. What the game does wrong is in [bugs](../bugs/README.md); work nobody plays is in [chores](../chores/README.md).

**FRQ-17 to FRQ-23 were not asked for one by one either.** On 2026-12-27 the player asked for "a better designed experience". These are that request split into parts, by a playtest of commit `de14df6` in which a program played and no person did ([critique](../critiques/cycle-3-design-and-feel.md)). Each ends with questions for the player, and [the experience direction](../design/experience-direction.md) says how they fit together. Under "Today" their measurements are from that build.

**FRQ-24 to FRQ-31 are one request from the player, on 2026-12-27: a game that is world class in speed.** FRQ-24 is the map: budgets, order and what needs what. FRQ-25 to FRQ-31 are its large parts. Its defects are BUG-17 to BUG-23, its measuring is CHORE-14 to CHORE-21, and its open questions are in [research 10](../research/10-performance-open-questions.md).

**FRQ-59 to FRQ-62 are one request from the player, on 2026-12-28: more landmarks in every city**, researched city by city on the same day — every candidate checked against the downloaded data, and dated photographs found on Wikimedia Commons to model from. They continue [BUG-50](../bugs/bug-50-sights-as-plain-blocks.md), which built the mechanism and the first 28.

**FRQ-34 to FRQ-49 are one request from the player, on 2026-12-27: the photorealism and speed of [a game they pointed to](https://bikenyc.netlify.app/).** FRQ-34 is the map: what collides with the speed budgets, the order, who owns which file. Its defects are BUG-24 to BUG-27, its preparation is CHORE-22 to CHORE-26, its questions and its library of materials are in [research 13](../research/13-realism-resource-library.md), and what that game was measured to do is in [research 12](../research/12-how-the-reference-does-it.md). FRQ-44 to FRQ-48 come from that game's menus, which the player sent as pictures. Number 33 is left free.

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
| Before the next release to anyone | The safety expert's ruling on [BUG-12](../bugs/bug-12-one-way-lanes.md), and Matt's five minutes with the script in the [critique](../critiques/cycle-3-design-and-feel.md) | One is route advice. The other is the only way to learn whether FRQ-17 to FRQ-23 are right |
| Then, as three cycles | FRQ-17 with FRQ-18, then FRQ-23; FRQ-19 with FRQ-22; FRQ-20 with FRQ-21 | Reads well, then feels like riding, then shows the reason for the ride. [The experience direction](../design/experience-direction.md) lists the files they share with each other and with Baku |
| Speed, added 2026-12-27 | FRQ-24 to FRQ-31, with the bugs, chores and research questions they name | FRQ-24 has the order: see, mend, ask, rebuild, reach. [BUG-17](../bugs/bug-17-memory-grows-as-you-ride.md), a leak, is small and comes first |
| Realism, added 2026-12-27 | [BUG-24 to BUG-27](../bugs/README.md) at once; then FRQ-34's order, stopping at gate G1 for Matt's verdict on one street in each city | The four bugs make the cities differ without a single photograph. The rest needs [an agreed direction](../chores/chore-26-agree-direction-and-budgets.md) first |

The gate also said what comes before any release to others: a person judging ten minutes of riding, and the safety, code and fidelity critics looking at the final build. No request here replaces that.

## Life of a request

`requested` > `accepted` (in the backlog) > `in cycle N` > `done`, or `declined` with the reason. The `game-director` agent decides, and asks the player when unsure.

To add one: copy the headings of an existing file, take the next number and add a row above. Numbers are never reused.
