# Baku: the lifecycle

Status: **all five stages were run**, 2026-12-27 and 28; what became of each is in cycles [4](cycle-4-baku-0.md), [5](cycle-5-baku-a.md), [6](cycle-6-baku-b.md), [7](cycle-7-baku-c.md) and [8](cycle-8-baku-d.md). Below is the plan as it was made. Request: [FRQ-10](../frq/frq-10-baku.md). Evidence: [research 7](../research/07-baku-data.md).

How Baku gets from a request to the title screen: five stages, what each must prove, who works side by side in each, and who judges it.

## In short

- **Five stages, each one run of the `sdlc-cycle` skill, each ending at a gate that someone other than the builder decides.**
- **Stage 0 keeps no code.** It finds out whether Baku is worth building (the hills), whether it may be built (the licences), by what rules (the law) and whether it can be checked at all (photos).
- **Stage A fixes the game, not Baku.** Six latent faults and one missing idea. It is worth doing even if Baku stops, and it can run beside stage 0.
- **Baku stays off the title screen until the last gate.** It is built on `main` in small pieces behind a switch.
- **25 items**: seven requests, six bugs, twelve chores. Each is in the table at the end.

## What "in production" means

Baku is on `main`, on the title screen for everyone, built by the same commands as the other two cities into the version `npm run build` makes to publish, with [the release checklist](../chores/chore-12-release-checklist.md) ticked. Where that version is hosted is not in this repository, and this plan does not change it.

## The stages

| Stage | The question | Leaves behind | Gate | Decided by |
|---|---|---|---|---|
| **0. Decide** | Is Baku worth building, on what ground, and can it be checked? | An audit, the licences, the law, a ground to ride, rulings | **G0** | Matt |
| **A. Ready** | Can the game hold a city like this and leave the other two alone? | Six bugs fixed, a source for each fact, tools, a fixture | **GA** | `code-reviewer` agent |
| **B. Rideable** | Is it the real street, honestly told? | A pack, a hidden city, one ride end to end | **GB** | Critics who did not build it |
| **C. Recognisable** | Would Matt know it, and keep riding? | The sea, the Old City, the towers, names, places | **GC** | Matt |
| **D. Release** | Is it fit to show, and can it be kept true? | A critique of the merged build, a ticked list, a refresh routine | **GD** | `release-critic` agent, then Matt |

Order: 0 and A side by side, then B, C, D. If G0 says no, stage A is still finished, and Baku waits for better ground, as FRQ-10 says.

## Rules for every stage

1. **One record.** Copy [the template](TEMPLATE.md) to `docs/cycles/cycle-N-baku-0.md`, `-a`, `-b`, `-c` or `-d`, N being the next free number when the stage starts. The `game-director` agent confirms the items below or changes them: they are proposals.
2. **One owner for each file**, by the table in the `sdlc-cycle` skill. The lanes below are cut along it. Two agents of one kind may work at once, on different files.
3. **Shared types first.** Whatever two lanes need in `src/world` lands before either starts.
4. **Builders do not judge.** Lane tables name builders; gates name critics. Critics do not see each other's findings before writing their own.
5. **After every merge, build San Francisco and Saskatoon and compare the packs byte for byte.** Saskatoon's branch was merged five times and each merge turned up a fault ([its record](cycle-2-saskatoon.md)).
6. **Speed is part of done.** An allowance from the `performance-engineer` agent before a lane starts, a measurement after.
7. **Unknown stays unknown.** No stage fills a gap from a second source, or with a value that looks calm.
8. **Evidence, by the table in [the quality PRD](../prd/02-quality.md).** "Looks right" needs pictures someone looked at. "Fun" needs Matt.

### Hidden until shipped

From stage B, Baku is in the list of cities but not on the title screen. A switch in the address bar opens it, as the `creative-design` skill does for its tries. `npm run play:menus` covers both ways in. The switch goes at GD, and one change brings it back.

Why: stages B and C can merge in small pieces without showing anyone a city that no critic has passed. Today `src/ui/home.ts` draws a button for every entry of `CITIES` in `src/world/cities.ts`, so the switch is one mark on a city and one filter there. How a hidden city's pack is kept out of the published version is not designed.

## Stage 0: Decide

Goal: on ten streets of central Baku, find out whether hills from orbit are worth riding, and settle the area, the licences, the law and the means of checking, before any code is kept.

