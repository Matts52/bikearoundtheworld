# Cycle 3, downtown: the towers, the Embarcadero and the bay

Goal: ride from the old map into downtown San Francisco and along the whole Embarcadero, among buildings as tall as they are. Asked for by Matt on 2026-12-27.

Requests: [FRQ-17](../frq/frq-17-downtown-and-the-embarcadero.md), [FRQ-18](../frq/frq-18-towers.md), [FRQ-19](../frq/frq-19-the-bay-shore.md). Bugs: [BUG-6](../bugs/bug-6-tunnel-streets-on-the-surface.md), [BUG-8](../bugs/bug-8-the-bay-has-no-surface.md), [BUG-9](../bugs/bug-9-private-cars-on-market.md), [BUG-10](../bugs/bug-10-tower-heights-are-the-median.md), [BUG-11](../bugs/bug-11-bridges-and-freeways-lie-on-the-ground.md). Chores: [CHORE-13](../chores/chore-13-areas-of-several-boxes.md), [CHORE-14](../chores/chore-14-a-source-for-tall-buildings.md).

## Items

| ID | P | Item | Accepted when |
|---|---|---|---|
| T-1 | 0 | The map grows to an L: Van Ness to the bay, Mission Bay to Fisherman's Wharf (CHORE-13) | One rideable map; a route from Ocean Beach to the Ferry Building; nothing rideable outside the boxes, by test |
| T-2 | 0 | Building outlines of today and surveyed heights and shapes (CHORE-14, BUG-10) | Ten tallest within 5% or 5 m of OpenStreetMap's figure, or explained; by test |
| T-3 | 0 | A level bay with a shore, and piers (BUG-8) | No height below the sea; a rider pushed at the water from ten places stays out, by test |
| T-4 | 0 | Market Street without private cars (BUG-9) | No private car starts, turns or parks there, by test |
| T-5 | 0 | Tunnels off the surface (BUG-6) | Named in the build report; no street drawn over the hill |
| T-6 | 1 | Bridges and freeways at their height (BUG-11) | Decks from the survey; no step over 0.4 m where a bike rides on; no way on to a freeway |
| T-7 | 1 | Fronts for large buildings, and a skyline seen from across the city | Pictures from Market, the Embarcadero, Dolores Park and Twin Peaks |
| T-8 | 1 | The Embarcadero as a suggested ride, landmarks and places downtown | The test pilot rides it end to end; the menu run passes |

## Design

- **Where the map ends** is a list of boxes in the pack, and one function that reads it.
- **Two building sources with a line between them.** In the downtown box: outlines from OpenStreetMap, heights from the 2023 laser survey. Elsewhere, as before: DataSF, 2010.
- **A tall building is a stack.** Its outline is pulled up to the height of its lower roof. On that stand upper parts, each an outline found in the survey with a height of its own. The bike only ever meets the lowest.
- **Skyline.** Everything over 60 m is also in one small file that loads after the start. It is drawn as plain blocks until the tile it stands on is open.
- **Decks and tunnels.** Bridges reuse what Saskatoon has. Streets in tunnels are left out and named: a road the game cannot draw is not offered.
- **The sea** is a level, not a depth. Its edge is a wall for the bike, wherever no street, path or pier crosses it.

Allowance (`performance-engineer` agent): below, once given.

## Not this cycle

The Marina, Pacific Heights, the Richmond, the Presidio. Real kerb widths. Moving cable cars and streetcars. Heights from the laser survey for the rest of the city. Ground in tiles ([FRQ-9](../frq/frq-9-load-as-you-ride.md) part A).
