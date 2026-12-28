# CHORE-4: Baku in the data audit, and its area

Status: done, 2026-12-27, except that four of the ten random features have no open photo and four more could not be settled by one. A first count, or `-- --fresh`, takes about half an hour, because Wikimedia Commons limits questions; later runs keep that part and take under a minute. Stage 0 of [the Baku lifecycle](../cycles/baku-lifecycle.md). Owner: the `geospatial-engineer` agent.

## Why

The counts in [research 7](../research/07-baku-data.md) were made by throwaway scripts that nobody reviewed. The `data-audit` skill asks for counts anyone can run again. And the area is not settled: FRQ-10's box cuts the Flame Towers in two and has 28 May station on its edge.

## Scope

1. **Choose the area.** It must hold 28 May station, the Old City, all three Flame Towers, the funicular and the seafront between them. A suggestion to start from: south 40.358, west 49.820, north 40.384, east 49.862, about 3.6 by 2.9 km.
2. **Add it** to `pipeline/pilot-area.ts` and to `scripts/data-audit.mjs`, with a count for every row of research 7 that a later decision rests on: speed limits, lanes, one-ways, bikeways by kind and direction, junctions with nothing mapped, steps, pedestrian streets, names, buildings by what is known of their height, trees.
3. **Count what research 7 could not**: laser points from orbit inside the area, and open street photos with a date, by year.
4. **Spot-check** ten features chosen at random against a photo, as the skill's step 5 says.

## Done when

- `npm run data:audit -- --city baku --write` runs in under a minute and saves its result.
- Research 7 quotes the script's numbers. Where they differ from the throwaway counts, it says why.
- The area and the reason for each edge are written down.
- `npm run data:get` and `npm run data:build` still work for the other two cities. Listing an area must not make the build expect a city file that does not exist yet.

## Watch out

- The Grand Prix runs through this area on 24 to 26 September 2027. Do not take the map then ([CHORE-8](chore-8-map-date-and-refresh.md)).
- A larger area means more of everything unknown. Count before promising.
