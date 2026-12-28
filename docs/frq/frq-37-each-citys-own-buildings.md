# FRQ-37: Each city's own buildings

Status: built in [cycle 9](../cycles/cycle-9-photoreal.md), waiting for the player's verdict. Before: requested, 2026-12-27, as part of [FRQ-34](frq-34-photoreal-city.md). Requirements: CITY-1, CITY-2, CITY-3. Owners: `rendering-engineer` agent for shapes, `geospatial-engineer` agent for facts. Size: large. Part A can start now, after [BUG-24](../bugs/bug-24-san-francisco-houses-in-saskatoon.md).

## Request

"Every city looks the exact same." A street in Saskatoon should look like Saskatoon, a street in the Mission like the Mission, and one house unlike the next for a reason.

## Today

`raise` in `src/render/buildings.ts` chooses a look from size, height and the building's number. The city is asked one thing, `walkUps`, which New York sets to lose San Francisco's garages, bays and pitched roofs. Walls are flat cards with windows drawn on them; bays, cornices and awnings are real shapes. The pack keeps an outline and a height.

## Scope

| Part | What changes | Size |
|---|---|---|
| **A. A style sheet for each city** | Colours, wall materials, roof kinds, window kinds, ground floors, entrances and what stands in front, as data. A new city must bring one | Medium |
| **B. Facts choose the style** | Use, year, storeys and construction from [CHORE-24](../chores/chore-24-what-records-say-about-buildings.md). Chance only fills what no record says | Medium |
| **C. Fronts with depth** | Windows set back 10 to 20 cm with frames and sills; real doors with steps; cornices, bays, porches, fire escapes where the style has them. Near the rider only: further off, the slope picture is enough | Large |
| **D. True roofs** | Pitched, hipped or flat from the survey, if [RQ-13](../research/13-realism-resource-library.md#rq-13-can-the-surveys-tell-a-pitched-roof-from-a-flat-one) says it can be told. Eaves, chimneys, vents | Medium |
| **E. Say how it is known** | The panel for a building: "Built 1908, 3 storeys, wood: assessor's roll 2025. Colours and windows are invented" | Small; with [FRQ-12](frq-12-a-source-for-each-fact.md) |

**First sketches of the sheets.** From general knowledge, to be corrected with dated photographs before anything is built:

| | San Francisco | Saskatoon |
|---|---|---|
| Homes before 1915 | Wooden, 2 to 3 storeys, wall to wall, bays, cornice or gable, steps up to the door, many colours | Two storeys, gabled, porch, lap siding, apart from its neighbours |
| 1920 to 1945 | Plaster over one garage, arched window, tile edge | One and a half storeys, steep roof, brick or plaster below |
| 1945 to 1980 | Plain plaster boxes, two garages | Bungalow, low roof, wide window, side door, garage on the back lane |
| Apartments | Four to six storeys, plaster or brick, fire escapes | Three storeys, brick and plaster, balconies |
| Shops | Tall glass, tiled base, awnings, flats above | One and two storeys, brick, flat front |
| In front | Steps and a tree well | Lawn, hedge, path, elm |

## Resources

- Records: [assessor's roll](https://data.sfgov.org/d/wv5m-vpq2) and [use codes](https://data.sfgov.org/d/pa56-ek2h), [historic status](https://data.sfgov.org/d/3tsw-4idn), [OpenStreetMap roofs and materials](https://wiki.openstreetmap.org/wiki/Simple_3D_Buildings).
- Photographs to look at, not to keep: Mapillary and Wikimedia Commons, as [ADR 0002](../adr/0002-data-and-licences.md) point 7 allows. **Not Google Street View.** Best of all, Matt's own.
- Surfaces by city: [research 13](../research/13-realism-resource-library.md#surfaces).

## Watch out

- **Do not copy a private home.** Styles are for a kind of house, a year and a street. Only landmarks are modelled one by one.
- **"Built 1908" may be a guess in the roll itself.** The city's own note says the year "can be blend of original and newer construction".
- A parcel is not a building: condominiums hold many parcels, some parcels many buildings.
- Outlines and heights are true and stay so. Depth goes inwards from the wall, or by no more than a cornice's width.
- Triangles: buildings are already 396,000 to 737,000 a frame.

## Done when

- With words hidden, people who know the cities name the right one ([CHORE-25](../chores/chore-25-a-test-of-realism.md)).
- At 20 sampled homes a city, storeys, roof kind and wall material match a dated photograph more often than today's, with both shares written down.
- The panel tells fact from invention at any building.
- A city without a style sheet fails the build.

## Not tested

The sheets above have been checked against nothing. The join from parcel to building has not been tried.
