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

## Not this cycle

Graphics memory ([BUG-46](../bugs/bug-46-memory-over-budget.md), [FRQ-55](../frq/frq-55-pictures-packed-on-the-card.md)), part C of FRQ-64 and part D of FRQ-65.

## Result

- **Done:** BUG-13, 35, 38, 39, 40, 44, 56 (Saskatoon's river) and 57; FRQ-59, 60, 61, FRQ-63 A to C, FRQ-64 A and B, FRQ-65 A to C; CHORE-13, 15, 30 and 32.
- **Partly:** BUG-15 (one of six parts left), BUG-36, BUG-43 (sign posts, bikeway posts and tree guards still let a bike through), FRQ-62 (the Palace of Happiness is missing), BUG-22, 42, 48 and 49 (the start is faster, and not yet at its targets).
- **Found and not mended:** BUG-60 to BUG-66.

Two reviews, of the code and of cycling safety, found no blockers. Seven of the code review's eight findings are mended; the eighth is BUG-66. The reviews by picture and by play were stopped at the player's wish.

## Speed

Measured by the builders on a busy machine, before and after:

| What | San Francisco | New York |
|---|---|---|
| First pedal, s | 8.5-8.8 to 4.7-5.2 | 8.9-9.2 to 5.1-5.2 |
| "Painting the road", s (target 1.5) | 5.6-5.8 to 2.4-2.8 | 6.2-6.3 to 3.1-3.2 |
| MB before the first pedal | 32.9 to 19.8 | 29.6 to 16.4-18.4 |

On the merged build, two places in each city: draw calls up at most 4%, triangles and graphics memory up at most 3%. Shapes held in memory rose 10 to 27%, probably by the new landmarks and far buildings.

**Allowances missed:** a step of traffic is 2.9% dearer (none allowed, BUG-63); Baku starts 40 to 70 ms later for its landmarks (25 allowed, noise about 100); a frame on Broadway costs 0.5 ms more for the far city (0.3 allowed). Frames are 1 to 3 ms slower for about 3 s after the start, and one takes 100 to 125 ms.

## Not tested

- The start's times and downloads on the merged build; they were measured on the builder's branch.
- `npm run test:all`. `tests/manhattan-bridge.test.ts` was already failing there in cycle 10.
- The merged build was not judged by picture or ridden by a critic. Water was judged in stills only.
- Steps, sheds and café tables were not ridden into by hand. `play:looks` ran in Saskatoon only. A cold graphics driver.

## Surprises

- The river was white because its blue was read as a tennis court.
- Streams that passed alone failed together: the level river vanished from the search.
- `tests/unsigned.test.ts` leaves out cars on one street in Baku. Its touches are as common before this cycle (9 of 24 runs) as after (10 of 24): BUG-60.
