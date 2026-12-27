# Research 11: New York's data

Counted 2026-12-27 for the box we use: south 40.6945, west -74.0085, north 40.7345, east -73.955. Numbers from [the audit](data/new-york-pilot-audit.json), which `npm run data:audit -- --city new-york` repeats. What each is used for: [ADR 0002](../adr/0002-data-and-licences.md), points 16 and 17.

**In short: better records of bikeways, limits, trees and roofs than either other city, no public list of traffic lights, and bridges that no survey from the air sees whole.**

| What | Source | Holds | Watch out |
|---|---|---|---|
| Bikeways | NYC DOT, `mzxg-pwib` | 2,212 pieces in use: 940 protected or off the road, 770 lanes, 486 shared | Sides are named by the direction a line was drawn, not by compass. Pieces of a few metres |
| Speed limits | NYC DOT, `5mad-ntua` | 5,652 pieces; 0 means none on record. 3,857 are unsigned | Unsigned streets carry the city's own limit: 25 mph since 7 November 2014 by the list's note |
| Stop signs | NYC DOT, `qt6m-xctn` | 948 standing | A point in feet beside the kerb and the way its face looks. The driver it speaks to goes the other way |
| Traffic lights | None published | 1,188 points on OpenStreetMap | So the map's, and the game says so |
| Buildings | NYC OTI, `5zhs-2jue` | 16,286, of which 16,267 have a roof height | One outline, one height: a tower on a wide base becomes as wide as its base |
| Trees | NYC Parks, `hn5i-inap` | 25,408 standing, with species and trunk | No height. Those in parks are listed too |
| Ground | USGS 1 m, 2 x 2 tiles | All of it | The river is 1.6 m below zero in it, which makes it water in the game. Some of a bridge's approach is kept as ground |
| Bridges | USGS laser survey `NY_NewYorkCity`, 2014 | Every deck, from above | See below |

On OpenStreetMap in the same box: 2,794 pieces of road, 74% with a number of lanes, 85% with a limit; 294 separate cycleways; 484 pieces with any word on parking, so most parked cars are assumed.

## Reading a suspension bridge from the air

1. **Trusses, cables and trains stand above the deck, and nothing stands below it.** The first fit took the middle reading, and gave paths of 45% and 71%. Taking a low reading, one in five below the curve, over 90 m each way gives 5% on the spans.
2. **One curve cannot follow 2 km.** Each place is fitted to the stretch around it.
3. **A path can hide the roadway below it.** On the Williamsburg Bridge the outer roadways read as high as the path above them, and cars drove on the bikeway. There the roadway takes the height of the one beside it, which nothing hides.
4. **An approach is half ground, half bridge.** The deck never runs just under the ground, and climbs no steeper than 6.5%, which is **our assumption**, not a survey.

5. **A deck can be missing altogether.** Houston Street crosses the sunken FDR on one, and the survey shows the highway. Where the map has a highway in a tunnel, the ground now runs from rim to rim.
6. **A street by a bridge can take the height of a railway above it**, as Broadway did. It may now rise above the ground survey only by what a 6.5% slope from 45 m away allows.

Heights we end with: 42 to 49 m at the top of the paths. No drawing of the bridges was compared.

## Not checked

Dated photos of any street. Whether signs on record still stand. How old each bikeway record is beyond its year.
