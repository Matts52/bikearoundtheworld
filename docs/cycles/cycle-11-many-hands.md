# Cycle 11: many hands

Goal: as many open requests, bugs and chores as can be built side by side, in all four cities, in one pull request.

## Items

One builder per row, each in a worktree of its own; no file has two owners.

| Stream | Items | Accepted when |
|---|---|---|
| Water | [BUG-56](../bugs/bug-56-the-river-is-not-level.md), [BUG-57](../bugs/bug-57-near-and-far-water-disagree.md), [FRQ-63](../frq/frq-63-water-that-lies-flat.md), [FRQ-65](../frq/frq-65-water-that-acts-like-water.md) A to C | the river varies under 0.2 m across and never rises downstream, held by a test; one water near and far in the tour pictures |
| Start | [BUG-48](../bugs/bug-48-starting-a-city-blocks-six-seconds.md), [BUG-49](../bugs/bug-49-the-cast-downloads-before-the-first-pedal.md), [BUG-42](../bugs/bug-42-freezes-just-after-the-start.md), [BUG-22](../bugs/bug-22-tile-slices-overrun.md) | "Painting the road" under 1.5 s and no block over 200 ms; 6 MB less before the first pedal |
| Gates | [CHORE-15](../chores/chore-15-measure-the-start-the-player-gets.md), [CHORE-30](../chores/chore-30-a-gate-on-the-start.md), [CHORE-32](../chores/chore-32-counts-and-tiles-for-saskatoon-and-baku.md) | a megabyte more before the first pedal fails a command; Saskatoon has counts |
| Landmarks, west | [FRQ-59](../frq/frq-59-san-francisco-landmarks.md), [FRQ-60](../frq/frq-60-saskatoon-landmarks.md) | each sight in its place at its height in `tests/sights.test.ts` |
| Landmarks, east | [FRQ-61](../frq/frq-61-new-york-landmarks.md), [FRQ-62](../frq/frq-62-baku-landmarks.md) | the same |
| Street | [BUG-43](../bugs/bug-43-street-things-are-not-solid.md), [BUG-44](../bugs/bug-44-shop-floors-are-too-low.md), [BUG-39](../bugs/bug-39-raised-sidewalk-beside-baku-track.md), [BUG-40](../bugs/bug-40-small-north-gate-may-be-shut.md) | street things stop the bike; signs and fronts read one floor height |
| Crossings | [BUG-35](../bugs/bug-35-bikeway-shares-green-with-crossed-cars.md), [BUG-36](../bugs/bug-36-crossing-from-a-street-in-baku.md) | in every city no bikeway's green is also the green of the cars it crosses, held by a test |
| Words | [BUG-13](../bugs/bug-13-search-misses-known-names.md), [BUG-15](../bugs/bug-15-small-truths.md), [CHORE-13](../chores/chore-13-checks-for-design.md) | the table of searches is a test; each check fails when its fault is put back |
| Far city | [FRQ-64](../frq/frq-64-the-city-beyond-the-boxes.md), [BUG-38](../bugs/bug-38-assumed-lanes-jump-in-baku.md) | buildings beyond the boxes counted per city and seen from the bridges |
