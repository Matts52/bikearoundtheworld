# BUG-30: A tower on a wide base gets the height of its base

Status: fixed in [cycle 3, downtown](../cycles/cycle-3-downtown.md), for the downtown part of the map only. Found 2026-12-27 in the city's records. Severity: major downtown, minor elsewhere. Owner: the `geospatial-engineer` agent.

## What happens

`pipeline/san-francisco.ts` pulls every outline up to `hgt_median_m`, the middle of all roof points inside it. The same record holds the highest point. Four of the 25 tallest records between Van Ness and the bay:

| Record | Highest | Middle, as drawn |
|---|--:|--:|
| 201006.0000534 | 182 m | 16 m |
| 201006.0002272 | 172 m | 14 m |
| 201006.0001118 | 169 m | 40 m |
| 201006.0000212 | 164 m | 28 m |

The highest point is no better: a mast would become a tower. The records are of 2010, so anything newer is missing.

**Expected:** a tall part where the tower is and a low one where it is not.

## Done when

- Downtown, the tall part of a building stands where the 2023 survey sees it, at the height it sees ([FRQ-51](../frq/frq-51-towers.md)).
- Outside downtown nothing changes in this cycle. How many buildings there are off by more than 10 m is counted and written down.
