# Cycle 5: Baku, stage A, ready for a city like this

Goal: remove what would drown, mislabel or misdirect a rider in central Baku, tested on a few real blocks of it, while San Francisco and Saskatoon stay byte for byte the same.

Stage A of [the Baku lifecycle](baku-lifecycle.md). Scoped 2026-12-27 by the `game-director` agent. Runs beside [cycle 4, stage 0](cycle-4-baku-0.md).

**There is nothing new to ride at the end of this cycle.** That breaks our own habit, and is accepted because each item stops stage B from telling a rider something false. The next thing Matt can ride is stage B's first build.

## Items

| ID | P | Item | Accepted when |
|---|---|---|---|
| A-1 | 0 | The fixture: [CHORE-7](../chores/chore-7-baku-test-fixture.md) | In `tests/fixtures`, under 200 KB, with source, date and licence beside it. Holds every case in CHORE-7's table, one broken record included. Heights are made up, and say so, until [CHORE-1](../chores/chore-1-licences-for-baku.md) lets real ones in |
| A-2 | 0 | Below sea level: [BUG-2](../bugs/bug-2-heights-below-sea-level.md), [BUG-3](../bugs/bug-3-low-land-drawn-as-sea.md) | A window from -29 to 100 m reads back within 1 cm, and a missing cell stays missing. "No data" comes from each source's own mark. A point on land at -20 m is land on the scout map, in the far view and on the ground; a point in the bay is sea. Only `src/world` holds the number 0.7 for this. Pictures of Ocean Beach before and after show the same coast, and someone looked |
| A-3 | 0 | Bikeways and tunnels from the map: [BUG-7](../bugs/bug-7-two-way-bikeway-one-direction.md), [BUG-6](../bugs/bug-6-tunnel-streets-on-the-surface.md) | One shared rule reads bikeways. A test for each row of BUG-7's table and for a contraflow lane alone: each direction names its own bikeway and is scored by it. A shoulder stays "no bikeway". In a city that asks for it, a street in a tunnel is left out and named in the build report, and no route uses it |
| A-4 | 0 | A source for each fact: [FRQ-12](../frq/frq-12-a-source-for-each-fact.md) | On the fixture, with settings that have no city record: every fact is `unknown` or has a source and a date, and none is called a city record. Where the map shows no sign, the panel says "not known", not "no sign". The default limit names its law. The words for 20 sampled streets in each present city are the same, letter for letter |
| A-5 | 0 | Names: [BUG-4](../bugs/bug-4-search-misses-letters.md), [BUG-5](../bugs/bug-5-street-signs-wrong-capitals.md) | On an English keyboard `icerisheher`, `icherisheher`, `nizami kucesi`, `qiz qalasi`, `baki` and `28 may` each find their place. A fixed list of 20 searches in each present city gives the same answers in the same order. The sign for Nizami küçəsi reads NİZAMİ KÜÇƏSİ. The other two cities' sign sheets are the same picture |
| A-6 | 1 | Speed and traffic commands for any city: [CHORE-5](../chores/chore-5-commands-for-any-city.md), cut down | `perf`, `perf:load` and `traffic:report` take `--city`, with scenes and hard places in one list for each city. `perf:tiles` and `check:places` say in one line that they cover San Francisco only, and stop, when asked for another. Saskatoon's numbers from the kept commands are in this record |
| A-7 | 1 | The switch that hides a city, small | One mark in `src/world/cities.ts`. With it, a city has no button on the title screen and still opens from the address bar. Without it, the button is back. A test does both. A save made in a hidden city opens without an error |
| A-8 | 1 | The skills know Baku: [CHORE-6](../chores/chore-6-checking-without-official-records.md), part | The `fidelity-check` skill lists Baku's nine hard places and what counts as evidence there. The `route-safety-review` skill lists its three routes and reads its tables in km/h. `npm run check` passes |

**For every item:** `npm run check` passes, and both packs match `artifacts/baseline/packs` byte for byte. Each of BUG-2 to BUG-7 has a test that fails without its fix; someone took the fix out and saw it fail.

## Design

**The slice.** The blocks in the fixture: a two-way track (İstiqlaliyyət Street), a two-way lane on the left (Bülbül Avenue), a street tunnel (Mirzəağa Əliyev Street), an Old City lane, and a strip from the sea up the hill. The part of the loop: **scout**. The map, the search and the street panel must be right before anyone is sent down a street.

