# FRQ-43: The city from far and above

Status: built in [cycle 9](../cycles/cycle-9-photoreal.md), waiting for the player's verdict. Before: requested, 2026-12-27, as part of [FRQ-34](frq-34-photoreal-city.md). Requirements: CITY-1, CITY-3. Owners: `geospatial-engineer` agent, then `rendering-engineer` agent. Size: large. Builds on [FRQ-27](frq-27-detail-by-distance.md) part D, which stands plain blocks to the horizon.

## Request

From Twin Peaks, or from the riverbank in Saskatoon, see the city, not bare ground. Open the game with it.

## Today

Buildings stand to 950 m. Beyond is ground in one of a few plain colours, with real hills. From a hilltop the city ends.

## Scope

| Part | What changes |
|---|---|
| **A. A roof colour for each building** | One colour read from public aerial photographs in the pipeline, and used near as well as far |
| **B. Ground seen from the air** | An evened-out aerial picture for far ground, a few hundred metres and more away. Never under the wheels |
| **C. Towers with windows** | A cheap window pattern on far blocks, lit at dusk |
| **D. A short flight in** | From above the city to the ride's start while it is made ready. **It covers a wait and never adds one:** any key skips it, and it ends when the ride is ready |
| **E. What is beyond the map** | The bay and the ocean, the prairie's flat edge and long sky |

## Resources

- United States: NAIP, on [AWS](https://registry.opendata.aws/naip/), [Planetary Computer](https://planetarycomputer.microsoft.com/dataset/naip) or [USDA](https://naip-usdaonline.hub.arcgis.com/). The reference credits it as public domain. **We have not read its terms.**
- Saskatoon: **nothing found yet that we may ship.** Ask the city ([CHORE-24](../chores/chore-24-what-records-say-about-buildings.md)). Until then, roof colours there stay invented.

## Watch out

- **An aerial picture is a dated record.** Name its year beside the building's.
- Not from Google, Apple, Bing or Esri, as pictures or by eye.
- Photographed cars, shadows and trees lie flat on the ground: use it only where they cannot be told.
- Flights make some people sick. Reduced motion shows a still.
- [FRQ-25](frq-25-instant-start.md) comes first: the title in one second.

## Done when

- Pictures from Twin Peaks, Alamo Square and the Broadway Bridge show a city to the horizon.
- Sampled roofs match a dated photograph in colour, by a share that is written down.
- Two draw calls and 5 MB at most for everything beyond the near tiles.
- Press to riding is no slower than before.

## Not tested

Any of it. How well one colour can be read under trees and shadow is unknown.
