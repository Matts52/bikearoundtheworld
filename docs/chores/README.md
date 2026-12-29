# Chores

Work nobody plays: reading a licence or a law, a tool, a test fixture, a document, a letter. A chore has an owner and an end, and leaves something behind that the next person can check. What the player would notice is a [feature request](../frq/README.md). What the game does wrong is a [bug](../bugs/README.md).

Started 2026-12-27 for [the Baku lifecycle](../cycles/baku-lifecycle.md), which CHORE-1 to CHORE-12 belong to. CHORE-13 comes from the [design and feel critique](../critiques/cycle-3-design-and-feel.md). CHORE-14 to CHORE-28, in the second table, belong to [FRQ-24](../frq/frq-24-world-class-speed.md), world-class speed. CHORE-22 to CHORE-26, in the third, belong to [FRQ-34](../frq/frq-34-photoreal-city.md), a photoreal city. CHORE-27 and CHORE-28 are for [downtown San Francisco](../cycles/cycle-3-downtown.md).

| ID | Chore | Stage | Owner | Status |
|---|---|---|---|---|
| [CHORE-1](chore-1-licences-for-baku.md) | Read the licences of Baku's sources, and write ADR 0004 | 0 | `geospatial-engineer` agent, `architect` agent | done in [cycle 4](../cycles/cycle-4-baku-0.md); the fit beside ODbL is our own reading |
| [CHORE-2](chore-2-read-the-law.md) | Read the road traffic law itself | 0 | The researcher of CHORE-11 | done in [cycle 4](../cycles/cycle-4-baku-0.md) |
| [CHORE-3](chore-3-letters-from-the-player.md) | Letters only the player can send | 0 | Drafted for Matt | four letters drafted, none sent: for Matt |
| [CHORE-4](chore-4-baku-in-the-data-audit.md) | Baku in the data audit, and its area | 0 | `geospatial-engineer` agent | done in [cycle 4](../cycles/cycle-4-baku-0.md) |
| [CHORE-5](chore-5-commands-for-any-city.md) | Every checking command takes any city | A | `performance-engineer` agent, `qa-engineer` agent | done in [cycle 5](../cycles/cycle-5-baku-a.md), for three commands |
| [CHORE-6](chore-6-checking-without-official-records.md) | Checking a city that has no official records | 0, A | `fidelity-auditor` agent gathers, the main session writes | done; the answer is that open photos settle almost nothing |
| [CHORE-7](chore-7-baku-test-fixture.md) | A test fixture from Baku | A | `qa-engineer` agent | done in [cycle 5](../cycles/cycle-5-baku-a.md) |
| [CHORE-8](chore-8-map-date-and-refresh.md) | The map's date: pin it, say it, refresh it | B, D | `geospatial-engineer` agent | done in [cycle 8](../cycles/cycle-8-baku-d.md); next look 30 December 2026 |
| [CHORE-9](chore-9-credits-and-documents.md) | Credits and documents for a third city | D | The main session | done in [cycle 8](../cycles/cycle-8-baku-d.md) |
| [CHORE-10](chore-10-errors-back-to-the-map.md) | Send map errors back to OpenStreetMap | D | Listed by the `fidelity-auditor` agent, sent by Matt | open |
| [CHORE-11](chore-11-city-researcher-agent.md) | A researcher for a city's own sources | 0 | The main session | open, a suggestion |
| [CHORE-12](chore-12-release-checklist.md) | The release checklist for a new city | D | `release-critic` agent | ticked, with reasons, in [cycle 8](../cycles/cycle-8-baku-d.md) |
| [CHORE-13](chore-13-checks-for-design.md) | Checks for what the design audit found by eye | Not Baku | `qa-engineer` agent | done: `npm run play:looks` |
| [CHORE-27](chore-27-areas-of-several-boxes.md) | A map area made of several boxes | Downtown | `geospatial-engineer` agent | done in [cycle 3, downtown](../cycles/cycle-3-downtown.md) |
| [CHORE-28](chore-28-a-source-for-tall-buildings.md) | Choose and check a source for tall buildings | Downtown | `geospatial-engineer` agent | done in [cycle 3, downtown](../cycles/cycle-3-downtown.md) |

Measuring and hosting for world-class speed. From the [performance investigation](../research/09-performance-investigation.md): two of the six budgets in [the quality PRD](../prd/02-quality.md) have no command at all, and the two frame budgets are read without the graphics card. CHORE-14 to CHORE-17 come first, since every fix needs a before and an after. A chore that adds a command also adds it to `CLAUDE.md` and the `perf-check` skill, and deletes the probe it replaces from [`scripts/probes`](../../scripts/probes/README.md).

