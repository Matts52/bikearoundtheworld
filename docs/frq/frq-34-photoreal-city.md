# FRQ-34: A photoreal city: the map of the work

Status: built in [cycle 9](../cycles/cycle-9-photoreal.md), waiting for the player's verdict. Before: requested by Matt, the player, 2026-12-27. Requirements: CITY-1, CITY-3, RIDE-2. Evidence: [research 12](../research/12-how-the-reference-does-it.md). Materials: [research 13](../research/13-realism-resource-library.md). Rules: [ADR 0005](../adr/0005-photographed-materials-and-models.md), proposed. **The direction and the budgets below are proposals until [CHORE-26](../chores/chore-26-agree-direction-and-budgets.md) is done.**

This is the map. It holds no work of its own: each row below is a task one agent can pick up by its ID. FRQ-32 is [New York](frq-32-new-york.md); 33 is left free.

## Request

"How could I make the world look more realistic to real life? Every city looks the exact same and it looks very basic and nonreal." Then, pointing to [Ride a bike through New York](https://bikenyc.netlify.app/): "all of the feature requests, bugs and chores required to get to this level of photorealism and performance".

We take from that game its **level**, not its things: no code, files, pictures, places or jokes of its own. Ours stays a game about real streets and lower-stress routes.

## Today

![Six streets of our game: two cities, one look](../research/realism-today.jpg)

- No photograph and no model file anywhere. Every surface is a colour with lines drawn on it.
- One list of house colours, one sun and one set of cars for every city. One set of house shapes too, except that New York turns off garages, bays and pitched roofs.
- No tone mapping, so light is flat and bright things clip.
- 490 to 830 draw calls for a plain street. The reference uses 70 to 130 for a rich one.

## Two goals that pull apart

The player asked for "world class" speed ([FRQ-24](frq-24-world-class-speed.md)) and for this look, on the same day. Most of the work helps both: fewer draws, smaller textures. In three places they collide, and somebody must choose.

| | Proposed for speed | The reference | Proposed here, by level |
|---|--:|--:|---|
| Memory on the graphics card | 300 MB | 1,600 to 2,400 MB | `low` 300, `medium` 600, `high` 1,000, `film` 2,000 |
| Downloaded before the first pedal | 3 MB | 53 MB | 3 MB at `low`; 12 MB at `high`, the rest while riding |
| Downloaded in a long ride | 30 MB in all, agreed | 57 MB | 30 MB to `high`; 80 MB only for `film`, and only when chosen |
| Draw calls | 250 | 70 to 130 | 250, every level |
| Frame, middle and 99th percentile | 16.7 and 16.7 ms | 16.7 and up to 33 ms | 16.7 and 33 ms, `film` 33 ms |
| Title screen | 1 s | A flight that hides the wait | 1 s: unchanged. **We do not copy the slow start** |

**The recommendation:** keep the speed budgets for `low` and for the start, spend memory at `high` and above, and never let a photograph hold up the first pedal: the ride starts in plain materials and sharpens. These numbers are judgement; no step has been measured in our game.

## The tasks

Sixteen requests with this one, four bugs, five chores, five questions. Sizes are guesses.

| Wave | Task | What | Owner | Size |
|---|---|---|---|---|
| **0. Decide and prepare** | [CHORE-26](../chores/chore-26-agree-direction-and-budgets.md) | Agree the direction and the budgets; change the documents | `game-director` agent, with Matt | Small |
| | [CHORE-23](../chores/chore-23-asset-ledger-and-credits.md) | A ledger of borrowed things, and a credits page | `architect` agent, `gameplay-engineer` agent | Small |
| | [CHORE-22](../chores/chore-22-asset-pipeline.md) | The step from raw files to small game files | `architect` agent, `rendering-engineer` agent | Medium |
| | [CHORE-24](../chores/chore-24-what-records-say-about-buildings.md) | What the records say about each building | `geospatial-engineer` agent | Medium |
| | [CHORE-25](../chores/chore-25-a-test-of-realism.md) | A test of "looks real" and "looks like this city" | `fidelity-auditor` agent | Small |
| **1. Mend what is wrong** | [BUG-24](../bugs/bug-24-san-francisco-houses-in-saskatoon.md) | San Francisco's houses in Saskatoon | `rendering-engineer` agent | Small |
| | [BUG-25](../bugs/bug-25-a-garage-every-three-metres.md) | A garage and a front door every three metres | `rendering-engineer` agent | Small |
| | [BUG-26](../bugs/bug-26-bare-ground-beside-saskatoon-streets.md) | Lawns drawn as concrete | `rendering-engineer` agent | Small |
| | [BUG-27](../bugs/bug-27-yellow-lines-on-service-lanes.md) | A double yellow line down service lanes | `rendering-engineer` agent | Small |
| | [FRQ-35](frq-35-light-and-sky.md) part A | Tone mapping and a photographed sky | `rendering-engineer` agent | Small |
| **2. Ask** | [RQ-10 to RQ-14](../research/13-realism-resource-library.md#questions-to-settle-first) | Culling on the card; texture form; repeating walls; roof shapes; cost of each step | As named there | 1 to 2 days each |
| **3. One real street in each city** | FRQ-35, [FRQ-36](frq-36-photographed-surfaces.md), [FRQ-37](frq-37-each-citys-own-buildings.md), [FRQ-39](frq-39-trees-with-branches-and-leaves.md), [FRQ-42](frq-42-between-kerb-and-wall.md) | **Two blocks only**: Steiner Street at Waller, and Main Street in Saskatoon | `rendering-engineer` agent leads | Large |
| **Gate G1** | | Matt looks at both. Go on, change course, or stop | Matt | |
| **4. The whole city** | The same five, everywhere | With their budgets | `rendering-engineer`, `geospatial-engineer` agents | Large |
| | [FRQ-49](frq-49-the-card-chooses-what-to-draw.md) | Let the graphics card choose what to draw | `rendering-engineer` agent | Large |
| | [FRQ-40](frq-40-vehicles-from-real-models.md) | Vehicles from real models | `rendering-engineer` agent | Medium |
| | [FRQ-47](frq-47-picture-levels.md) | Picture levels a player can trust | `gameplay-engineer` agent | Small |
| | [FRQ-45](frq-45-time-of-day.md) | Time of day | `rendering-engineer` agent | Medium |
| **5. Reach** | [FRQ-38](frq-38-rooms-and-shop-fronts.md) | Rooms behind windows, and real shop fronts | `rendering-engineer` agent | Medium |
| | [FRQ-41](frq-41-people-and-rider.md) | People and the rider | `rendering-engineer` agent | Large |
| | [FRQ-43](frq-43-the-city-from-far-and-above.md) | The city from far and above | `geospatial-engineer` agent | Large |
| | [FRQ-44](frq-44-handlebars-view.md) | A view over the handlebars | `gameplay-engineer` agent | Medium |
| | [FRQ-46](frq-46-photo-mode.md), [FRQ-48](frq-48-more-to-do-on-the-bike.md) | Photo mode; more to do on the bike | `gameplay-engineer` agent | Small; medium |
| | [FRQ-22](frq-22-sound.md) | Sound, with recordings if made sounds are not enough | `gameplay-engineer` agent | |

**What needs what.**

- Wave 1 can start now, without any agreement: it fixes things that are wrong in any style. Only the photographed sky waits, for CHORE-23. BUG-24 alone answers most of "every city looks the exact same".
- CHORE-22 and CHORE-23 before the first borrowed file. CHORE-24 before FRQ-37 part B. [CHORE-14](../chores/chore-14-time-the-graphics-card.md) before RQ-14, and before any budget here is called met.
- From the speed work, first: [BUG-17](../bugs/bug-17-memory-grows-as-you-ride.md), a leak that heavier streets would make worse, and [CHORE-16](../chores/chore-16-a-memory-command.md). [FRQ-26](frq-26-a-lighter-scene.md) and [FRQ-30](frq-30-ground-without-big-pictures.md) free the room that wave 4 spends: today's ground pictures hold 477 to 660 MB.
- Wave 3 may break the draw and memory budgets on its two blocks. Wave 4 may not.

**One owner per file at a time.**

| File | Tasks here | And from other plans |
|---|---|---|
| `src/render/buildings.ts` | BUG-24, BUG-25, then FRQ-36, FRQ-37, FRQ-38 | FRQ-26 part C, FRQ-27 part D |
| `src/render/view.ts`, `air.ts`, `presets.ts` | FRQ-35, FRQ-45, FRQ-47, FRQ-49 | FRQ-26, FRQ-31, BUG-22 |
| `src/render/paint.ts`, `land.ts`, `pavement.ts` | BUG-26, BUG-27, FRQ-36, FRQ-42 | BUG-17, BUG-18, FRQ-30 |
| `src/render/movers.ts`, `vehicles.ts` | FRQ-40, FRQ-49 | FRQ-26 part A, FRQ-27 |
| `src/render/trees.ts`, `street-trees.ts` | FRQ-39, FRQ-49 | FRQ-27 part B |
| `src/world/pack.ts`, `pipeline` | CHORE-24, FRQ-37, FRQ-43 | FRQ-29, FRQ-12, Baku |
| `src/ui/settings.ts`, `src/app/save.ts` | FRQ-44 to FRQ-48 | FRQ-22, FRQ-23 |

**Beside the third and fourth cities.** New York landed after this was written; the pictures and most counts here are from before it. It is the city the reference game shows, so it is the fairest one to compare, and a candidate for the trial street. Baku is planned. Each new city should arrive with a style sheet of its own (FRQ-37 part A), so land that part early.

## Watch out

- **Never buy looks with truth, or with readability.** Lanes, kerbs, signals, people and hazards come first at every level and in every light. Shadows and leaves may not hide them.
- **More real means more believed.** An invented brick house on a real address is a claim. The street panel says what is known.
- **Do not build the whole city to find out it is wrong.** That is what gate G1 is for.
- Someone who did not build it judges it. Every past graphics record ends with "waiting for the player's verdict".
- The fallback, WebGL 2 at `low`, stays playable without a single photograph.

## Done when

- Shown four unmarked pictures, people who know the cities can tell which is Saskatoon and which is San Francisco with the words hidden ([CHORE-25](../chores/chore-25-a-test-of-realism.md)).
- In a blind side by side of the same streets, old and new, Matt prefers the new in every pair, and says it looks real.
- The agreed budgets hold at every level on the named machine ([CHORE-19](../chores/chore-19-name-the-machines.md)).
- Every borrowed file is in the ledger and in the game's credits.
- The fidelity and safety critics find no street harder to read than before.

## Questions for the player

1. **May `high` use 1 GB of graphics memory and `film` 2 GB**, if `low` stays light? This is the main choice.
2. **Real like a photograph, or real like a good film set?** The reference is the second: tidy, lit, a little dressed.
3. **Which season?** The reference is always autumn. San Francisco hardly has one; Saskatoon has a very strong one.
4. **Which city first after the trial?** And should New York be a third trial street, since the reference can be held beside it?
5. **Is a dated photo walk possible in either city?** Your own photographs of ten Saskatoon streets would be the best source there is.

## Not tested

No task here has been tried. Nobody but the author has judged the pictures above, and the author is a program. The reference was measured on one busy machine. That three.js can do this at our size is likely, since the reference uses it, and not shown.