| ID | P | Item | Accepted when |
|---|---|---|---|
| 0-1 | 0 | The area and the audit: [CHORE-4](../chores/chore-4-baku-in-the-data-audit.md) | `npm run data:audit -- --city baku --write` saves its counts. The area holds 28 May station, the Old City, all three Flame Towers and the funicular |
| 0-2 | 0 | The ground spike: [FRQ-11](../frq/frq-11-hills-from-rough-heights.md) part 0 | Ten named streets fitted at least two ways. A table of each method against data kept out of the fit. The code is thrown away |
| 0-3 | 0 | **Matt rides the grounds** | The tries on one street, one seed, with a switch. His words are in the record |
| 0-4 | 0 | The licences: [CHORE-1](../chores/chore-1-licences-for-baku.md) | Every source says use, check only or out, with the clause. ADR 0004 is proposed |
| 0-5 | 0 | The law: [CHORE-2](../chores/chore-2-read-the-law.md) | Questions 1, 2, 5, 6 and 7 at least have an article and its words |
| 0-6 | 0 | Can it be checked: [CHORE-6](../chores/chore-6-checking-without-official-records.md), the dry run | Five hard places, the photos found and their dates, and how much stays `unverified` |
| 0-7 | 1 | Unknowns: [FRQ-13](../frq/frq-13-a-mostly-unknown-city.md) part A, and three pictures for part B | A written ruling with sources. Three ways to show a mostly unknown map, to choose from |
| 0-8 | 1 | Allowances for a third city | Download, time to first pedal, frame time and memory, taken from what the last measurements left over |

Also drafted here, for Matt: the letters of [CHORE-3](../chores/chore-3-letters-from-the-player.md), and the question of names ([FRQ-14](../frq/frq-14-names-in-two-languages.md)). [CHORE-11](../chores/chore-11-city-researcher-agent.md) decides who does lane 0c.

### In parallel

Eight lanes can start at once. Three more wait for one of them.

| Lane | Agent | Does | Touches | Waits for |
|---|---|---|---|---|
| 0a | `geospatial-engineer` | 0-1: the area, the counts | `pipeline/pilot-area.ts`, `scripts/data-audit.mjs`, research 7 | |
| 0b | `geospatial-engineer`, a second one | 0-2: fits the ten streets, measures | A branch to throw away | |
| 0c | The researcher of CHORE-11, or a session with a browser | 0-5: the law. Then the letters | Research 7 | |
| 0d | A second researcher or session | 0-4: reads each licence at its source | CHORE-1's table | |
| 0e | `fidelity-auditor` | 0-6: the dry run | Reports only | |
| 0f | `cycling-safety-expert` | 0-7: the ruling, first without the law | Reports only | Final words wait for 0c |
| 0g | `game-designer` | 0-7: three pictures, by the `creative-design` skill. The mark for an estimated hill. The names question | `docs/design` | |
| 0h | `performance-engineer` | 0-8 | The stage record | |
| 0i | `gameplay-engineer` and `rendering-engineer` | 0-3: the rough build Matt rides. It works round [BUG-2](../bugs/bug-2-heights-below-sea-level.md) and [BUG-3](../bugs/bug-3-low-land-drawn-as-sea.md) crudely | The same throwaway branch | 0b |
| 0j | `architect` | ADR 0004 | `docs/adr` | 0b, 0d |
| 0k | Matt | Rides. Answers the questions at the end of this page | | 0i |

### Gate G0

Matt decides, with the `game-director` agent writing it down:

- **Go**: he would ride these hills, every source has a verdict, the dry run says a fidelity check can be done, and the law's main questions are answered.
- **Go smaller**: the flat city by the sea only, where the ground is surest.
- **Stop**: stage A is finished, FRQ-10 says "waits for better ground", and the watch list of [CHORE-8](../chores/chore-8-map-date-and-refresh.md) says what would reopen it.

## Stage A: Ready for a city like this

Goal: with no Baku pack at all, remove what would break in Baku, and prove that San Francisco and Saskatoon did not change.

