# FRQ-16: Buildings and trees where nobody surveyed them

Status: **parts A and B built**, 2026-12-28: 31 of 1,653 buildings have a mapped height, the rest are guesses and the game says so. Requested 2026-12-27. Raised by parts B and C of [FRQ-10](frq-10-baku.md); the player has not asked for it by itself. Requirement: CITY-1. Evidence: [research 7](../research/07-baku-data.md).

## Request

Baku's buildings and trees look right where something is known about them, and say so where they are guesses.

## Today

| City | Building heights | Trees |
|---|---|---|
| San Francisco | The city's record of 2010 | The city's list on streets, a laser survey in parks |
| Saskatoon | Two laser surveys. Where neither has a height, **one storey is assumed** | A laser survey |
| Baku | The map: a height on 26 buildings, floors on 693. **Nothing on 750 of 1,455** | The map: 353 single trees and 95 rows |

Saskatoon's rule would turn half of Baku into bungalows, and that would look like a fact.

## Scope

**A. Heights.** In this order of trust:

1. The map's height.
2. The map's floors, times an assumed storey. Said to be from floors.
3. Nothing known. One of these, to be chosen and named as inferred:
   - the middle value of the neighbours whose floors are known;
   - for large buildings, the radar's roof height less the fitted ground of [FRQ-11](frq-11-hills-from-rough-heights.md). A cell is 24 by 31 m, so only a big roof fills one;
   - a plain look that says "height not known".

**B. Trees.** One source for where they stand:

- the map's single trees and rows, with an assumed spacing along a row; or
- the open canopy height map, which finds about 3,200 crowns in the box and sees a tree at 49% of the mapped ones, against 11% by chance.

Kinds are not known. Draw plain trees and say so, as in Saskatoon, or write a mix by eye from photos and say it is assumed, as in San Francisco's parks.

**C. Landmarks**, by eye from photos, as San Francisco's four were: FRQ-10 part C. The Flame Towers already have heights on the map, as "Tower 1" to "Tower 3".

## Watch out

- **Unknown is not one storey.** Whatever is chosen for case 3, the build report counts it and the street panel says it.
- **One source for each property** ([ADR 0002](../adr/0002-data-and-licences.md)). The canopy map may place trees or check the map's trees. Not both.
- The canopy map is a model's reading of satellite photos with no single date. Its licence is listed as CC BY 4.0 and was not read: [CHORE-1](../chores/chore-1-licences-for-baku.md).
- Buildings stand on the fitted ground. On the hill a wrong base shows at once.
- Trees must stay off the road and out of buildings: the rule from [cycle 3](../cycles/cycle-3-trees.md) applies.
- Trees and buildings add to the scene. The `performance-engineer` agent sets an allowance first.

## Done when

- The build report counts buildings by how their height is known: mapped, from floors, inferred, not known.
- The `fidelity-check` skill has compared heights at sampled buildings with dated photos, by counting storeys.
- Trees are measured as the parks were: the share of mapped trees with one of ours within 5 m, and the same by chance.
- Pictures from the hill and from Fountain Square have been looked at.
- The allowance is met in all three cities.

## Not checked

- What the canopy map takes for a tree. Awnings, shadows and roof gardens are likely.
- Whether the map's floor counts are right. A sample against photos would tell.
- Storey heights in Baku. Old stone houses, Soviet blocks and new towers differ.
