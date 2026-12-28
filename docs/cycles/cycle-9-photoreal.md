# Cycle 9: a photoreal city to ride freely

Goal: on any street of the four cities, the picture should look like a photograph of that street, and nothing should stand between the player and riding there.

Asked for by Matt on 2026-12-28: photoreal and true to life, by the techniques of [the reference game](../research/12-how-the-reference-does-it.md); no slowing on the sidewalk; drag to look round; a world map as the menu; no route planning; performance work in the same change; short playtests.

![Washington Square North](pictures/cycle-9-washington-square.jpg)

## Items

| ID | P | Item | Accepted when |
|---|---|---|---|
| P-1 | 1 | Light, sky and time of day: FRQ-35, 45, 47 | A white wall in the sun and a pale one differ; shade has a direction |
| P-2 | 1 | Photographed roads, walks, kerbs and water: FRQ-36, 30, BUG-18, 21, 26, 27 | No flat colour within 50 m of the rider |
| P-3 | 1 | Each city's own buildings, with rooms and shop fronts: FRQ-37, 38, BUG-24, 25 | No house of San Francisco in Saskatoon |
| P-4 | 1 | Trees, vehicles, people, rider and street things: FRQ-39 to 42, 44 | From photographs or real models, at every distance |
| P-5 | 1 | Free roam: no planner, no scores, no slowing, tricks: FRQ-48 | Same speed on street, path and sidewalk |
| P-6 | 1 | A world map to choose from, and the city from above to fly over: FRQ-53, 43 | One click from the first screen to a bike |
| P-7 | 1 | Speed: FRQ-24 to 31, CHORE-16 to 18 | Budgets in [quality](../prd/02-quality.md) |
| P-8 | 2 | A pipeline and a ledger for borrowed things: CHORE-22 to 24 | Every file has an author, a licence and a hash |

## Design

[How the work was cut and which file belongs to whom](../design/photoreal-build.md). Nothing was taken from the reference game's files: its methods are described in research 12, and every photograph and model comes from its own author, listed in `pipeline/stock/ledger`.

## Not this cycle

[More of New York](../frq/frq-54-more-of-new-york.md), [pictures packed on the card](../frq/frq-55-pictures-packed-on-the-card.md), [more life on the street](../frq/frq-56-more-life-on-the-street.md), tiles as binary (FRQ-29), a worker for the simulation (FRQ-28).

## Result

| Item | Result and evidence |
|---|---|
| P-1 | Built. Photographed skies, sun by date and hour, shade in corners, bloom, temporal smoothing, four levels |
| P-2 | Built. One material; ground pictures hold 114 to 142 MB, was 477 to 660 |
| P-3 | Built. 16 kinds of front for New York, 10 for San Francisco, 8 for Saskatoon, 5 for Baku, chosen by year, use, floors and walls where a record has them |
| P-4 | Built. 30 grown trees, 12 vehicle bodies, people from scanned models, hands on real bars |
| P-5 | Built. `src/route` is gone. 120 random rides of 40 seconds: never stuck for 3 seconds |
| P-6 | Built. NASA's earth on the first screen, up in under a second |
| P-7 | Partly: see Speed |
| P-8 | Built: `npm run stock` |

| | |
|---|---|
| ![San Francisco](pictures/cycle-9-haight.jpg) | ![Saskatoon](pictures/cycle-9-saskatoon.jpg) |
| ![Baku](pictures/cycle-9-baku.jpg) | ![The first screen](pictures/cycle-9-world-map.jpg) |

Speed: SPEED-TABLE

Measured on: MACHINE

Not tested: NOT-TESTED

Surprises: the coat of lacquer on the cars had its own direction and turned every shaded panel into sky; the picture's smoothing needs to know how far each copy moved, or its edges turn to stairs; parsing city tiles in a worker would gain nothing until they are binary.
