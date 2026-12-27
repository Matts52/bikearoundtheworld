# Research 5: Saskatoon, from public data

Counts taken 2026-12-26 by `npm run data:audit -- --city saskatoon`; the saved result is [saskatoon-pilot-audit.json](data/saskatoon-pilot-audit.json) (dated in UTC).

## Pilot area

Downtown, the riverbank paths, Nutana and Broadway down to 8th Street: 2.9 by 2.3 km. It holds three crossings a bike can use: University, Broadway and Traffic Bridge, plus the path beside the Idylwyld freeway.

## Sources

| Need | Source | In the area | Watch out |
|---|---|--:|---|
| Streets, lanes, one-ways, paths, water, buildings' outlines, crosswalks | OpenStreetMap, ODbL | 607 roads, 361 with a lane count; 6,434 buildings | Only 68 buildings have a height |
| Bikeways | OpenStreetMap | 25 roads with a cycleway tag | The city's guide knows more signed routes; see below |
| Speed limits, signals, stop and yield signs | City of Saskatoon, [Road Network - Divided](https://opendata.saskatoon.ca) | 2,227 pieces | A code at each end of a piece says who must stop. Rows carry no dates; the list was last changed 2024-09-09 |
| Ground, bridge decks, trees, most building heights | [Natural Resources Canada, HRDEM lidar](https://open.canada.ca/data/en/dataset/957782bf-847c-4644-a757-e383c0057995), 1 m, flown 2021 | all | **Bare earth leaves out bridges**, and cuts away the solid ends they stand on. It also keeps the Idylwyld overpasses as ground, so 19th Street climbed over the freeway until corrected |
| Tower heights | The same, flown 2019 | part | **The 2021 surface leaves out anything more than about 38 m high.** 2019 has the towers, but stops short of the south-east |
| Far land | Natural Resources Canada, MRDEM, 30 m | all | |

**Default speed.** 50 km/h, from the city's [residential speed review of June 2021](https://www.saskatoon.ca/engage/speed-limit-review); a committee [turned down 40 km/h](https://globalnews.ca/news/8175223/reduced-speed-limit-no-go-saskatoon) that September. The bylaw's own text was not read. It is hardly needed: 101 of 102 street km have a posted limit.

**50 km/h is 31 mph**, which falls in the 30 mph row of the stress tables, so an ordinary residential street scores 3, "busy". In San Francisco, at 25 mph, the same street scores 2. The tables allow a lower score with a traffic count, and the city record has some: backlog.

**Sidewalks.** [Bicycle Bylaw 9705](https://www.saskatoon.ca/sites/default/files/documents/city-clerk/bylaws/9705.pdf) (2020): nobody over 13 on a sidewalk, except signed shared paths and bridges.

**Protected lanes** on 23rd Street downtown were [ordered removed in 2025](https://www.ctvnews.ca/saskatoon/article/those-controversial-downtown-bike-lanes-are-being-torn-down/). The map no longer has them.

## Not used

The city's server also answers for sign points, signals, lane counts and a cycling guide. The city does not list these as open data, so nothing from them is in the pack. They were looked at once, to check our work: [critique, Saskatoon](../critiques/cycle-2-saskatoon.md).

## Still missing

Lane and kerb widths, parking (95% assumed), signal timings, winter, street-name signs as they look there, and any person who has checked a street outside.
