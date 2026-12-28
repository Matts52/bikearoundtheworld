# BUG-26: Lawns drawn as concrete, up to 6.5 m wide

Status: fixed in [cycle 9](../cycles/cycle-9-photoreal.md), no test of its own. Before: open, found 2026-12-27 by looking at pictures, then in the code, then counted. Severity: medium; worst in Saskatoon. Owner: `rendering-engineer` agent for the picture, `geospatial-engineer` agent for the width. Size: small.

## What happens

Wide bare strips the colour of concrete lie beside streets and lanes where a real street has grass. On the lane in picture 5 [here](../research/realism-today.jpg) they are wider than the lane, with trees standing in them.

**Expected:** a sidewalk as wide as a sidewalk, then grass or garden to the wall. Beside a lane, usually no sidewalk at all.

## To reproduce

Saskatoon at -106.6500, 52.1150, an unnamed service lane, or Main Street.

## Why

`sectionOf` in `src/world/section.ts` calls all the room between the road's edge and the nearest building "sidewalk", from 1.5 to 6.5 m, and 3 m where no building is near. For service lanes the lower limit is 0.6 m and the upper one is the same. `src/render/paint.ts` then fills that width with `COLOUR.sidewalk`.

It suits San Francisco and New York, where sidewalks mostly do reach the wall. It does not suit a city of front lawns. Average of both sides, by length of street, short links inside junctions left out:

| | Length | Middle width | Over 3 m | Over 5 m |
|---|--:|--:|--:|--:|
| San Francisco, streets | 480 km | 4.6 m | 81% | 36% |
| San Francisco, lanes | 11 km | 2.9 m | 22% | 6% |
| **Saskatoon, streets** | 98 km | **5.7 m** | 89% | **58%** |
| Saskatoon, lanes | 40 km | 2.5 m | 45% | 11% |
| New York, streets | 276 km | 4.8 m | 88% | 40% |
| New York, lanes | 4 km | 4.8 m | 74% | 28% |

A real sidewalk on the prairies is perhaps 1.5 m, with grass on one or both sides. That is general knowledge, not a measurement.

## Where to start

1. Look for a true width first: OpenStreetMap's `sidewalk` tags and separately mapped footways, or the City of Saskatoon's sidewalk records. Count what they hold.
2. Failing that, a usual width for each city in `src/world/cities.ts`, with the rest of the room drawn as lawn or paving, and marked as assumed.
3. **Room to walk and what it looks like are two things.** People on foot, trees, lamps and kerb ramps are placed by this width (`src/world/walks.ts`, `standing.ts`, `pavement.ts`). Change the picture first and leave their numbers alone; then check them.
4. No sidewalk colour beside service lanes: gravel or grass.

## Done when

- Picture 5's place shows grass up to the lane, and Main Street shows sidewalk and lawn.
- San Francisco is unchanged where buildings stand at the back of the sidewalk.
- Nobody walks, and nothing stands, on a lawn by mistake (the tests for walks and standing pass).
- "About this street" says the sidewalk's width is assumed where it is.

## Not tested

No fix has been tried. The averages include the middle strips of divided streets, which are not sidewalks.
