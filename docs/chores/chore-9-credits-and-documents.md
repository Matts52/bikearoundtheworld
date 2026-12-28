# CHORE-9: Credits and documents for a third city

Status: **done**, 2026-12-28, with the last changes in the [release record](../cycles/cycle-8-baku-d.md). Opened 2026-12-27. Stage D of [the Baku lifecycle](../cycles/baku-lifecycle.md); parts land with the work they describe. Owner: the main session; the `game-director` agent for the product PRD.

## Why

Much of the project is written for one city, then two. A third should not leave the documents saying "San Francisco first, then Saskatoon".

## What to change

| Where | What |
|---|---|
| `README.md` | Status, how to play, which sources, the licence paragraph |
| `CLAUDE.md` | The cities, and the commands as [CHORE-5](chore-5-commands-for-any-city.md) leaves them |
| [The product PRD](../prd/01-product.md) | CITY-3 still reads "a second city built by the same pipeline" |
| [The fidelity matrix](../prd/fidelity-matrix.md) | Baku's table, from "not built" to what was checked |
| [ADR 0002](../adr/0002-data-and-licences.md) | Point 6, attribution, once ADR 0004 names the new credits ([CHORE-1](chore-1-licences-for-baku.md)) |
| The `run-game`, `fidelity-check`, `playtest` and `route-safety-review` skills | Baku's places, rides and commands ([CHORE-6](chore-6-checking-without-official-records.md)) |
| The `playtester` agent, the `geospatial-engineer` agent | They name San Francisco as the only city and its data notes as the only ones to read |
| The game's own credits, title text and exported routes | Follow from [FRQ-12](../frq/frq-12-a-source-for-each-fact.md) |
| [The feature requests](../frq/README.md), [bugs](../bugs/README.md), [chores](README.md), [backlog](../backlog.md) | Status of every item of the lifecycle |

## Done when

- Someone who has read only the README can build and ride Baku.
- Every source ADR 0004 lets in has its credit in the game and in the README. `npm run play:menus` checks the game's.
- `npm run check` passes.
- No document says a thing is done that the release gate did not see.
