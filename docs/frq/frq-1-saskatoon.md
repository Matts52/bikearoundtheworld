# FRQ-1: A map of Saskatoon

Status: done in [cycle 2, Saskatoon](../cycles/cycle-2-saskatoon.md), 2026-12-26. No independent critic and no local has checked it. Requirement: CITY-3 (a second city built by the same pipeline).

## Request

Ride Saskatoon as well as San Francisco, and choose the city when starting.

## Today

The game knows one city, and San Francisco is written into the code:

| Where | What is fixed |
|---|---|
| `pipeline/pilot-area.ts`, `download.ts`, `build.ts` | One area, one folder, DataSF table names and fields |
| `pipeline/build.ts`, `src/route/stress.ts`, `src/sim/traffic.ts` | 25 mph where no limit is known |
| `src/world/evidence.ts`, `src/ui/scout.ts` | DataSF and USGS as the named sources and credits |
| `src/ui/main.ts` | The pack name, the title screen, the Wiggle and the start points |
| `src/app/save.ts` | Saved routes, rides and found places do not say which city they belong to |

The rest helps: the pack format, lane graph, router, traffic and drawing take any pack that fits the format.

## What the data looks like

Counted live from OpenStreetMap on 2026-12-26 for one central box (south 52.115, west -106.690, north 52.135, east -106.640): downtown, the river and Nutana.

| What | Count | Meaning |
|---|--:|---|
| Buildings | 7,536 | Good outlines |
| with a height, with a number of floors | 69, 183 | **Almost no heights** |
| Main and residential road pieces | 616 | |
| with a speed limit, with a lane count | 349, 339 | A little over half |
| with any cycleway tag | 24 | Few lanes, or few mapped: the number cannot tell which |
| Signal points, stop signs | 282, 29 | Stop signs are mostly unmapped |
| Named shops, sights and similar | 566 | Enough for [FRQ-4](frq-4-places-and-landmarks.md) |

- **Ground:** Natural Resources Canada lists a [1 m lidar set](https://datacube.services.geo.ca/stac/api/collections/hrdem-lidar), `SK-Saskatoon_2019-1m`, under the Open Government Licence - Canada 2.0. It has bare-earth and surface models, so building heights could be **inferred** from the difference, as of 2019. That it covers the whole box is not checked.
- **City records:** the city says its [open data](https://www.saskatoon.ca/services-residents/connect-your-city/open-data) is free to use, re-use and redistribute. Which sets exist for bikeways, signals, stop signs and trees, and their exact licence text, is **not checked**. San Francisco leans on such records for stress and right of way, so this decides how good Saskatoon can be.

## Scope

1. Run the `data-audit` skill for Saskatoon and pick a pilot area. Suggestion: downtown, Broadway and the riverbank paths, joined by the bridges.
2. Move everything in the first table into settings for each city: area, sources, default speed, credits, start points and suggested rides.
3. Give saved data a city, and treat everything saved so far as San Francisco's.
4. Build the pack, then add a city choice to the menu ([FRQ-6](frq-6-better-menus.md)).

## Watch out

- **Bridges matter here.** Bare-earth lidar leaves them out, and every river crossing depends on one.
- Saskatoon needs its own default speed limit, with a source, and km/h on screen from the start.
- Missing stop signs must show as unknown, not as "no stop sign".
- New licences and thanks go in [ADR 0002](../adr/0002-data-and-licences.md), with one source for each property.

## Done when

- The same commands build either city, and the San Francisco pack is byte for byte what it was before.
- A route across the river can be planned and ridden from end to end.
- Routes, rides and found places saved before the change still open, under San Francisco.
- The `fidelity-check` skill has been run on Saskatoon and its error rate is written down.

## Questions for the player

- Which part of Saskatoon first? Do you know it well enough to check it? That would be a first: nobody can check the Wiggle in person.
- Is summer enough, or is winter riding part of the appeal?

Not answered yet. Cycle 2 assumed the suggested area and summer.
