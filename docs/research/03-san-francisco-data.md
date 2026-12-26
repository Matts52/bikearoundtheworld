# Research 3: The real city, from public data

Counts taken 2026-12-26 by `npm run data:audit`; the saved result is [sf-pilot-audit.json](data/sf-pilot-audit.json).

## Pilot area

The Wiggle, the eastern Panhandle, Market Street and Valencia to about 19th: 2.6 by 1.8 km. In nine sampled points the ground runs from 7 to 133 m, and the famous route exists to avoid the hills. It has every kind of bikeway, streetcars, one-way arterials and a freeway ramp. **If it works here, the idea works.**

## Comparison of cities

OpenStreetMap, one central area of about 4 km² each. "Height" is an explicit height tag.

| Area | Buildings | With height | Roads with speed | Roads with a cycleway tag |
|---|--:|--:|--:|--:|
| **San Francisco, the Wiggle** | 8,521 | 87% | 42% | 66% |
| Brooklyn | 6,100 | 99% | 66% | 60% |
| Amsterdam | 10,483 | 85% | 100% | 29% |
| Cambridge MA | 5,257 | 0.5% | 97% | 84% |
| Toronto | 2,707 | 2% | 88% | 55% |
| Montreal | 8,812 | 0% | 98% | 75% |

A low cycleway share can mean no lanes or no mapping; the number cannot tell which. San Francisco is a strong choice, mainly because of the city's own data below. No OpenStreetMap road in the pilot area has a width.

## Sources for San Francisco

[DataSF](https://data.sf.gov) publishes these under the Public Domain Dedication (PDDL), which allows any use.

| Need | Source | In the area | Watch out |
|---|---|--:|---|
| Ground | [USGS 3DEP](https://www.usgs.gov/3d-elevation-program), 1 m, public domain | all | Bare earth: no bridges or tunnels. Download tiles; the point service is unreliable |
| Building shape and height | `ynuv-fyni` | 8,497, all with height | Describes **2010**; newer buildings are missing or wrong. Median roof height, no roof shape |
| Bikeways | `ygmz-vaxd` | 385 segments | 229 are Class III, a shared route and not a lane. 63 are Class IV, separated. Some rows repeat |
| Speed limits | `3t7b-gebn` | 782 segments | **558 say `0`, which means the default 25 mph.** `99` is a freeway. Narrow alleys may be 15 |
| Signals | `ybh5-27n2`, `a5zr-cehj` | 135, 7 timed for bikes | Places only; no phase timings |
| Stop signs | `4542-gpa3` | 436 | One row for each sign |
| Kerbs and islands | `emxt-b6yg` | 340 | 2016 |
| Sidewalk widths | `4g86-grxu` | 820 | 2014 |
| Crosswalks | `g9zy-srvv` | 486 | Continental markings only |
| Trees | `tkzw-k3nq` | 10,816 | Some rows may be empty sites. OpenStreetMap has 572 |
| Reported crashes with a bicyclist, 2021 on | `ubvf-ztfx` | 437 | No rider volumes, so **not** a measure of risk |
| Lanes, turns, one-ways, paths, steps, tracks | OpenStreetMap, ODbL | 77% of roads have a lane count | Widths must be inferred |

**Freshness test.** Valencia's lane moved from the centre to the kerb in [May 2025](https://www.axios.com/local/san-francisco/2025/05/09/valencia-street-new-curbside-bike-lane-unveiled). City rows show separated bikeways with parking and posts updated in May 2025, block by block, and OpenStreetMap shows tracks. Both agree.

**Still missing:** kerb-to-kerb and lane widths, signal timings, live traffic, facades, building age. These are inferred and marked, or shown as unknown.

## Why not Google's 3D city?

Google's Photorealistic 3D Tiles look best and are wrong for this game. [Its policy](https://developers.google.com/maps/documentation/tile/policies) forbids prefetching, storing, offline use, and extracting or tracing geometry. We need stored ground and kerbs to ride on. It also [costs from $6 per 1,000 billable events](https://developers.google.com/maps/billing-and-pricing/pricing) past a free allowance, and is one fused mesh, so cars and trees could not be separated from the road. It could at most be an optional online backdrop.

## From lines to streets

- [osm2streets](https://github.com/a-b-street/osm2streets) (Apache-2.0) turns OpenStreetMap into lane and junction shapes. Its authors call the interface unstable, crosswalks are still planned, and the npm package dates from 2023. Use it offline, at a fixed commit, behind our own format.
- SUMO's `netconvert` (EPL-2.0) is the alternative: it imports bike lanes and guesses signals. Cycle 1 tries both on the same junctions.
- [Overture](https://docs.overturemaps.org/guides/buildings/) adds little here, but its merged buildings (ODbL) may help a second city with poor heights.