| ID | P | Item | Accepted when |
|---|---|---|---|
| A-1 | 0 | The fixture: [CHORE-7](../chores/chore-7-baku-test-fixture.md) | Committed, under 200 KB, with its licence note |
| A-2 | 0 | Below sea level: [BUG-2](../bugs/bug-2-heights-below-sea-level.md), [BUG-3](../bugs/bug-3-low-land-drawn-as-sea.md) | Their own "Done when" |
| A-3 | 0 | Reading the map: [BUG-7](../bugs/bug-7-two-way-bikeway-one-direction.md), [BUG-6](../bugs/bug-6-tunnel-streets-on-the-surface.md) | Their own "Done when" |
| A-4 | 0 | A source for each fact: [FRQ-12](../frq/frq-12-a-source-for-each-fact.md) | Its own "Done when", apart from the lines about Baku |
| A-5 | 0 | Names: [BUG-4](../bugs/bug-4-search-misses-letters.md), [BUG-5](../bugs/bug-5-street-signs-wrong-capitals.md) | Their own "Done when" |
| A-6 | 1 | Commands for any city: [CHORE-5](../chores/chore-5-commands-for-any-city.md) | Each command runs for both cities. Saskatoon has its first speed numbers |
| A-7 | 1 | The switch that hides a city | A city marked hidden is absent from the title screen and opens from the address bar. `npm run play:menus` shows both |
| A-8 | 1 | The skills: CHORE-6, the rest | Baku's hard places, routes and rides are in the three skills |

### In parallel

First, alone: the fixture (A-1), and the shared types in `src/world` that A-2, A-4 and A-7 need. Then seven lanes at once.

| Lane | Agent | Does | Owns |
|---|---|---|---|
| Aa | `geospatial-engineer` | BUG-2 | `pipeline/download.ts`, `pipeline/canada.ts`, `pipeline/frame.ts` |
| Ab | `geospatial-engineer`, a second one | BUG-7, BUG-6 | `pipeline/build.ts`, `pipeline/saskatoon.ts`, a new file for reading bikeways from the map |
| Ac | `geospatial-engineer`, a third one | FRQ-12, BUG-4 | `src/world/cities.ts`, `evidence.ts`, `places.ts`; `src/route/gpx.ts`, `search.ts` |
| Ad | `rendering-engineer` | BUG-3 in the picture, BUG-5 | `src/render/land.ts`, `paint.ts`, `things.ts` |
| Ae | `gameplay-engineer` | BUG-3 on the scout map, FRQ-12's words on screen, A-7 | `src/ui`, `src/app` |
| Af | `performance-engineer` | CHORE-5, the speed commands | `scripts/perf.ts`, `perf-tiles.ts`, `load.ts` |
| Ag | `qa-engineer` | CHORE-5, the rest. A test for each fault | `scripts/traffic.ts`, `places-check.ts`, `menus.ts`; `tests` |

The `traffic-engineer` agent has nothing here unless the law is read in time. If it is, part C of FRQ-13 can start in `src/sim` beside these.

### Gate GA

The `code-reviewer` agent reads the whole change cold. The `cycling-safety-expert` agent reads the new words. Passed when:

- `npm run check` passes.
- Both packs are byte for byte what `main` built before, or each difference is named.
- Each of the six bugs has a test on the fixture that fails without its fix.
- In both cities: the words for 20 sampled streets, a list of searches, the sign sheets and the coast in `npm run play:shots` are what they were.
- `npm run perf` is no worse in either city.

## Stage B: Baku, rideable

Goal: plan and ride from 28 May station to the Old City on a pack built by the same commands, with every fact carrying its source and every guess marked as one.

| ID | P | Item | Accepted when |
|---|---|---|---|
| B-1 | 0 | The pack | `npm run data:get` and `npm run data:build` make it. Built twice, the same bytes. A report of what is measured, inferred, unknown and rejected |
| B-2 | 0 | The ground: [FRQ-11](../frq/frq-11-hills-from-rough-heights.md) parts A and B | Its "Done when" |
| B-3 | 0 | Bikeways as the map has them | Each direction of each of the 28 two-way ways has its bikeway. A lane on the left is on the left. A shoulder is not a bikeway. A test for each |
| B-4 | 0 | Unknowns: [FRQ-13](../frq/frq-13-a-mostly-unknown-city.md) parts B, C and D | Its "Done when" |
| B-5 | 0 | Baku's settings and its ride | Every number and sentence in `src/world/cities.ts` points to an article of the law. A suggested ride on the joined-up lanes. The city opens from the switch |
| B-6 | 0 | The date: [CHORE-8](../chores/chore-8-map-date-and-refresh.md) parts 1 and 2 | No download in a race window. The map's date is on screen |
| B-7 | 1 | Names: [FRQ-14](../frq/frq-14-names-in-two-languages.md) parts 1 to 3 and 5 | Its "Done when", apart from the sign's look |
| B-8 | 1 | Buildings and trees: [FRQ-16](../frq/frq-16-buildings-and-trees-without-a-survey.md) parts A and B | Its "Done when" |

