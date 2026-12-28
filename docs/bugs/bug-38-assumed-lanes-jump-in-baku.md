# BUG-38: In Baku, an assumed number of lanes jumps from one block to the next

Status: open. Found 2026-12-28 by the `fidelity-auditor` agent in [round 2](../critiques/baku-round-2.md); cause found by the `geospatial-engineer` agent. Severity: low; it can change a stress level. Owner: `pipeline/baku.ts`.

## What happens

Şıxəli Qurbanov (49.83165, 40.37778) has "3 lanes in all" on one side of a junction and "8 in all" on the other. Both are assumed. There are 15 such jumps. `missingLanes` passes a known count on by one piece of the map only, so it stops wherever a mapper cut the street.

On main streets with known counts, the count two pieces along is the same in 143 of 162 cases; the default of one lane is right in 7.

## Done when

A known count is carried along the same street as far as the evidence allows, with a test, and the pack is rebuilt. Edge numbers may move, so do it apart from other work.
