# BUG-56: The South Saskatchewan River is not level

Status: fixed in cycle 11 for Saskatoon, 2026-12-28, not yet reviewed; the lakes of San Francisco still have the fault, see the end. Found 2026-12-28, after Matt said the water has a lot of messed-up areas; then measured in the pack. Severity: high; the river is the middle of every Saskatoon ride. Owner: the `geospatial-engineer` agent for the level, the `rendering-engineer` agent for the shore. Evidence: [research 16](../research/16-saskatoon-and-baku-truer-to-life.md).

![River Landing: the water climbs the bank beside Traffic Bridge](bug-56-river-climbs-the-bank.jpg)

## What happens

The river is painted at the ground's own height, and the ground under it is wrong in places. Sampled every 25 m inside the mapped river ring, in the riding box, pack `5bb0b8ce724e`:

| | Height |
|---|--:|
| Median | 472.80 m |
| Lowest | 471.82 m |
| Highest | **490.40 m** |
| More than 0.5 m off the median | 4.7% of samples |
| More than 1 m off | 2.2% |

The worst swell stands 17.6 m above the water around it, at -106.6479, 52.1297 by the east bank near University Bridge. A second, 2 to 4 m high, lies against the Traffic Bridge end at -106.6666, 52.1218: in the picture above the water visibly climbs the bank. Beyond the riding box the same ring runs 9.1 by 11.5 km over the coarse far grid, where heights range over 10.5 m.

**Expected:** a river is flat from bank to bank and falls, slightly and only downstream. The shore is a line, not a smear of half-wet squares.

## To reproduce

`?city=saskatoon&ride=-106.6666,52.1218&look=40`, or `npm run play:shots -- --tour --city saskatoon` and open `place-idylwyld-trail.png` and `place-meewasin-bessborough.png`.

## Why

Saskatoon's pack has no `sea` record, so `Ground.shore` is unset and `isSea` is false everywhere. `levelOf` in `src/render/land.ts` then returns undefined — the comment says it itself: "Elsewhere water lies as high as the ground says". The water is only an OSM area painted onto the lumpy lidar ground. Baku already has the opposite: mapped rings and one level, shore squares cut along the line (`brink` in `src/render/land.ts`), the land ending as high as it came and the water flat. Nothing gives a river that treatment, because `Sea` knows one level, and a river needs a level per reach.

The lidar's own reading of the water surface is mostly good — the median band is within ±0.5 m for 95% of samples — so the level per reach can come from the same survey: the low median of the cells under the ring, held monotone downstream.

## Done when

- Water inside the mapped river ring varies by less than 0.2 m across the river at any point, and never rises downstream. A test on the pack holds it.
- The shore is cut along the mapped ring as Baku's is, with the brink drawn on the land side.
- The pictures at River Landing, Meewasin Trail and both bridges have been looked at again.
- Riders are still held out of the river, and the four bridge crossings stay open (`tests/` already cover the crossings).
- New York's rivers are checked for the same fault and counted, fixed or filed.

## Not checked

- Where the real river surface sat on the day of the 2021 flight, against a gauge record. The level used is the survey's own, named as such.
- Whether the swell at the east bank is the weir. If it is, the weir is real and wants a drop in the level there, not a smoothing-away.

## What was built, cycle 11

`pipeline/water.ts` reads a river from its outline and the height surveys; `pipeline/saskatoon.ts` asks it for the South Saskatchewan.

- **Level.** A line down the middle of the river carries a height at each of about 300 places: the low median of the survey's cells there, never rising downstream, the same from bank to bank. Each says how it is known, `surveyed` or `coarse` (the 30 m grid outside the riding box).
- **The weir** stays a step: 2.56 m in the pack. It is about 600 m north of the riding box. The survey smears it over about 150 m; that it falls within 8 m is ASSUMED.
- **The swell was not the weir.** The 17.6 m at University Bridge and the bulge at Traffic Bridge are the survey's own remains of the bridges, and bank under a rough outline. Within 45 m of a bridge the mapped outline alone counts.
- **Shore.** Cut where the survey sees ground leave the water, not along the rough outline. Real bars and islands stay land. The river is no longer also a lake in `areas`.
- **Bank.** A 3.2 m strip of bare earth in place of Baku's stone brink. INVENTED.

Tests: `tests/water.test.ts`, on a made-up river and on the pack.

### The other cities, counted

Heights every 25 m inside each water outline of more than 50 corners, in the riding box:

| Water | Samples | Median | Highest | More than 0.5 m off |
|---|--:|--:|--:|--:|
| New York, East River | 7,288 | -1.60 m | 2.87 m | 2.0% |
| San Francisco, Blue Heron Lake | 175 | 87.55 m | 129.78 m | 82.9% |
| San Francisco, Mission Creek | 122 | 0.00 m | 3.84 m | 21.3% |
| San Francisco, Middle Lake | 11 | 20.90 m | 22.83 m | 45.5% |
| San Francisco, North Lake | 22 | 18.13 m | 19.94 m | 13.6% |

Not fixed: this change covers Saskatoon only. Strawberry Hill, the island in Blue Heron Lake, lies inside that lake's outline, which would explain most of its row; that was not followed up.

### Measured

Saskatoon, Apple M1 Pro, WebGPU, old build against new: 1 more draw call (510 to 511 on Broadway, 554 to 555 downtown), triangles 0.1 to 0.3% fewer, the same download before the first pedal. **The allowance of +0.3 ms is not proven.** The laptop was busy (load 9 to 29), and two runs of the same old build differed by up to 3.9 ms on the middle frame. By the trail along the river the middle frame was 6.3 and 10.2 ms before, 7.4 and 6.7 ms after.

In San Francisco one ride, `wiggle`, was slower with the new build in the first three pairs, by 0.6 to 1.5 ms. Five more pairs gave a mean of 8.2 ms before and 8.4 ms after, where runs of one build differ by up to 1.8 ms. Measure it again on a quiet machine.