### In parallel

Two waves. The second starts when a first pack exists, however rough its ground.

| Wave | Lane | Agent | Does | Owns |
|---|---|---|---|---|
| 1 | Ba | `geospatial-engineer` | B-1, B-3, B-6, then the pack side of B-7 and B-8 | `pipeline/baku.ts`, Baku's part of `pipeline/download.ts`, `pipeline/pilot-area.ts` |
| 1 | Bb | `geospatial-engineer`, a second one | B-2: the fit, and the band's type | A new file for the fit; the type in `src/world` first |
| 1 | Bc | `game-designer` | Final numbers for the estimate mark and the unknown look, from what Matt chose at G0 | `docs/design` |
| 1 | Bd | `performance-engineer` | An allowance for each item | The stage record |
| 2 | Be | `rendering-engineer` | How an unknown street, an unknown height and an estimated hill look | `src/render` |
| 2 | Bf | `gameplay-engineer` | The HUD mark, the counts in the route summary, the names setting, B-5 on screen | `src/ui`, `src/app` |
| 2 | Bg | `traffic-engineer` | Junctions with no sign, the roundabout, bus lanes, how busy each kind of street is, a quiet Old City | `src/sim` |
| 2 | Bh | `qa-engineer` | Tests for each item. Random rides in Baku | `tests` |

### Gate GB

Six critics at once, by the `critique-cycle` skill, none of whom built stage B:

| Critic | Runs | Must find |
|---|---|---|
| `fidelity-auditor` agent | The `fidelity-check` skill on Baku: 10 junctions and 10 blocks at random, and the hard places | Rates written down. Grades at 20 blocks beside a second source |
| `cycling-safety-expert` agent | The `route-safety-review` skill | Scores and words pass. It checks the build against its own ruling of stage 0; Matt read the ruling at G0 |
| `performance-engineer` agent | The `perf-check` skill, all three cities | Each allowance met, missed or not measured |
| `code-reviewer` agent | The change, cold | No blocker |
| `qa-engineer` agent | The built game through its controls | Nothing lost, stuck or different on a second run |
| `playtester` agent | The first two minutes, and the ride | Whether a rider can tell what is known from what is not |

Passed when FRQ-10's "Done when" holds, line by line, and no blocker is open. A wrong direction, a wrong bikeway type or an unknown shown as known is a blocker.

## Stage C: Baku, recognisable

Goal: from the saddle and from the hill, it is Baku: the Caspian at its own level, the Old City's walls, the towers, and places with their names.

| ID | P | Item | Accepted when |
|---|---|---|---|
| C-1 | 0 | The sea and the shore | Pictures from the hill show land as land and the sea as sea, at one level with a source and a date |
| C-2 | 0 | Landmarks by eye: the Maiden Tower, the Old City's walls and a gate, the Flame Towers, Government House | Each looked at beside a dated photo, by someone who did not model it |
| C-3 | 1 | Places | Search, finds and a line on why each matters, with where that was read, as in San Francisco |
| C-4 | 1 | Stone streets | The Old City's 3.3 km look like stone, and the street panel says so |
| C-5 | 1 | Signs like Baku's: FRQ-14 part 4 | A sign beside a dated photo of a real one |
| C-6 | 1 | Streets for walking, shown and explained: [FRQ-15](../frq/frq-15-streets-for-walking.md) part A | Its "Done when" |
| C-7 | 2 | The funicular and the seafront's trees, as things to see | Pictures |

### In parallel

| Lane | Agent | Does | Owns |
|---|---|---|---|
| Ca | `rendering-engineer` | C-1, C-4, C-5 | The sea, ground and sign files of `src/render` |
| Cb | `rendering-engineer`, a second one | C-2, C-7 | New landmark files in `src/render` |
| Cc | `geospatial-engineer` | The pack side of C-2, C-3 and C-6 | `pipeline` |
| Cd | `gameplay-engineer` | C-3 and C-6 on screen | `src/ui` |
| Ce | The researcher | Why each place matters, with where it was read | `docs/research` |
| Cf | `game-designer` | What a first ten minutes in Baku should hold | `docs/design` |

