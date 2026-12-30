# Fidelity matrix

What the real street has and what the game shows. The counterpart of Quillody's parity matrix: reality is the product we compare with.

- **none**: not shown. **partial**: shown with a stated gap. **done**: shown and passed a `fidelity-check` skill run, which is linked.

| Feature | Matters because | Best source | Status |
|---|---|---|---|
| Ground and grade | Effort, route choice | USGS 1 m | partial: 9 of 10 sampled blocks within 1 point; Palm Lane is off by 5 where the survey sees a wall |
| Road and junction shape | Everything | OpenStreetMap | partial: centre lines real, corners approximate, widths inferred (median 1.4 m narrower than the city's kerbs; up to 7.9 m too narrow in the Sunset) |
| Travel lanes and directions | Stress, traffic | OpenStreetMap | partial: from the map, transit lanes, turn bans and streets closed to private cars included, part-time one-ways not; sampled again on the [larger map](../critiques/cycle-2-larger-map.md) |
| Bikeway type and barrier | Stress | DataSF | partial: city record by class and direction; how it ends at a junction is unknown; 208 of 2,590 records not joined, and 68 streets beside one are `unknown`; about 650 m downtown drawn twice; Slow Streets not shown |
| Speed limits | Traffic | DataSF | partial: used for the speed of cars, with date; not drawn as signs |
| Kerbs, islands, sidewalks | Where you can ride | DataSF (2014, 2016) | partial: raised sidewalks with kerbs, rounded corners and ramps, all drawn by rule; no islands or real kerb lines |
| Traffic signals | Right of way | DataSF; timings assumed | partial: places recorded, timings assumed |
| Stop signs | Right of way | DataSF | partial: placed per approach from the city list; 134 of 4,025 records not placed; corners near one downtown are "not known". Rules for divided streets were audited, the last fix was not |
| Crosswalks | People crossing | DataSF, partly | partial: at marked junctions, one pattern |
| Streetcar tracks | Wheel hazard | OpenStreetMap | partial: drawn, warned about; no wheel hazard in play |
| Parked cars | Doors, sight lines | To be found | partial: where parking is mapped or assumed, facing the way of the traffic, none at medians ([BUG-51](../bugs/bug-51-parked-cars-face-the-traffic.md)); cars invented, none at an angle |
| Buildings | Finding your way | Downtown: OpenStreetMap, heights from the USGS laser survey of 2023. Elsewhere: DataSF (2010) | partial: downtown in several heights, the ten tallest checked by test, 13 thin parts taken for cranes or poles and left out; elsewhere outlines and one height of 2010 |
| Roof shapes, facades | Recognition | Inferred | partial: since [cycle 9](../cycles/cycle-9-photoreal.md) drawn to suit the record's year, use, floors and walls where a city has them, by kinds of building for each city; still invented, not copies. The mural on Duboce is on record; its picture is our own |
| Lamp posts, poles, wires, bins, hydrants on streets | Look | None used | invented: placed by rule, clear of lanes and paths, in each city's own shapes since [cycle 9](../cycles/cycle-9-photoreal.md); some assumed (Saskatoon's hydrant and signal colours) |
| Street trees | Look, shade, finding your way | DataSF | partial: place, species and trunk from the city list, drawn as 18 kinds; height and width estimated, crowns pruned by us; moved off the road where our street is too wide, and 276 records left out, many on medians we do not draw ([record](../cycles/cycle-3-trees.md)) |
| Park trees | Look, finding your way | USGS laser survey of 2023; kinds assumed | partial: place, height and width measured, some trunks moved off paths. 76% and 90% of the trees mapped one by one in Alamo Square and Duboce Park have their own within 5 m; 34% and 24% by chance ([record](../cycles/cycle-2-parks.md)) |
| Park ground, courts, fences, furniture | Look, finding your way | OpenStreetMap | partial: what the map has; heights assumed; colours by eye |
| Shops and landmarks | Finding your way | OpenStreetMap | partial: searchable, with date; names on shop fronts, on a wall chosen by us; 29 sights modelled by eye ([FRQ-59](../frq/frq-59-san-francisco-landmarks.md)). 2 of 20 sampled places wrong, 3 unsettled ([record](../cycles/cycle-2-places.md)) |
| Cars | Stress | Volumes assumed | partial: volumes assumed; twelve bodies from real models, without makes; the mix by city is assumed |
| Buses and streetcars | Stress, hazards | To be found (Muni schedules) | partial: buses have their own shape but behave as large cars, no routes or stops; no streetcars |
| Cyclists and people | Life, hazards | Volumes assumed | partial: people from scanned models since [cycle 9](../cycles/cycle-9-photoreal.md); how many, and what they do, is assumed; bikes made up |
| Road surface | Comfort, tracks | OpenStreetMap | partial: photographed surfaces; which street has which, and every crack, patch, trench, manhole, tyre track and oil stain, is invented |
| The bay, piers, bridges and freeways | Finding your way, slopes | OpenStreetMap; USGS laser survey of 2023 | partial: level bay, decks at their surveyed height, the Bay Bridge modelled by eye; tunnels left out and named ([critique](../critiques/cycle-3-downtown.md)) |
| Lakes, sea and beach | Finding your way | OpenStreetMap; the sea from ground height | partial: small waves, no tide |
| Wind, fog, dusk | Feel, visibility | None used | partial: any hour of the day with the sun in its true place for the season; each city's own weather, or one the player picks, judged by eye ([FRQ-70](../frq/frq-70-each-citys-own-weather.md)); no rain, no wind in the riding |

## Saskatoon

