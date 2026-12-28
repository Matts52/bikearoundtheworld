# CHORE-18: A gate on counts

Status: done in [cycle 9](../cycles/cycle-9-photoreal.md): `npm run perf:counts`. Before: open, 2026-12-27. Wave 3 of [FRQ-24](../frq/frq-24-world-class-speed.md), world-class speed. Owner: the `performance-engineer` agent. Size: medium. Needed before: everything after the first fixes.

## Why

"Budgets are lost a little at a time" is in the performance engineer's own instructions, and it happened: sidewalks added 1.3 s to the start and were passed because the total was under 10. Times cannot be gated on a shared, busy machine. Counts can: they are the same on every run.

## Scope

A command that opens the fixed scenes and compares counts with a file in the repository: draw calls, triangles, objects in the scene, megabytes and requests before the first pedal, megabytes the renderer holds, megabytes of memory made per second (to within 20%), blocks over 50 ms after the title screen. It fails on a rise of more than 5% and says which kind of thing rose, as `scripts/probes/calls.ts` does. A fall updates the file.

## Done when

The command runs in under two minutes, is listed in `CLAUDE.md`, and a change that adds one mesh per tile makes it fail. Whether it joins `npm run check` is the `architect` agent's call: it needs Chrome and a built pack.

## Watch out

The file of counts must change only in a commit that says why. Counts differ by city and by picture level: keep both cities at `high`.