### Gate GC

The `playtester` agent runs the `playtest` skill as its four riders and writes Matt a five-minute script. **Matt rides for ten minutes.** Passed when he would ride it again, the allowances hold, and nothing recognisable is wrong in a way a photo shows.

## Stage D: Release

Goal: the merged build is judged whole by people who did not make it, and Baku goes on the title screen with a way to keep it true.

| ID | P | Item | Accepted when |
|---|---|---|---|
| D-1 | 0 | The critique of the merged build | The `critique-cycle` skill, all critics, on one frozen build of all three cities |
| D-2 | 0 | Blockers | Each fixed, and checked again by the critic who found it |
| D-3 | 0 | The checklist: [CHORE-12](../chores/chore-12-release-checklist.md) | Every box ticked or reasoned |
| D-4 | 0 | Credits and documents: [CHORE-9](../chores/chore-9-credits-and-documents.md) | Its "Done when" |
| D-5 | 1 | The refresh: CHORE-8 parts 3 and 4 | The difference report has run once |
| D-6 | 1 | Errors for the map: [CHORE-10](../chores/chore-10-errors-back-to-the-map.md) | The list exists, and Matt has said what happens to it |
| D-7 | 0 | The switch comes off | Baku is on the title screen. One change hides it again, and that was tried |

In parallel: the six critics of D-1. Then D-4, D-5 and D-6 beside the fixes of D-2. D-7 is last and alone.

### Gate GD

The `release-critic` agent scores the seven criteria with its own evidence and decides. Any open blocker means another cycle, whatever the scores. Then Matt says yes.

## After release

- The watch list in CHORE-8, with a date for the next look, goes into [the backlog](../backlog.md).
- Each refresh that changes a bikeway or a direction is a small cycle with its own fidelity check.
- Not asked for, and not here: the whole city, menus in Azerbaijani, the Grand Prix circuit as a race, walking the bike (FRQ-15 part B).

## Agents, stage by stage

| Agent | 0 | A | B | C | D |
|---|---|---|---|---|---|
| `game-director` | Scope, G0's record | Scope | Scope | Scope | Scope |
| `geospatial-engineer` | Two: audit, spike | Three: three sets of files | Two: pack, ground | One | Fixes |
| `architect` | ADR 0004 | Reviews the types | Reviews the pack change | | |
| `game-designer` | Pictures, the mark | | Final numbers | First ten minutes | |
| `cycling-safety-expert` | The ruling | Reads the words | **Critic** | | **Critic** |
| `performance-engineer` | Allowances | Speed commands | Allowances, then **critic** | Allowances | **Critic** |
| `gameplay-engineer` | Rough build | Builds | Builds | Builds | Fixes |
| `rendering-engineer` | Rough build | Builds | Builds | Two: sea, landmarks | Fixes |
| `traffic-engineer` | | If the law is read | Builds | | Fixes |
| `qa-engineer` | | Tests, commands | Tests, then **critic** | | **Critic** |
| `fidelity-auditor` | Dry run | | **Critic** | Looks at landmarks | **Critic** |
| `code-reviewer` | | **Gate** | **Critic** | | **Critic** |
| `playtester` | | | **Critic** | **Gate**, with Matt | **Critic** |
| `release-critic` | | | | | **Gate** |
| The researcher, new | The law, licences, letters | | | Why places matter | |

Most at once: eight in stage 0, seven in stage A, four and then four in stage B, six in stage C, six critics in stage D.

**One new agent is suggested**: a researcher who reads a city's own sources in its own language, [CHORE-11](../chores/chore-11-city-researcher-agent.md). It is not made. A session with a browser can stand in.

## Every item