| ID | Chore | Wave of FRQ-24 | Owner | Needed before | Status |
|---|---|---|---|---|---|
| [CHORE-14](chore-14-time-the-graphics-card.md) | Time the graphics card, and a sharp screen | 0 | `performance-engineer` agent | FRQ-26, FRQ-27, FRQ-31, RQ-4, RQ-5 | open |
| [CHORE-15](chore-15-measure-the-start-the-player-gets.md) | Measure the start the player gets | 0 | `performance-engineer` agent | BUG-1, FRQ-25 | done |
| [CHORE-16](chore-16-a-memory-command.md) | A memory command | 0 | `performance-engineer` agent | BUG-17, BUG-19, BUG-21 | done in [cycle 9](../cycles/cycle-9-photoreal.md): `npm run perf:memory` |
| [CHORE-17](chore-17-a-simulation-benchmark.md) | A simulation benchmark | 0 | `traffic-engineer` agent | BUG-23 | done in [cycle 9](../cycles/cycle-9-photoreal.md): `npm run perf:sim` |
| [CHORE-18](chore-18-a-gate-on-counts.md) | A gate on counts: draw calls, triangles, bytes | 3 | `performance-engineer` agent | Everything after the first fixes | done in [cycle 9](../cycles/cycle-9-photoreal.md): `npm run perf:counts` |
| [CHORE-19](chore-19-name-the-machines.md) | Name the machines, and a quiet baseline | 0 | `performance-engineer` agent, with Matt | Agreeing the budgets in FRQ-24 | open |
| [CHORE-20](chore-20-frame-parts-without-wrapping.md) | Frame parts without wrapping | 0 | `gameplay-engineer` agent | CHORE-18 | open |
| [CHORE-21](chore-21-choose-a-host.md) | Choose a host | 3 | `architect` agent | FRQ-25 part D, FRQ-29 | host chosen, [ADR 0006](../adr/0006-served-from-github-pages.md); measuring it and the second visit are open |
| [CHORE-29](chore-29-measure-on-a-quiet-machine.md) | Measure cycle 9 on a quiet machine | 0 | `performance-engineer` agent | Agreeing the budgets | open |
| [CHORE-30](chore-30-a-gate-on-the-start.md) | A gate on the start: bytes and requests before the first pedal | 0 | `performance-engineer` agent | Holding what FRQ-25 wins | done |
| [CHORE-31](chore-31-a-command-that-measures-the-game-at-rest.md) | A command that measures the game at rest | 0 | `performance-engineer` agent | Holding what FRQ-58 wins | done in [cycle 10](../cycles/cycle-10-quiet-when-stopped.md): `npm run perf:still` |
| [CHORE-32](chore-32-counts-and-tiles-for-saskatoon-and-baku.md) | Count Saskatoon like the others, and carry the bike across Baku | 0 | `performance-engineer` agent | FRQ-63, FRQ-64 | done |

Preparing for a photoreal city. The first two must exist before the first borrowed file comes in; the last needs Matt.

| ID | Chore | Wave of FRQ-34 | Owner | Needed before | Status |
|---|---|---|---|---|---|
| [CHORE-22](chore-22-asset-pipeline.md) | From raw files to small game files | 0 | `architect` agent, `rendering-engineer` agent | FRQ-35, FRQ-36, FRQ-38 to FRQ-42 | done in [cycle 9](../cycles/cycle-9-photoreal.md): `npm run stock` |
| [CHORE-23](chore-23-asset-ledger-and-credits.md) | A ledger of borrowed things, and a credits page | 0 | `architect` agent, `gameplay-engineer` agent | CHORE-22 | done in [cycle 9](../cycles/cycle-9-photoreal.md): `pipeline/stock/ledger`, and Credits in the game |
| [CHORE-24](chore-24-what-records-say-about-buildings.md) | What the records say about each building | 0 | `geospatial-engineer` agent | FRQ-37 part B, FRQ-43 part A | records joined in [cycle 9](../cycles/cycle-9-photoreal.md); the check of 50 buildings by eye is open |
| [CHORE-25](chore-25-a-test-of-realism.md) | A test of "looks real" and "looks like this city" | 0 | `fidelity-auditor` agent | Gate G1 | open |
| [CHORE-26](chore-26-agree-direction-and-budgets.md) | Agree the direction and the budgets, and say so in the documents | 0 | `game-director` agent, with Matt | Waves 3 to 5 | open, waiting for Matt |

## Life of a chore

`open` > `in cycle N` > `done`, with what it left behind, or `dropped` with the reason. The `game-director` agent moves a chore into a cycle like any other item.

To add one: copy the headings of an existing file, take the next number and add a row above. Numbers are never reused.
