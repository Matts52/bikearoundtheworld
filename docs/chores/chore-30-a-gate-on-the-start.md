# CHORE-30: A gate on the start, so it cannot creep again

Status: open, 2026-12-28. Owner: `performance-engineer` agent. Size: small. Sibling of [CHORE-18](chore-18-a-gate-on-counts.md), a gate on counts; serves [FRQ-25](../frq/frq-25-instant-start.md) and [BUG-48](../bugs/bug-48-starting-a-city-blocks-six-seconds.md).

## Why

The start has crept twice now, and each time a player had to catch it. The sidewalks added about 1.3 s and passed because the total was under 10 s ([BUG-1](../bugs/bug-1-slow-first-load.md), "why no check caught it"); [the photoreal cycle](../cycles/cycle-9-photoreal.md) tripled "Painting the road" to about 6 s and pushed the first download from 6.5 to 24 MB ([research 14](../research/14-the-start-after-photoreal.md)), and no check said a word. `npm run perf:load` exists but runs only when someone thinks of it, and its budget is the lax 10 s and 30 MB from [the quality PRD](../prd/02-quality.md).

Times move with the machine, but **bytes and requests do not**. A gate on what the start downloads holds on any machine, like `perf:counts`.

## Scope

1. A recorded ledger of the start, per city: megabytes before the first pedal, requests before the first pedal, and megabytes before the title screen, next to the pack version — in `scripts/counts.json` beside the scene counts, or a file of its own.
2. `npm run perf:load` compares against it and prints rows marked MORE, as `perf:counts` does; `-- --write` records new numbers, only in a commit that says why.
3. The seconds stay advisory (printed, judged against the PRD budget) but the bytes fail the command when they grow by more than a few percent.
4. Say in `CLAUDE.md` and the `perf-check` skill when to run it: after anything that touches start-up, the pack or `stock`.

Not asked for: running a browser inside `npm run check` (too slow for every change); measuring the world map path (that is [CHORE-15](chore-15-measure-the-start-the-player-gets.md), which should fold `scripts/probes/player-start.ts` into `perf:load` the way it already planned for `first-visit.ts`).

## Done when

- A change that adds a megabyte before the first pedal makes `npm run perf:load` exit non-zero on any machine, until `--write` records it with a reason.
- The ledger holds all four cities.
- CHORE-15's command, when it lands, reads the same ledger rather than a second one.