**Found while scoping: BUG-6 is not latent.** Its page says nobody checked the other cities. Counted 2026-12-27, from the pinned downloads and the baseline packs:

| City | Underground, in the pack | Meaning |
|---|---|---|
| Saskatoon | One street, "Access to underground parking" (way 23495583), a tunnel one level down | Kept as a surface street today. The fault is live |
| San Francisco | No street. Two pieces of cycleway | Real underpasses for bikes. Leave them |

So a rule for every city would change Saskatoon's pack. **Decision: the rule is asked for by a city, and only Baku asks.** Saskatoon's car park ramp goes to the backlog, for a cycle that may change that pack. Nobody has looked at it in the game.

For BUG-7, Saskatoon's download holds no one-way street whose bikeway the map marks as two-way, so the shared rule should leave its pack alone. The comparison has to prove it.

**Changed from the proposal**

| Item | Change | Why |
|---|---|---|
| A-3 | Tunnels: left out and named, not drawn below. Only where a city asks | Two short pieces in Baku. See above for Saskatoon |
| A-6 | Three commands instead of six | These three answer "do the budgets hold" and "do cars behave". The fast ride across tiles was made for San Francisco's 9.7 km, and there is no Baku record for `check:places` to ask. The release checklist then needs a written reason for `perf:tiles` |
| A-6 | "First speed numbers" for Saskatoon is now "from the kept commands" | [Cycle 3](cycle-3-trees.md) has some, from a changed script that was not kept |
| A-7 | Kept, smaller. No work to keep a hidden city's pack out of the published version | Baku now arrives in one pull request, so there is less to hide. It is still the one change that takes Baku off the title screen |
| A-8 | The full index of evidence and the `playtest` skill's rides are cut | The dry run of cycle 4 indexes five places. The rides do not exist until stage B |

**Order.** A-1 and the shared types in `src/world` land first and alone: where the sea is and how high, a source for each kind of fact, the hidden mark. A-4 and A-7 both change `src/world/cities.ts`, so one owner takes it. Then the lanes of the lifecycle.

**Gate GA** is the lifecycle's. The `code-reviewer` agent decides, and did not build.

## Not this cycle

- Anything that shows Baku: its pack, its shore, its level of the sea, its names in the pack. A-2 gives the game a way to be told where the sea is. Stage B must bring the coastline and the level.
- A second name for streets ([FRQ-14](../frq/frq-14-names-in-two-languages.md)), and what a Baku sign looks like beyond its capitals.
- How unsigned junctions work in traffic. That waits for the law.
- The loading time of [BUG-1](../bugs/bug-1-slow-first-load.md). It must not get worse.
- Any wanted change to the other two packs, Saskatoon's car park ramp included.

## Result

Written 2026-12-27 by the main session. **Gate GA was not held on its own.** Stage B followed at once, and the `code-reviewer` agent judged both together in [critique round 1](../critiques/baku-round-1.md).

| Item | Result and evidence |
|---|---|
| A-1 | Done, commit 4b6f228: 54 KB of real records |
| A-2 | Done, c5f9eb2, 350cf97 and cd7187a, with tests. Two of 161 painted squares at Ocean Beach differed between two runs of the same code at first; later comparisons were the same |
| A-3 | Done, c5f9eb2. Only Baku asks for tunnels to be left out |
| A-4 | Done, 8ecf7ae |
| A-5 | Done, 8ecf7ae and cd7187a. The critic found no test where the sign is drawn; there is one since 714d570 |
| A-6 | The commands take `--city` (4b6f228) and Baku has its places since c7a8874. **Saskatoon's numbers are not here yet**: the machine has not been quiet |
| A-7 | Done, 350cf97 |
| A-8 | Done, 6f57859 |

Two bugs that were not in the plan, both in every city, came out of the work: [BUG-32](../bugs/bug-32-route-cards-in-feet.md), feet on metric route cards, and [BUG-33](../bugs/bug-33-exported-ride-comes-back-short.md), exported rides that come back short. BUG-33 was called fixed twice before it was: the first fix held for rides with two stops only, and the critic found the rest with rides there and back.

San Francisco's and Saskatoon's packs are byte for byte the baseline's, 660 files.

Speed, before and after (`perf-check` skill): **not measured yet.**

Not tested: a real gamepad, a screen reader, a real recorded ride read back.

Surprises: Saskatoon's pack holds an underground parking ramp as a street, and still does. Rides that came back short were common: 37 of 412.
