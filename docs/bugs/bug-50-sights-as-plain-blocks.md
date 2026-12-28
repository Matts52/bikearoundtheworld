# BUG-50: The sights of San Francisco, New York and Saskatoon are plain blocks

Status: fixed, 2026-12-28, for 28 sights. Asked for by Matt the same day: every landmark should be treated as the Flame Towers were in [BUG-47](bug-47-flame-towers-wrong-shape.md). Severity: high, they are what one knows a city by.

![Before on the left of each pair, after on the right: Transamerica Pyramid, Sutro Tower, City Hall, Ferry Building, Empire State Building, Bessborough](bug-50-before-after.jpg)

## What happened

- **Only ten sights outside Baku had a shape of their own**, all in San Francisco: seven houses on Steiner Street, the Castro Theatre and the two churches of Mission Dolores. The rest was drawn from its outline like any house: Sutro Tower a block of blue glass, the Empire State Building a slab, City Hall's dome a stack of boxes, and the Bessborough one low storey, because the city's median height falls on its terraces.
- **Those ten were built with their tile**, so from across the city they were plain blocks too.

## What was done

- The pack lists the sights of every city (`pipeline/sights.ts`, `streets.landmarks`), with the outlines and heights of the city's own records. Five of New York's stand outside the riding area and come from the city's footprints by one more small download. **A pack built before this needs `npm run data:get` and `npm run data:build`.**
- 18 new models. San Francisco: Transamerica Pyramid, Coit Tower, Salesforce Tower, Ferry Building, City Hall, Sutro Tower, St Mary's Cathedral, Conservatory of Flowers. New York: Woolworth Building, 8 Spruce Street, Washington Square Arch, City Hall, One World Trade Center, Empire State Building, Chrysler Building, Statue of Liberty, Williamsburgh Savings Bank Tower. Saskatoon: the Bessborough. They are in `src/render/sights-*.ts`, made with the pieces in `src/render/model.ts`; windows and crowns are lit after dark.
- All sights now stand from the start, the older ten too, and the city from afar leaves out every block inside their outlines. `tests/sights.test.ts` holds, for each sight on the list, that it has a model, in its place, at its height, and that no block of it is left.

## Evidence

Looked at beside photos on Wikimedia Commons and Wikipedia, none stored, for all but four: for the Chrysler Building, 8 Spruce Street, the Woolworth Building and One World Trade Center no photo could be fetched, so they are **from general knowledge only**. All were looked at from afar by day and eight of them at 9 in the evening; with the streets round them loaded, only Transamerica, the Ferry Building, St Mary's, the Castro Theatre, Steiner Street, the Statue of Liberty and the Bessborough.

Before and after, 1920 by 1080, high, M1 Pro. New York is the mean of two runs with the order reversed, San Francisco one run each.

| Place | Mean frame, ms | Draw calls | Triangles |
|---|--:|--:|--:|
| San Francisco, Valencia | 10.0, 9.3 | 792, 792 | 6,035,651, 6,035,559 |
| San Francisco, Market | 10.7, 11.1 | 904, 916 | 5,054,478, 5,063,568 |
| San Francisco, the Wiggle ride | 9.5, 9.6 | 747, 755 | 5,481,340, 5,519,177 |
| New York, Chrystie | 11.3, 11.7 | 835, 840 | 7,666,811, 7,665,862 |
| New York, 2nd Avenue | 13.3, 14.2 | 1,080, 1,082 | 9,025,466, 9,026,305 |
| New York, bridge | 7.6, 7.7 | 545, 558 | 2,719,628, 2,728,804 |
| New York, its ride | 14.2, 13.5 | 1,110, 1,111 | 8,475,892, 8,474,117 |

Two runs of the same build differ by up to 2 ms, so no change in frame time can be told from these. All sights of San Francisco are 42,064 triangles in 26 meshes and 3.3 MB, built in 79 ms at the start; New York 11,782, 0.9 MB and 14 ms; Saskatoon 1,074. The time to the first pedal was not measured.

## Assumed, and not tested

- INVENTED: sizes of windows, columns and trims, and the heights at which towers step back where no survey says.
- Published heights, not on the city's record: Coit Tower 64 m, One World Trade Center 541 m, Empire State Building 443 m, Chrysler Building 319 m, Woolworth Building 241 m, the torch of Liberty 93 m, the cross of St Mary's 17 m. Sutro Tower's 298 m is on the map.
- Still plain blocks, among others: Grace Cathedral, the de Young Museum, the Academy of Sciences and SFMOMA; the Municipal Building, One Vanderbilt and 432 Park Avenue; Knox Church, St John's and St Paul's in Saskatoon.
- The shadow on the ground seen from above is still that of the block.
- Nobody but the one who modelled them has judged them yet, and nobody who knows these cities.