Checked by the builder, not by an independent critic: [critique 2](../critiques/cycle-2-saskatoon.md). The southeast was checked by an independent critic against the city's sign layers and the map, without photos: [cycle 13](../cycles/cycle-13-southeast-saskatoon.md#critique). Rows not listed are as in San Francisco.

| Feature | Source | Status |
|---|---|---|
| Ground and grade | NRCan lidar, 2021; 2022 in the southeast | partial: 13 of 13 blocks within 1 point of the 2019 flight |
| Bridges | NRCan lidar, 2021 and 2022 | partial: four crossings at their surveyed height; everything below the roadway is invented |
| Travel lanes and directions | OpenStreetMap | partial: lanes differ from the city's count on 7% of blocks |
| Bikeways | OpenStreetMap | partial: signed on-road routes largely missing; the game says "on the map" |
| Speed limits | City | partial: 8% differ from the map |
| Traffic signals | City; timings assumed | partial: 66 of 67; button signals not simulated |
| Stop and yield signs | City | partial: unverified for most stops; unknown where records are missing or disagree |
| Buildings | OpenStreetMap, NRCan lidar | partial: 63% within 2 m of mapped heights; buildings newer than both surveys, such as Nutrien Tower, have the map's height ([BUG-52](../bugs/bug-52-nutrien-tower-missing.md)) |
| Shops and landmarks | OpenStreetMap | partial: searchable, with date; names on shop fronts; no sample checked; 14 sights modelled by eye ([FRQ-60](../frq/frq-60-saskatoon-landmarks.md)) |
| Trees | NRCan lidar, 2021 and 2022 | partial: inferred from the height of crowns |

## New York

Checked by independent critics against a second record, not against photos: [critique](../critiques/cycle-3-new-york.md). Rows not listed are as in San Francisco.

| Feature | Source | Status |
|---|---|---|
| Ground and grade | USGS 1 m | partial: a few streets far too steep, up to 21%, where the survey misreads them |
| Bridges | USGS laser survey, 2014; towers and cables by eye | partial: decks at their surveyed height; towers, cables and trusses modelled by eye, Williamsburg's not looked at |
| Travel lanes and directions | OpenStreetMap | partial: 74% of ways have a lane count; not checked |
| Bikeways | City; side from OpenStreetMap | partial: side assumed on 2.4 km, and said to be; lanes against the cars missing on a few streets |
| Speed limits | City | partial: 1% differ from the map |
| Traffic signals | OpenStreetMap; timings assumed | partial: the city publishes no list |
| Stop signs | City | partial: 255 street ends unknown; 21 signs known to be missing |
| Buildings | City; year, floors and use from city records (16,683 buildings, a year for 16,397) | partial: one outline and one height each |
| Landmarks | City outlines and roofs; shapes by eye, spires from published heights | partial: 23 modelled ([FRQ-61](../frq/frq-61-new-york-landmarks.md)), four of them without a photo to compare; not judged by anyone else |
| Trees | City, with species and trunk | partial: height inferred |
| Parked cars | Nearly all assumed | partial: mapped on 20 of 279 km |

## Baku

**In the game, and not checked on the street.** At 20 random places 78 of 80 facts could not be verified, 1 was right and 1 wrong ([round 2](../critiques/baku-round-2.md)). Planned in [the Baku lifecycle](../cycles/baku-lifecycle.md); sources from [research 7](../research/07-baku-data.md), counted for one central box on 2026-12-27. Licences: [CHORE-1](../chores/chore-1-licences-for-baku.md). Open photos settled 1 of 56 exact rows at the hard places ([research 7, photos](../research/07-baku-photos.md)). There is no official record for any row, so a check here rests on dated photos and on a second height source.

| Feature | Source | Status |
|---|---|---|
| Ground and grade | Copernicus 30 m radar, fitted to the streets, which also gives the band; NASADEM and AW3D30 only check | partial: an estimate everywhere. On the built pack the plain number is within 1 point at 9 and 11 of 20 blocks, and the band holds at 15 and 14 of 17, against [two sources kept out](../research/07-baku-heights.md). The gate of 1 point at 9 blocks in 10 is out of reach: hills are estimates |
| Travel lanes and directions | OpenStreetMap | partial, unverified: a lane count on 31% of street length; 82% one-way |
| Bikeways | OpenStreetMap | partial, unverified: 10.0 km on streets and 14.3 km apart; no width or barrier; 3.0 km are two-way on a one-way street |
| Speed limits | OpenStreetMap; the law's default where nothing is posted | partial, unverified: unknown on 54% of street length |
| Traffic signals, stop and give-way signs | OpenStreetMap | partial, unverified: nothing mapped at 77% of junctions |
| Buildings | OpenStreetMap | partial, unverified: 52% have neither a height nor a number of floors |
| Trees | OpenStreetMap, or an open canopy height map | partial, unverified: 353 trees mapped one by one; the canopy map sees a tree at 49% of them |
| Sea and shore | OpenStreetMap coastline; the level from one dated source | partial, unverified: the Caspian lies near -28 m |
| Streets for walking, steps, underpasses | OpenStreetMap | partial, unverified: 7.7 km of pedestrian streets say nothing about bicycles |
| Shops and landmarks | OpenStreetMap; landmarks by eye from dated photos | partial: the towers, the double gate and the walls were compared with photos. Ten more are built since cycle 11, Government House among them ([FRQ-62](../frq/frq-62-baku-landmarks.md)), and the Crescent Hotel ([FRQ-68](../frq/frq-68-the-crescent-hotel-in-baku.md)); the Palace of Happiness is not |
