# BUG-61: Lakes in San Francisco are not level

Status: open, 2026-12-28, found in [cycle 11](../cycles/cycle-11-many-hands.md). Severity: medium.

## What happens

Of samples inside the outline, more than 0.5 m off the middle height: Blue Heron Lake 83%, Mission Creek 21%, the East River in New York 2%. They are ground painted blue, as Saskatoon's river was ([BUG-56](bug-56-the-river-is-not-level.md)).

## Why

Only a river with a flow line gets a level (`pipeline/water.ts`). A lake needs one ring and one height.

## Fixed when

Water inside each mapped ring varies by less than 0.2 m, held by a test on the pack, and pictures of Blue Heron Lake have been looked at.

## Where to start

`pipeline/water.ts` and `Sea` in `src/world/ground.ts`.
