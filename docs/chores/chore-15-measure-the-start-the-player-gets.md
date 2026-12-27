# CHORE-15: Measure the start the player gets

Status: open, 2026-12-27. Wave 0 of [FRQ-24](../frq/frq-24-world-class-speed.md), world-class speed. Owner: the `performance-engineer` agent. Size: small. Needed before: BUG-1, FRQ-25.

## Why

`npm run perf:load` starts straight into a ride, in San Francisco, with an empty cache. The player opens the page, waits for the title screen, presses a button and waits again; [BUG-1](../bugs/bug-1-slow-first-load.md) asked for those two waits to be measured and nobody has built it. A second visit is not measured either, and it takes 3.1 to 3.4 s to the title screen with nothing to download.

## Scope

Make `scripts/probes/first-visit.ts` part of `perf:load`: opening to title screen, press to riding, longest block in each, megabytes and requests before each, for both cities, on a first and a second visit. Judge them against the budgets in the PRD once [FRQ-24](../frq/frq-24-world-class-speed.md) has them.

## Done when

One command prints those rows for both cities and says `within` or `OVER` for each. BUG-1's "Done when" names this command. The probe is deleted.

## Watch out

[CHORE-5](chore-5-commands-for-any-city.md), from the Baku plan, gives `perf:load` a `--city`. This chore needs the same thing in the same file, `scripts/load.ts`. Do them together, or this one second.
