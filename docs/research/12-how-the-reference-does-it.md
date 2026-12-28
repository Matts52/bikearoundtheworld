# Research 12: How a photoreal bike game in a browser does it

2026-12-27. The player pointed to [Ride a bike through New York](https://bikenyc.netlify.app/) and asked for "this level of photorealism and performance". This record says what that game is made of, what it costs, and where we stand. It changes no game code. The work is in [FRQ-34](../frq/frq-34-photoreal-city.md); where to get materials is in [research 13](13-realism-resource-library.md). **New York landed in our game after these pictures and counts were taken**; nobody has compared its streets with the reference yet.

**How we know.** Its own [credits page](https://bikenyc.netlify.app/files/credits__index-b68c093139.html), its file names and sizes, and one run of the page in Chrome with the browser's graphics calls counted from outside. Its code was not read or copied. Its pictures are not kept here, because they are not ours: open the link to compare.

## In short

| | Finding | What it means for us |
|--:|---|---|
| 1 | **It is photographs, not better code.** About 160 photographed surfaces, two photographed skies, scanned or modelled cars, clothes and street things | We have none. [FRQ-35](../frq/frq-35-light-and-sky.md), [FRQ-36](../frq/frq-36-photographed-surfaces.md), [FRQ-40](../frq/frq-40-vehicles-from-real-models.md) |
| 2 | **Records choose the look of each building**: year, storeys, use, material, and a roof colour read from public aerial pictures | San Francisco publishes the same facts and we do not read them. [CHORE-24](../chores/chore-24-what-records-say-about-buildings.md) |
| 3 | **It draws a richer street with a fraction of our draw calls**, 70 to 130 against 490 to 830, by letting the graphics card choose what to draw | [FRQ-49](../frq/frq-49-the-card-chooses-what-to-draw.md) |
| 4 | **It holds far more on the graphics card than our proposed budget allows**: 1.6 to 2.4 GB against 0.3 | The two wishes pull apart. [CHORE-26](../chores/chore-26-agree-direction-and-budgets.md) |
| 5 | **It starts slower than our game**, behind a flight over the city that hides the wait | We are ahead here and should stay ahead |
| 6 | **It uses the same library as we do**, three.js, 0.186.1 where we have 0.188.0 | Nothing about the platform stops us |

## Measured side by side

The reference: two runs, 1920 by 1080, one dot per pixel, WebGPU, headless Chrome on the project's M1 Pro, **with much other work running (load 26 to 30 on 10 cores)**, so read no time as a fair one. The repeatable script is [`scripts/probes/reference.ts`](../../scripts/probes/reference.ts). Ours: [research 9](09-performance-investigation.md) and three counts taken today.

| | The reference | Ours at `high` | |
|---|--:|--:|---|
| Draw calls a frame, all passes | 24 to 111 direct, and 11 to 48 more whose size the card decides | 490 to 830 | Theirs is far lighter on the processor |
| Compute passes a frame | 2.3 to 4.9 | 0 | Theirs sorts and culls on the card |
| Render passes a frame | 9 to 17 | 2 | Theirs has many steps after the main picture |
| Triangles a frame | Not known: the card decides, and we could not see | 2.5 to 4.0 million | |
| Textures held | 875 to 1,540 MB | 477 to 660 MB | Ours are nearly all ground pictures |
| Buffers held | 710 to 820 MB | 130 to 207 MB of shapes | |
| Its own readout, on the player's Mac | 1,626 MB, 60 a second, drawn at 1103 by 799 and shown at 2205 by 1597 | | From the player's screenshot |
| Frame, middle and 99th percentile | 16.7 ms, and 16.8 to 33 while riding | 16.7 and 16.8 ms | Both held to the screen's 60 Hz |
| Downloaded by the first ride | 53 to 57 MB, 174 to 186 files | 6.5 MB | |
| Everything published | 81 MB in 232 files, 8.5 of it for phones only | 26 MB for San Francisco, unpacked | |
| Opening to riding | Between 24 and 34 s, the line not slowed, one key and one click on the way | 6 to 7 s | A flight over Manhattan fills the time |

**Read the memory with care.** It is a sum of what the page asked for by size and format, less what it gave back. The browser and driver add to it.

**The one number that surprised us:** it draws the picture at half the screen's width and height and scales it up. A quarter of the dots pays for a lot of light. Ours draws every dot, four times over ([RQ-5](10-performance-open-questions.md#rq-5-how-many-dots-and-how-are-edges-smoothed)).

## What it is made of

| Part | How it does it | Ours today |
|---|---|---|
| **Light** | Two photographed skies light the scene; the picture is kept in a wide range of brightness (`rgba16float`) and brought down to the screen at the end | One sun and a two-colour fill. No tone mapping at all: `renderer.toneMapping` is 0, so bright things clip |
| **Surfaces** | Photographs with height, slope and roughness, "evened out, resized and joined into sheets"; block-compressed on the card (BC1, BC3, BC4, BC7) | Flat colours with drawn lines and one noise picture |
| **Walls** | Brick, stone, painted brick and plaster by building; real depth at windows, doors, cornices and stoops; fire escapes | A flat card with a window drawn on it. Bays and cornices are real shapes |
| **Windows** | File names (`rooms-print`, `rooms-relief`, `rooms-stuff`) suggest rooms behind the glass. Inferred | A dark colour, a blind, a reflection |
| **Shop signs** | Invented names in about 40 open typefaces, drawn as distance fields, so sharp at any distance | Real names from the map in one style |
| **Trees** | Bark photographs, branches, leaves cut from photographs, autumn colour, fallen leaves in the gutter | Smooth blobs with a leaf pattern |
| **Cars** | Bought in as CC BY models, thinned, marks removed, paint made changeable | Skins over cross-sections, made in code |
| **People** | Heads shaped with MakeHuman, scanned clothes, recorded walking | A simple jointed figure |
| **Far city** | Public aerial photographs with haze removed, blocks with their own roof colour | Bare ground beyond 950 m |
| **Sound** | About 150 recordings, 3.7 MB in four files | Made in code; nobody has judged it by ear |

## What the player's screenshots show

Two of its menus, sent as resources.

| It has | We have | Task |
|---|---|---|
| Time of day as a slider with a clock, 2:00 pm "Afternoon" | Four named lights | [FRQ-45](../frq/frq-45-time-of-day.md) |
| View: "Handlebars" or "From behind" | Behind, near, and eyes with no hands or bars in view | [FRQ-44](../frq/frq-44-handlebars-view.md) |
| Picture: Low, Standard, High, Film ("for strong graphics cards") | Automatic, Low, Medium, High | [FRQ-47](../frq/frq-47-picture-levels.md) |
| "Runs on": backend, level, browser, size drawn and shown, frames a second, graphics memory | Nothing the player can see | FRQ-47 |
| Full screen; street name and map on or off | Neither | FRQ-47, [FRQ-46](../frq/frq-46-photo-mode.md) |
| Photo, and "Hide all this" | Neither | FRQ-46 |
| Bell, drag to look round, stand on the pedals, hop, skid, wheelie, lift the back wheel, no hands | Push harder, look behind | [FRQ-48](../frq/frq-48-more-to-do-on-the-bike.md) |
| Dock or take a bike, go in | Nothing like it | Not asked for here; a question in FRQ-48 |
| Finds, 18 of 467 | Found places, no total | Backlog item 10 |
| Credits as a page of its own | One line at the foot of the screen | [CHORE-23](../chores/chore-23-asset-ledger-and-credits.md) |

## Where we stand

![Six streets of our game, 27 December 2026: two homes, two shopping streets, an apartment lane and downtown](realism-today.jpg)

Taken 2026-12-27 at commit `8ec54dc`, clear day, `high`. Pictures 1 and 2 are 2,000 km apart. The tone, trees, houses, garages, cars and light are the same.

Why they are the same, from the code:

1. **One list of 18 house colours and one of 7 for large buildings** in `src/render/buildings.ts`, for every city.
2. **Bay windows, cornices and garage doors are added by rule** to any home of the right size, except that New York has since turned off bays and garages. They belong to San Francisco ([BUG-24](../bugs/bug-24-san-francisco-houses-in-saskatoon.md)).
3. **A garage and a front door every three metres**, in San Francisco and Saskatoon ([BUG-25](../bugs/bug-25-a-garage-every-three-metres.md)).
4. **Everything from kerb to wall is painted as sidewalk**, up to 6.5 m wide, which suits San Francisco and hides Saskatoon's lawns ([BUG-26](../bugs/bug-26-bare-ground-beside-saskatoon-streets.md)). Its back lanes get a double yellow line ([BUG-27](../bugs/bug-27-yellow-lines-on-service-lanes.md)).
5. **The pack holds only an outline and a height.** The map's word for the building is thrown away.
6. **One light for all**: the same sun, haze and sky colours at 38 and at 52 degrees north. Only San Francisco's fog bank differs.

## What records could tell us

Counted live on 2026-12-27. **These are citywide or box counts, not joined to our buildings.** [CHORE-24](../chores/chore-24-what-records-say-about-buildings.md) does the join.

| Source | What it holds | How full |
|---|---|---|
| San Francisco, [assessor's roll](https://data.sfgov.org/d/wv5m-vpq2), 2025, PDDL | Year built, storeys, construction type, use, by parcel | 211,547 parcels: year on 95%, storeys above 0 on 84%, use on all. Single family 155,111; multi-family 36,278 |
| San Francisco, [historic status by parcel](https://data.sfgov.org/d/3tsw-4idn), PDDL | Year built, historic rating | 163,305 parcels, year on 91% |
| San Francisco, OpenStreetMap, box round the Wiggle | Material, colour, roof | 15,224 buildings: `building=yes` on 89%; material on 308; colour on 16 |
| Saskatoon, OpenStreetMap, central box | Kind of building | 27,779 buildings: house, detached or semi-detached on 43%, garage on 22%, plain `yes` on 33%; storeys on 376; colour on 60; material on 56 |
| Both, the height surveys | Roof shape, perhaps | Not tried: [RQ-13](13-realism-resource-library.md#rq-13-can-the-surveys-tell-a-pitched-roof-from-a-flat-one) |

So **San Francisco can choose a building's style from its record; Saskatoon can tell a house from its garage but not brick from siding.** Colour is on record almost nowhere, and stays invented.

## Not tested

The reference on a quiet machine, a slowed line, a weak card, Safari or Firefox; its triangles; how it makes its textures and rooms. Our game in the same harness: the numbers beside it come from other runs. Whether a player would call our city real after this work: nobody can say until one street is built.
