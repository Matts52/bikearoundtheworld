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
| ![New York from above](pictures/cycle-9-above-new-york.jpg) | ![After a click on it](pictures/cycle-9-landed.jpg) |

Speed, at `high`, 1920 by 1080, time per frame without the screen's limit. 60 frames a second need 16.7 ms.

| Scene | Middle | 99th percentile | Worst | Draws | Triangles |
|---|--:|--:|--:|--:|--:|
| New York, Chrystie | 12.5 ms | 33.1 | 70.7 | 835 | 7.7 M |
| New York, 2nd Avenue | 14.6 ms | 34.6 | 97.7 | 1,080 | 9.0 M |
| New York, bridge | 8.3 ms | 16.4 | 32.2 | 549 | 2.7 M |
| New York, own ride | 13.7 ms | 48.5 | 109.3 | 1,108 | 8.5 M |
| San Francisco, Valencia | 16.7 ms | 36.3 | 45.4 | 781 | 5.9 M |
| San Francisco, Market | 13.9 ms | 33.7 | 589.4 | 896 | 5.0 M |

- **Start:** first pedal in New York in 7.7 s (middle of three, load 4; budget 10), before the city from above was added. After it: first download 20.9 MB (18.3 before), time not recorded because the machine was busy.
- **Crossing at 45 m/s:** no frame waited for a tile; 216 frames over 33 ms in 25 s.
- **Memory:** over the proposed budget, 1.5 GB on the card against 1.0: [BUG-46](../bugs/bug-46-memory-over-budget.md).
- **Traffic step:** half to a quarter of the garbage.
- **No fair "before"** was taken on a quiet machine, so nothing here says faster or slower than the last cycle overall. The scene has about twice the triangles.

Measured on: Apple M1 Pro, headless Chrome, WebGPU, pack 99c6856376a2, load 4 to 14.

Not tested: a real phone, a real gamepad, Safari, a base laptop, sound by ear, `film` quality for speed, WebGL 2 beyond single pictures, night from above, the change between levels of detail in motion. No independent critic has looked, and no real rider has ridden it. Pictures were compared with the reference by eye, not by the test in [CHORE-25](../chores/chore-25-a-test-of-realism.md).

Known faults: [BUG-42](../bugs/bug-42-freezes-just-after-the-start.md) to [BUG-46](../bugs/bug-46-memory-over-budget.md); San Francisco looks too blue from above; crowns of trees reach 5 m past the kerb and may hide a signal.

Surprises: the coat of lacquer on the cars had its own direction and turned every shaded panel into sky; the picture's smoothing needs to know how far each copy moved, or its edges turn to stairs; parsing city tiles in a worker would gain nothing until they are binary.
