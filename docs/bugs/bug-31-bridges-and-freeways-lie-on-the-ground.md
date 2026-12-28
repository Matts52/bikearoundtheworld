# BUG-31: In San Francisco, bridges dip and freeways are missing

Status: fixed in [cycle 3, downtown](../cycles/cycle-3-downtown.md), for the downtown part of the map. Known since the [larger map critique](../critiques/cycle-2-larger-map.md) as "bridges that dip during the ride"; written up 2026-12-27. Severity: major. Owners: the `geospatial-engineer` agent, the `rendering-engineer` agent.

## What happens

Only Saskatoon's pack holds the heights of bridge decks. In San Francisco a bridge follows the ground under it: over water it would go down to the bay. Freeways are left out of the picture, so a rider under the Central Freeway sees open sky.

Downtown holds 27 km of freeway and ramps on bridges, the 3rd and 4th Street bridges over Mission Creek, and streets that cross the freeway cut.

**Expected:** a bridge is as high as it is, and a freeway overhead is overhead.

## Done when

- Decks downtown come from the 2023 laser survey, which saw them from above. A test compares ten with the ground beside their ends: no step over 0.4 m where a bike rides on.
- Two decks on top of each other, as on the Bay Bridge, are both there. Only the upper can be measured; the lower is assumed and said to be.
- Nobody can ride on to a freeway, and nobody below one is lifted on to it.
- Drawing them stays within the allowance in the cycle record.
