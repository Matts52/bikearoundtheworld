# FRQ-68: The Crescent Hotel in Baku, the arch on the bay

Status: built, 2026-12-29; waiting for the player's verdict, and no critic has judged it. Asked for by Matt the same day. Requirements: CITY-1, CITY-3, EXPL-1. Size: small. Continues [FRQ-62](frq-62-baku-landmarks.md), whose list of candidates missed it.

## Request

"It seems that the crescent building in Baku is not included as a landmark in the game." It is one of a kind and would interest players.

The "crescent building" was read as the **Crescent Hotel**, the glass arch in the shape of a crescent with its points down. The Crescent Mall and the tower Crescent City beside it belong to the same project and are not part of this request.

## Before (commit `f408a07`)

The hotel was in the pack, as a plain block: a wall 176 m long, 33 m thick and 166 m high, with no arch. It had no name over the roofs.

## What the data holds

OpenStreetMap, taken 2026-12-28, way `w901738189`: `name=Crescent Hotel`, `height=166`, `building:levels=36`, and an outline of four corners. Skyscraper lists give 166 m too; they differ on the storeys, 32 or 36. The map has no arch and no foot.

Photographs on Wikimedia Commons, [their category](https://commons.wikimedia.org/wiki/Category:Crescent_Development_Project), looked at and never stored in the project, copied or traced:

| Photo | Date | Licence | Used for |
|---|---|---|---|
| [Crescent Hotel in 2024](https://commons.wikimedia.org/wiki/File:Crescent_Hotel_in_2024.jpg) and [Crescent Development Project in 2024 2](https://commons.wikimedia.org/wiki/File:Crescent_Development_Project_in_2024_2.jpg) | 2024-03-13 | CC BY-SA 4.0 | the glass, the rims, the points, the round towers in the legs, the foot |
| [Боку](https://commons.wikimedia.org/wiki/File:Боку.jpg) | 2024-10-29 | CC BY-SA 4.0 | its proportions from across the bay |
| [Crescent hotel night](https://commons.wikimedia.org/wiki/File:Crescent_hotel_night.jpg) | 2025-08-13 | CC0 | its outline from nearly straight ahead, and that no line of lights runs round it |
| [A stamp](https://commons.wikimedia.org/wiki/File:Aypara_Sarayı_və_Şəhərciyi.jpg) | 2026 | public domain | the foot and its roof, finished |

## What was built

- **The model**, `crescent` in `src/render/sights-baku.ts`: two flat glass faces, a curved back of glass, an arch 111 m high that the sky shows through, its dark underside, a round tower of bluer glass in each leg, and four storeys with white terraces under it. It stands from the start, as it is seen from across the bay.
- **Its name** over the roofs, as the map writes it.
- **A foot that stops the bike.** It is wider than the outline on the map, so its ground plan, `src/world/crescent-foot.ts`, is used both to draw it and to stop the rider.
- `Skin.grid` in `src/render/model.ts`: panes that keep their size and line up over a flat wall with curved edges.

## Judged by eye or invented

- By eye, from the photos: the curves of both edges, the arch's crown at two thirds of the height, how far the round towers stand out, and the whole foot, some 9 m past the outline.
- Invented: the size and shade of the panes, the width of the rims, which rooms are lit at night, and the back of the foot, on the side of the city, which is drawn the same as the front.

## Cost

Allowance from the `performance-engineer` agent: 6,000 triangles, 0.4 MB of geometry, 3 meshes, 10 ms at the start, 5 KB of download.

| | Measured |
|---|---|
| Triangles, geometry, meshes | 3,400; 0.24 MB; 3 |
| Building it, in Node, after another model | 8.2 to 9.4 ms |
| Code, compressed | 1.5 KB more; the pack's list of streets and sights is 58 bytes longer |
| Facing it from the seafront, twice each way in turns | 472 draw calls against 467; median frame 5.6 and 5.8 ms against 5.5 and 5.6; 99th percentile 13.7 and 16.8 ms against 17.2 and 18.0 |
| `perf:load -- --city baku` | within what is recorded |

The cap on all of Baku's sights in `tests/baku-picture.test.ts` went from 70,000 to 76,000 triangles, from 32 to 35 meshes and from 5.4 to 5.8 MB: this allowance and no more. They now have 70,900 or so.

`perf:counts -- --city baku` says HEAVIER for shapes held and pictures held. It said so before this change too: 414 and 429 shapes then, 416 and 430 now, against 343 and 358 on record. The record was not rewritten here.

## Evidence

- `tests/sights.test.ts`: the model stands on its outline and at its height with no plain block left round it; rays pass through the arch and meet glass beside and over it; the foot stops the bike.
- `npm run check` passed. Pictures of the running game were compared with the photos from about the same places: near, across the bay, at dusk, from above and inside the arch.
- `npm run play:shots -- --tour --city baku --only crescent` takes it from the avenue.

## Left open

- **What stands round it is still bare.** The land by the hotel is a plain sheet, and Crescent City, 210 m, is a block of stone with small windows where the city has a curved tower of glass.
- From Neftçilər prospekti the Crescent Mall hides the foot, as a building of five storeys would.
- Nobody rode up to it by hand; the way in was tested by program.
