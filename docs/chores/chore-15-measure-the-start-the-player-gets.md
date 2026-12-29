# CHORE-15: Measure the start the player gets

Status: **done 2026-12-28.** `npm run perf:load` starts through the world map on a first and a second visit, then straight into a ride, for the city after `--city` or for all four with `--all`. It says `within` or `OVER`: the agreed budgets for the first pedal, the proposed and not agreed ones of FRQ-25 for the map, the press and the longest block. Both probes are deleted. A second visit is in the same browser process, against a local server: a new process, and a real host, are not measured. Before: open, 2026-12-27. Wave 0 of [FRQ-24](../frq/frq-24-world-class-speed.md), world-class speed. Owner: the `performance-engineer` agent. Size: small. Needed before: BUG-1, FRQ-25.

## Why

`npm run perf:load` starts straight into a ride, in San Francisco, with an empty cache. The player opens the page, waits for the title screen, presses a button and waits again; [BUG-1](../bugs/bug-1-slow-first-load.md) asked for those two waits to be measured and nobody has built it. A second visit is not measured either, and it takes 3.1 to 3.4 s to the title screen with nothing to download.

## Scope

Make the player-path probe part of `perf:load`: opening to the first screen, press to riding, longest block in each, megabytes and requests before each, for every city, on a first and a second visit. Judge them against the budgets in the PRD once [FRQ-24](../frq/frq-24-world-class-speed.md) has them.

**2026-12-28:** the first screen is the world map now, and `first-visit.ts` waits for a screen that no longer exists. `scripts/probes/player-start.ts` measures the new path (and a press before against after the idle prefetch); fold that one in, and delete both probes. The gate on what it measures is [CHORE-30](chore-30-a-gate-on-the-start.md).

## Done when

One command prints those rows for both cities and says `within` or `OVER` for each. BUG-1's "Done when" names this command. The probe is deleted.

## Watch out

[CHORE-5](chore-5-commands-for-any-city.md), from the Baku plan, gives `perf:load` a `--city`. This chore needs the same thing in the same file, `scripts/load.ts`. Do them together, or this one second.
