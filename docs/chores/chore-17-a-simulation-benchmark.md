# CHORE-17: A simulation benchmark

Status: done in [cycle 9](../cycles/cycle-9-photoreal.md): `npm run perf:sim`. Before: open, 2026-12-27. Wave 0 of [FRQ-24](../frq/frq-24-world-class-speed.md), world-class speed. Owner: the `traffic-engineer` agent. Size: small. Needed before: BUG-23.

## Why

The budget is 4 ms for a simulation step at normal traffic. The `perf-check` skill says to time it "in a throwaway script". There is no number on record. [BUG-23](../bugs/bug-23-uneven-simulation-steps.md) found a worst step of 4.0 ms on a calmer machine and of 27 ms on a busier one, and cannot say which is the game.

## Scope

Promote `scripts/probes/sim.ts` to a command: four minutes of a rider carried across San Francisco at normal and heavy traffic, and the same in Saskatoon. Print the middle step, the 99th percentile, the worst, how many were over 4 ms, the share by part, and how often memory was collected. Use the thread's own processor time, so a busy machine does not look like a slow step.

## Done when

One command, under a minute, with those rows; the worst step is judged against the budget; `npm run traffic:report` or the `traffic-tuning` skill points to it. The probe is deleted.
