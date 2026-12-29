# BUG-60: A car lane is drawn over the cycleway beside Zərifə Əliyeva Street

Status: open, 2026-12-28, found in [cycle 11](../cycles/cycle-11-many-hands.md). Severity: medium.

## What happens

Where the cycleway runs beside Zərifə Əliyeva küçəsi (49.84658, 40.37170 to 49.84713, 40.37190), the outer car lane lies over it. A bike that rides there passes through a bus or a car standing in that lane. In 24 runs of 3.8 minutes, 9 had such a touch before cycle 11 and 10 after it. Backlog item 68 named the overlap; nobody had counted it.

## Why

The street has three lanes on the map and is drawn 13.5 m wide around a line that the map draws too close to the cycleway. Not checked against a photo.

## Fixed when

No car lane reaches into a bikeway of its own, in any city, held by a test; and `tests/unsigned.test.ts` no longer leaves this street out.

## Where to start

`pipeline/build.ts`, where a path beside a street already moves its parking (backlog item 63).
