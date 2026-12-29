# CHORE-31: A command that measures the game at rest

Status: done in [cycle 10](../cycles/cycle-10-quiet-when-stopped.md), 2026-12-28: `npm run perf:still`. The earth worker's time is seen through its whole process. Joins wave 0 of [FRQ-24](../frq/frq-24-world-class-speed.md) beside the other measuring chores. Owner: `performance-engineer` agent. Size: small. Needed before: holding what [FRQ-58](../frq/frq-58-no-work-the-player-cannot-see.md) wins.

## Why

Every speed command measures the game in motion: loading, riding, stepping traffic. None measures it stopped, which is where [research 15](../research/15-what-the-machine-does-when-the-player-stops.md) found the waste: the pause screen at 38 to 43% of a core, the 2D city map at 99.9% ([BUG-55](../bugs/bug-55-stopped-screens-draw-at-full-rate.md)). A fix without a command regresses silently, as the start did twice.

## Scope

Turn `scripts/probes/still.ts` into a command — `perf:still`, say, or a part of `npm run perf` — in the pattern of the other measuring chores:

- For each stopped screen — standing in a ride, paused, the 2D city map, the world-map menu — report frames drawn a second and the page thread's busy share over ten seconds.
- Find a way to see the earth worker's thread time on the menu, which the page-side numbers miss; if none exists, say so in the output rather than printing a calm-looking zero.
- Budgets once FRQ-58's are agreed; until then print without judging, like `perf:sim` before its budget.
- About a minute, takes `--city`, and lands in `artifacts/perf/`.
- Add the command to `CLAUDE.md` and the `perf-check` skill, and delete the probe it replaces, as the probes README requires.

## Done when

The command exists and is in `CLAUDE.md`; run twice on a quiet machine it agrees with itself; the probe is deleted; and once FRQ-58 lands, the command fails when a stopped screen's budget slips.
