# BUG-38: In Baku, an assumed number of lanes jumps from one block to the next

Status: fixed 2026-12-28, in cycle 11. Found 2026-12-28 by the `fidelity-auditor` agent in [round 2](../critiques/baku-round-2.md); cause found by the `geospatial-engineer` agent. Severity: low; it can change a stress level. Owner: `pipeline/baku.ts`.

## What happens

Şıxəli Qurbanov (49.83165, 40.37778) has "3 lanes in all" on one side of a junction and "8 in all" on the other. Both are assumed. There are 15 such jumps. `missingLanes` passes a known count on by one piece of the map only, so it stops wherever a mapper cut the street.

On main streets with known counts, the count two pieces along is the same in 143 of 162 cases; the default of one lane is right in 7.

## What was done

`missingLanes` now goes outwards from an uncounted piece, over other uncounted pieces of the same name, class and kind, to the nearest counted one, up to 400 m away. Between two as near, the narrower counts. The limit is where the map stops bearing it out, tried on pairs of counted pieces:

| Uncounted metres between the two | Pairs | Same count |
|---|--:|--:|
| They touch | 348 | 322 |
| Up to 200 | 576 | 528 |
| 200 to 400 | 458 | 386 |
| 400 to 600 | 174 | 102 |

- 3,472 m of street more have a count from farther along; 2,901 m have one from the next piece. All stay marked as inferred.
- Of 424 places where two assumed counts of one street meet, 13 had a jump and 3 still have: Nəriman Nərimanov (4 and 1), 28 May (1 and 3), Neftçilər (2 and 6). Şıxəli Qurbanov at the junction named above now has 6 on both sides. The 15 of the first count were counted another way.
- The wider halves lay over the other half of their road for 60 m more, so a half now gets only the room that the other can do without. The overlap is 144 m, as before.
- No edge number moved.

Not done: nobody compared the carried counts with photographs of the streets.

## Done when

A known count is carried along the same street as far as the evidence allows, with a test, and the pack is rebuilt. Edge numbers may move, so do it apart from other work.
