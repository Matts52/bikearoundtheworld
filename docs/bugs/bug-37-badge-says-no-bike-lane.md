# BUG-37: In Baku, the badge says "No bike lane on the map" where the map has one

Status: closed: the badge is gone since [cycle 9](../cycles/cycle-9-photoreal.md). Before: open. Found 2026-12-28 by the `fidelity-auditor` agent in [round 2](../critiques/baku-round-2.md); cause found by the `geospatial-engineer` agent, read in the code. Severity: medium. Owner: `src/route/stress.ts`.

## What happens

14 pieces of street, 1.0 km. On Azadlıq (336 m, 49.84897, 40.37632) the badge says that there is no bike lane, while the panel says "Painted bike lane" and the lane is drawn.

- **Azadlıq:** the map does not say which way the lane runs, so `streetStress` also scores the street without it, and then adds the words of that score as if they were a fact.
- **Dilarə Əliyeva, 500 m:** `stressAt` looks at the rider's own direction only, and the lane is on the other side.
- Six scraps of 2 to 14 m: cause not looked into.

Saskatoon uses the same sentence. Whether it is ever wrong there was not counted.

**Expected:** for the first, "Without it you share with cars". For the second, "No bike lane your way on the map".

## Done when

A test over the whole pack finds no place where badge, panel and drawing contradict each other.
