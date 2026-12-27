# Cycle 3, downtown: the towers, the Embarcadero and the bay

Goal: ride from the old map into downtown San Francisco and along the whole Embarcadero, among buildings as tall as they are. Asked for by Matt on 2026-12-27.

Requests: [FRQ-50](../frq/frq-50-downtown-and-the-embarcadero.md), [FRQ-51](../frq/frq-51-towers.md), [FRQ-52](../frq/frq-52-the-bay-shore.md). Bugs: [BUG-6](../bugs/bug-6-tunnel-streets-on-the-surface.md), [BUG-28](../bugs/bug-28-the-bay-has-no-surface.md), [BUG-29](../bugs/bug-29-private-cars-on-market.md), [BUG-30](../bugs/bug-30-tower-heights-are-the-median.md), [BUG-31](../bugs/bug-31-bridges-and-freeways-lie-on-the-ground.md). Chores: [CHORE-27](../chores/chore-27-areas-of-several-boxes.md), [CHORE-28](../chores/chore-28-a-source-for-tall-buildings.md).

## Items

| ID | P | Item | Accepted when |
|---|---|---|---|
| T-1 | 0 | The map grows to an L: Van Ness to the bay, Mission Bay to Fisherman's Wharf (CHORE-27) | One rideable map; a route from Ocean Beach to the Ferry Building; nothing rideable outside the boxes, by test |
| T-2 | 0 | Building outlines of today and surveyed heights and shapes (CHORE-28, BUG-30) | Ten tallest within 5% or 5 m of OpenStreetMap's figure, or explained; by test |
| T-3 | 0 | A level bay with a shore, and piers (BUG-28) | No height below the sea; a rider pushed at the water from ten places stays out, by test |
| T-4 | 0 | Market Street without private cars (BUG-29) | No private car starts, turns or parks there, by test |
| T-5 | 0 | Tunnels off the surface (BUG-6) | Named in the build report; no street drawn over the hill |
| T-6 | 1 | Bridges and freeways at their height (BUG-31) | Decks from the survey; no step over 0.4 m where a bike rides on; no way on to a freeway |
| T-7 | 1 | Fronts for large buildings, and a skyline seen from across the city | Pictures from Market, the Embarcadero, Dolores Park and Twin Peaks |
| T-8 | 1 | The Embarcadero as a suggested ride, landmarks and places downtown | The test pilot rides it end to end; the menu run passes |

## Design

- **Where the map ends** is a list of boxes in the pack, and one function that reads it.
- **Two building sources with a line between them.** In the downtown box: outlines from OpenStreetMap, heights from the 2023 laser survey. Elsewhere, as before: DataSF, 2010.
- **A tall building is a stack.** Its outline is pulled up to the height of its lower roof. On that stand upper parts, each an outline found in the survey with a height of its own. The bike only ever meets the lowest.
- **Skyline.** Everything over 60 m is also in one small file that loads after the start. It is drawn as plain blocks until the tile it stands on is open.
- **Decks and tunnels.** Bridges reuse what Saskatoon has. Streets in tunnels are left out and named: a road the game cannot draw is not offered.
- **The sea** is a level, not a depth. Its edge is a wall for the bike, wherever no street, path or pier crosses it.

Allowance (`performance-engineer` agent, set before building; old and new builds compared in turns on the same machine):

- Old scenes: median no more than 0.5 ms slower, 99th percentile no higher. Downtown: median within 2 ms of Valencia in the same session, 99th percentile under 33 ms.
- Start: first download 9.2 MB (6.5 before), first pedal at most 0.5 s later, no longer block.

| Item | ms a frame | Draw calls | Triangles | MB down | Start, s | Memory, MB |
|---|--:|--:|--:|--:|--:|--:|
| T-1 map | 0.2 | 0 | 0 | 2.3 | 0.4 | 15 |
| T-2 buildings | 0.5 | 0 | 150k | 0.1 | 0 | 20 |
| T-3 bay | 0.1 | 5 | 20k | 0.1 | 0.03 | 2 |
| T-6 decks | 0.3 | 12 | 80k | 0.05 | 0.05 | 8 |
| T-7 fronts | 0.4 | 40 | 0 | 0 | 0.02 | 1 |
| T-7 skyline | 0.1 | 1 | 10k | 0.05, after the start | 0 | 1 |
| T-8 ride | 0.2 | 8 | 25k | 0.05 | 0 | 2 |

T-4 and T-5 were allowed nothing.

## Not this cycle

The Marina, Pacific Heights, the Richmond, the Presidio. Real kerb widths. Moving cable cars and streetcars. Heights from the laser survey for the rest of the city. Ground in tiles ([FRQ-9](../frq/frq-9-load-as-you-ride.md) part A).

## Result so far (unfinished)

Built: T-1 to T-8. Findings and fixes: [the critique](../critiques/cycle-3-downtown.md).

**Checks at the last commit: 149 pass, 2 fail.**
- `W-6` (the Wiggle in traffic), seed 1 only: the pilot creeps past a stopped car in the turn near -122.43342, 37.77079 and touches it for 2 s. Seeds 2 to 7 and 156 touch nothing. Not known whether main does this too.
- Random rides 1 to 3: 7 cars passed the rider and the test wants more than 7. The rides changed when one-way streets were scored again.

Speed, old and new builds in turns on a busy machine, before the critics' fixes: Valencia median 9.2 to 8.9 ms, Scott 7.6 to 8.2 (allowance 0.5). First pedal 5.0 to 6.0 s (allowance 0.5 s more), first download 6.5 to 9.5 MB (allowance 9.2). The ground file has since shrunk from 6.6 to 5.7 MB. The start, Market and the Wiggle have to be measured again.

Left: the two failing tests; the playtest; `qa-engineer`, `performance-engineer` and `release-critic`; the speed measurements, `perf:tiles` and `traffic:report`; the fidelity matrix, backlog and statuses; merging main, which already uses FRQ-50 and 31, BUG-28 to 23 and CHORE-27 and 21, so ours need new numbers; the PR.