| Item | What | Stage |
|---|---|---|
| [FRQ-10](../frq/frq-10-baku.md) | A map of Baku | All |
| [FRQ-11](../frq/frq-11-hills-from-rough-heights.md) | Hills from rough heights | 0, B |
| [FRQ-12](../frq/frq-12-a-source-for-each-fact.md) | Every fact names its own source | A |
| [FRQ-13](../frq/frq-13-a-mostly-unknown-city.md) | A city that is mostly unknown | 0, B |
| [FRQ-14](../frq/frq-14-names-in-two-languages.md) | Names in two languages | B, C |
| [FRQ-15](../frq/frq-15-streets-for-walking.md) | Streets for walking | C, part A only |
| [FRQ-16](../frq/frq-16-buildings-and-trees-without-a-survey.md) | Buildings and trees where nobody surveyed them | B |
| [BUG-2](../bugs/bug-2-heights-below-sea-level.md) | Ground at or below sea level is read as "no data" | A |
| [BUG-3](../bugs/bug-3-low-land-drawn-as-sea.md) | Land lower than 0.7 m is drawn as sea | A, C |
| [BUG-4](../bugs/bug-4-search-misses-letters.md) | Search cannot find names with ə or ı | A |
| [BUG-5](../bugs/bug-5-street-signs-wrong-capitals.md) | Street signs with the wrong capital I | A |
| [BUG-6](../bugs/bug-6-tunnel-streets-on-the-surface.md) | A street in a tunnel is drawn on the surface | A |
| [BUG-7](../bugs/bug-7-two-way-bikeway-one-direction.md) | A two-way bikeway serves one direction only | A |
| [CHORE-1](../chores/chore-1-licences-for-baku.md) | Licences, and ADR 0004 | 0 |
| [CHORE-2](../chores/chore-2-read-the-law.md) | The law itself | 0 |
| [CHORE-3](../chores/chore-3-letters-from-the-player.md) | Letters only the player can send | 0 |
| [CHORE-4](../chores/chore-4-baku-in-the-data-audit.md) | The audit and the area | 0 |
| [CHORE-5](../chores/chore-5-commands-for-any-city.md) | Commands for any city | A |
| [CHORE-6](../chores/chore-6-checking-without-official-records.md) | Checking without official records | 0, A |
| [CHORE-7](../chores/chore-7-baku-test-fixture.md) | A test fixture from Baku | A |
| [CHORE-8](../chores/chore-8-map-date-and-refresh.md) | The map's date | B, D |
| [CHORE-9](../chores/chore-9-credits-and-documents.md) | Credits and documents | D |
| [CHORE-10](../chores/chore-10-errors-back-to-the-map.md) | Errors back to the map | D |
| [CHORE-11](../chores/chore-11-city-researcher-agent.md) | A researcher for a city's own sources | 0 |
| [CHORE-12](../chores/chore-12-release-checklist.md) | The release checklist | D |

## What could stop it

| If | Then |
|---|---|
| Matt says the hills are not worth riding | Stop after stage A. Or go smaller: the flat city by the sea |
| The Copernicus licence does not let a fitted ground ship under ODbL | Fit SRTM instead, which NASA shares without restriction, and ride G0 again on that ground |
| The dry run finds too few dated photos | The fidelity gate cannot be passed. Matt chooses: ship Baku marked plainly as unchecked, or stop |
| The law cannot be read | No rule is written into traffic. Junctions with no sign stay "not known", and cars there are cautious |
| A stage changes a San Francisco or Saskatoon pack | The stage does not pass until each difference is named and wanted |
| A budget is missed in any city | The `performance-engineer` agent profiles first. Nothing true is dropped to buy speed |

## Questions for the player

Collected from the requests. The first decides the most.

1. **Are hills this rough worth having?** You answer by riding them at G0.
2. What draws you to Baku? Have you ridden there, or do you know someone who could check a street or record a ride?
3. Street names in Azerbaijani, in English, or both?
4. Is the centre the right first area, widened to hold the Flame Towers and 28 May station?
5. Half the map unknown: scored by the law's 60 km/h with a mark, or shown without a level?
6. Will you send the three letters of CHORE-3?
7. Should the researcher agent be made?
8. Is a centre you cannot ride through a disappointment, or simply true?

## Not tested, and assumed

- Sizes and the split into stages are the author's guesses. The `game-director` agent has not scoped any of it.
- One session wrote this plan, the research and every item. Nobody else has read them.
- The counts behind it came from scripts written once and thrown away ([research 7](../research/07-baku-data.md)).
- Assumed: stage A can be done without changing the pack format. FRQ-12 and BUG-3 may show otherwise.
- Assumed: the fit of FRQ-11 can be made at all. The crude try brought two sources to agree at one place in three; nobody knows how far a careful one gets.
- Not counted: what any of this costs in time.
