# FRQ-71: Southeast Saskatoon

Status: built in [cycle 13](../cycles/cycle-13-southeast-saskatoon.md), 2026-12-30. Requested 2026-12-29 by Matt: "can we start building more of saskatoon, specifically the southeast corner of the city". Requirements: CITY-1, CITY-3, SPEED-1. Size: one cycle.

## Why

The map held downtown, the river and Broadway: 7 square kilometres. The southeast is where many people in Saskatoon live, and looks like nothing else in the game: wide crescents, bungalows of the 1960s, two-storey houses behind their garages, ponds, and the edge of the prairie.

## What was asked, and how it was read

"The southeast corner" has no line on a map. It was read as everything east of Broadway and south of 8th Street, out to the newest houses:

| Box | From, to | Holds |
|---|---|---|
| The river, as before | 52.1135 to 52.1345, -106.683 to -106.64 | Downtown, the riverbank, Broadway |
| Southeast | 52.0855 to 52.119, -106.6585 to -106.536 | Haultain, Holliston, Brevoort Park, Greystone, Wildwood, Queen Elizabeth, Avalon, Adelaide, Nutana Park, Eastview, Lakeview, Lakeridge, Briarwood, Rosewood |
| Stonebridge | 52.0715 to 52.0856, -106.641 to -106.602 | Stonebridge |

The boxes meet, so one can ride from the Bessborough to Rosewood without a gap.

## Where the facts come from

- **Streets, outlines, paths, ponds:** OpenStreetMap. **Signs, lights, limits:** the city's street record. Both as before.
- **Ground, heights, trees:** the flight of 2021 used downtown ends near Clarence Avenue. East of it, Natural Resources Canada's flight of 2022, the same product under the same licence. Where both looked, their ground differs by 4 to 12 cm (medians), so no step shows. One survey for each place, in a fixed order, with a line between them ([ADR 0002](../adr/0002-data-and-licences.md)).
- **Age of the houses:** the city's neighbourhood profiles of 2025, from the census of 2021. Only which years are usual in a part of the city: what one house looks like is invented.

## Not in it

- Exhibition, Willowgrove, the university's east side, and all but the southern edge of Brighton and College Park; the airport and everything west and north. Next boxes, if wanted: the pipeline now takes a list.
- Circle Drive and Highway 16 are drawn and crossed, never ridden: no bike may.
