# Research 7, heights: how well hills can be read from orbit

Measured 2026-12-27 for part 0 of [FRQ-11](../frq/frq-11-hills-from-rough-heights.md). What was decided from it: [ADR 0004](../adr/0004-cities-without-official-records.md). The code of this trial and its files are not in the repository; what must survive is here. **Nobody has ridden these hills, and no photo was looked at.**

## In short

- **One method beats the crude one, with every source, and puts no street below the sea.** With Copernicus, 51% of points agree with a source kept out of the fit within 1 point of grade. The crude fit reaches 36%.
- **Good enough for hills marked as estimates. Not for a plain number.** About half of all points still differ by more than 1 point. The honest band is about 3 points either way: "about 6%" means "3 to 9%".
- **The climb of a whole ride is sounder.** From 28 May station to the Flame Towers: 98 to 108 m by four files, 10% apart.
- **Copernicus is the most accurate of the files.** Against a true answer, in San Francisco, 55% of its blocks are within 1 point. NASADEM has 45%.
- **Gate G3 asks for 9 blocks in 10. No 30 m file reaches it**, by any method tried.

## The files

Fetched from OpenTopography's public store, one whole degree each for Baku (N40 E049) and San Francisco (N37 W123).

| File | Made from | The sea reads | SHA-256, first 16 characters: Baku, San Francisco |
|---|---|--:|---|
| Copernicus 30 m, `COP30/COP30_hh/` | Radar, 2011 to 2015 | -28 m | 96d69d4eb6c73805, 2ae02285c7e3bb37 |
| NASADEM, `NASADEM/NASADEM_be/` | Radar, February 2000, worked again | -29 m | 05522493b3ef0079, bd045a4562d252d3 |
| SRTM, `SRTM_GL1/SRTM_GL1_srtm/` | The same flight as NASADEM | -29 m | 9dbf7f68552f7fd9, 94508b584a5844fb |
| AW3D30, `AW3D30/AW3D30_global/` | Photos from orbit, 2006 to 2011 | 0, a mask | 2a7f12e06aeb7806, 285f0682d30ec18e |

NASADEM and SRTM agree with each other at 98% of points: **they are one source, not two.** All of them see roofs.

**Half a cell.** Copernicus, NASADEM and SRTM give heights at points; AW3D30 gives cells. Read wrongly, the city moves 12 m east and 15 m south. The reading was checked against San Francisco's laser: the best shift was 6 m or less for the three files tried. Whether the table in [research 7](07-baku-data.md) read them right was not checked.

## The method

1. **A cell more than 30% under roofs is a ceiling**: the ground is not higher than that. Any other cell is an estimate, and counts less the further it lies above the ground, because the map lacks some roofs. The map's outlines tell the two apart. A canopy map is not used.
2. **One smooth ground** is solved under everything, first 60 m between unknowns, then 30, then 15, never below that file's sea.
3. **Along each street, and on through its junctions, heights are made smoother still.** Streets that meet share a height.
4. **The ground is laid again to meet the streets.** The two differ by 0.5 m at half the points and 1.8 m at one in twenty (Copernicus). Without this step there would be a bank beside each street.
5. **Each block gets a band**, below.

Settings: a cell sees 6 m beyond its edge; an open cell has 1.5 m of noise, believed to twice that above the ground and three times below; stiffness 50 for the ground, and along a street 400 for Copernicus, 800 for NASADEM.

About 10 to 13 s in all for Baku. Run again on 2026-12-27 for this page: Copernicus twice gave the same bytes, no point below the sea, 8.1 of 129.8 km not known.

**Where the settings came from.** Baku has no true grade. San Francisco has our laser survey. Every method was run there on 375 km of streets, with 40% of the roofs given no height, as in Baku. Settings and band constants were chosen only on that.

**One choice did look at Baku.** In San Francisco, taking roof heights off the cells is a little ahead of treating roofs as ceilings: 58% of blocks within 1 point against 56%, each at its best settings. In Baku ceilings did better, against AW3D30, the held-out cells and the laser from orbit. So ceilings were taken. **AW3D30 was therefore not wholly unseen in choosing the method.** It shaped no height, setting or constant.

## Baku: the chosen method against the crude one

129.8 km of streets, cycleways and pedestrian streets, a point every 10 m, grade over 30 m.

| Value from | Method | Within 1 point of AW3D30, fitted the same way | Steeper than 8% | Up/down changes per km | Points below the sea | Held-out open cells: half within | Climb of the ride |
|---|---|--:|--:|--:|--:|--:|--:|
| Copernicus | as published | 10.4% | 29.0% | 10.5 | 6 | | 210 m |
| Copernicus | crude: lowest cell nearby, smoothed | 35.6% | 8.1% | 2.2 | 149 | 2.52 m | 122 m |
| **Copernicus** | **chosen** | **51.4%** | 4.8% | 0.5 | **0** | 0.93 m | 108 m |
| NASADEM | crude | 31.9% | 5.7% | 1.5 | 0 | 2.29 m | 107 m |
| NASADEM | chosen | 43.2% | 4.5% | 0.4 | 0 | 0.96 m | 99 m |
| SRTM | chosen | 42.8% | 4.4% | 0.4 | 0 | 1.00 m | 99 m |
| AW3D30 | chosen | | 4.7% | 0.6 | 0 | 1.31 m | 98 m |

Three other methods were tried. One, heights on the streets alone with roofs as ceilings, agrees more with AW3D30 (56%), but is further from the held-out cells and the laser, and gives no ground under buildings.

**Agreement can be bought by flattening.** Ground six times stiffer lifts Copernicus to 62%. It was not chosen: San Francisco's laser says it is worse.

**It is not better everywhere.** On İstiqlaliyyət Street the chosen fit agrees at 26% of points and the crude one at 27%. On the ten streets of FRQ-11 together: 46% against 40%.

Mehdi Hüseyn Street, lowest to highest point: Copernicus 70 m, NASADEM 65, SRTM 65, AW3D30 62.

## Copernicus or NASADEM

| | Copernicus | NASADEM |
|---|--:|--:|
| **San Francisco, against the laser: blocks within 1 point** | **55%** | **45%** |
| The same, within 2 points | 79% | 70% |
| San Francisco: half the points within | 1.2 points | 1.5 |
| Baku: agrees with AW3D30, all streets / four hill streets | 51% / 37% | 43% / 24% |
| Baku: half the laser spots on open land within | 1.0 m | 1.7 m |
| Baku: slopes within 1 point of the laser from orbit | 51% | 45% |
| Baku: the worst tenth of those slopes is off by more than | 3.7 points | 2.7 |
| **Band, half the blocks under** | **2.7 points** | **3.2** |
| Street length "not known" | 8.1 km, 6% | 10.1 km, 8% |
| Flown | 2011 to 2015 | 2000, before the Flame Towers |
| Terms | Notices, and liability for whoever publishes | No restrictions |

On the hill streets NASADEM's chosen fit is no better than its crude one (24% against 23%). Around the Flame Towers its misses against 42 laser spots spread over 14 m, those of Copernicus over 3 m.

Every method levelled off near 45% of points in San Francisco. **The limit is the size of the cells, not the fit.**

## The band

Half-width, in points of grade, for a block from junction to junction:

`half = sqrt( base² + (short × 100 / length)² + (slope × grade)² + (miss × m)² )`

`length` in metres, at least 40. `m` is how far on average the open cells within 30 m lie from our ground, metres; 3 where there is none.

| Value from | base | short | slope | miss |
|---|--:|--:|--:|--:|
| Copernicus | 0.8 | 1.5 | 0.3 | 1.4 |
| NASADEM | 2.3 | 1.65 | 0.4 | 1.85 |

Set so that the true grade lay inside at 90% of San Francisco's blocks. Set on one half of the city and tried on the other: 84 to 95% for Copernicus, 80 to 96% for NASADEM. **It needs the chosen source and the map only.** A second source in it changed little (the check then held at 89% of blocks instead of 87%), so no other source's terms come with it.

**Grade not known:** a stretch in a tunnel or on a bridge, and a block with a half-width over 5 points. The 5 is a choice, not a finding.

### The 20 blocks

Drawn with seed 20261227 from 742 blocks of 60 m or more, and written down before any grade was seen.

| Value | Checked by | Of the 20 | Of all 742 |
|---|---|--:|--:|
| **Copernicus** | AW3D30 | **19** | 87% |
| **Copernicus** | NASADEM | **18** | 86% |
| NASADEM | AW3D30 | 20 | 91% |
| NASADEM | Copernicus | 20 | 91% |

**This is an easy test.** The band is wide: calling every block flat, with the band of Copernicus, would pass 11 of the 20. NASADEM passes more because its band is wider. And the checks are estimates too, not the truth.

### The 20 blocks of the built pack

FRQ-10 asks for this. Read on 2026-12-27 from pack `86f7dfcef831`, so these are the game's own grades and not the trial's. Blocks 1 to 10 were drawn by the fidelity critic (seed 20261228). Blocks 11 to 20 were drawn by the agent that built the ground (seed 20261229), from the 588 other pieces of street of 60 m or more, and written down before any grade was read. All 20 were read by the critic's script, unchanged: the lowest cell nearby, smoothed, and a straight line through the heights along the block. So the second sources are **not** fitted to the streets here, as they were in the trial.

Grades in percent. Up is the way the game's block climbs; a minus means that the other source falls there. Where the game has 0.0, the signs show only whether the two others agree on the direction.

| Block | Street | Metres | The game | Band, ± | AW3D30 | SRTM |
|--:|---|--:|--:|--:|--:|--:|
| 1 | Zeynalabdin Tağıyev küçəsi, way 484443537 | 101 | 0.5 | not known | 2.5 | -0.5 |
| 2 | Bülbül prospekti, way 1415078484 | 150 | 0.0 | 2.6 | 0.4 | 0.2 |
| 3 | Abdulla Şaiq küçəsi, way 25406575 | 103 | 4.6 | 4.1 | 3.2 | 0.4, outside |
| 4 | Süleyman Tağızadə küçəsi, way 25451699 | 95 | 8.9 | 3.4 | 12.2 | 7.9 |
| 5 | 1-ci Qəsr döngəsi, way 1219531609 | 68 | 0.1 | 2.7 | -3.0, outside | -2.0 |
| 6 | Süleyman Rəhimov küçəsi, way 116321417 | 76 | 7.0 | 3.0 | 7.2 | 8.1 |
| 7 | no name, way 379524477 | 51 | 0.9 | 3.5 | 1.8 | 3.3 |
| 8 | Həqiqət Rzayeva, way 1069055131 | 104 | 0.4 | 4.6 | 1.5 | 0.8 |
| 9 | Əli bəy Hüseynzadə küçəsi, way 95198268 | 91 | 0.1 | 2.0 | -1.5 | -0.8 |
| 10 | Zeynalabdin Tağıyev küçəsi, way 25405514 | 65 | 0.4 | not known | -0.7 | 0.5 |
| 11 | Asəf Zeynallı küçəsi, way 531563047 | 147 | 0.0 | 2.6 | -1.2 | 0.7 |
| 12 | Nizami küçəsi, way 682987771 | 279 | 0.9 | 1.5 | 0.4 | 1.2 |
| 13 | Bəşir Səfəroğlu küçəsi, way 667702403 | 107 | 7.7 | 3.0 | 8.6 | 3.9, outside |
| 14 | Bəşir Səfəroğlu küçəsi, way 25451799 | 67 | 9.7 | not known | 10.8 | 8.9 |
| 15 | Zərgərpalan küçəsi, way 25449011 | 72 | 1.1 | 3.2 | -2.1, outside | -2.8, outside |
| 16 | no name, way 372026062 | 82 | 9.7 | 3.6 | 9.4 | 7.5 |
| 17 | Arif Məlikov küçəsi, way 150100225 | 91 | 2.7 | 2.9 | 2.9 | 1.8 |
| 18 | Əhməd Cavad küçəsi, way 183158720 | 84 | 2.5 | 4.9 | -0.8 | -0.2 |
| 19 | Salatın Əsgərova küçəsi, way 52870850 | 69 | 0.5 | 3.2 | 1.0 | 1.6 |
| 20 | Mirzə Fətəli Axundzadə küçəsi, way 742097206 | 237 | 3.0 | 2.6 | 2.9 | 3.7 |

- **Within 1 point: 9 of 20 by AW3D30, 11 by SRTM.** So the plain number is right about half the time, no more.
- **Inside our band: 15 of 17 by AW3D30, 14 of 17 by SRTM.** At the other 3 the game says that the grade is not known. The band was set to hold at 9 blocks in 10: here it holds at fewer, by cruder readings than the trial's.
- **Outside by both: 1**, Zərgərpalan Street. The game has it about flat, and both others have it climb 2 to 3% the other way.
- An easy test here too: a game that called every block flat, with the same bands, would pass 11 of the 17 by AW3D30.
- Over all 535 pieces of 60 m or more with a band, by the same script: within 1 point at 41% (AW3D30) and 35% (SRTM), inside the band at 79% for both.
- Block 7 was 83 m when the critic drew it. The street is cut there now, and what is left is 51 m.

**Not checked:** any of the 20 by a level, a photo or a ride. Two estimates that agree are still estimates.

## The checks

| Check | Result |
|---|---|
| **Laser from orbit**, ICESat-2: four passes of 2019 and 2020, 453 spots on open land | With one constant taken off, half within 1.0 m and 90% within 4.0 m (Copernicus); 1.7 and 6.1 (NASADEM); 1.3 and 4.0 (AW3D30). The spots lie in the open, so they flatter every method, and say little about narrow streets |
| **Steps with a count and a direction**, 17 | 10 lead into underpasses and one to a footbridge, so they say nothing about the ground. The other 6 are too low for 30 m cells. **Drop steps as a source** |
| **The one mapped height**, -28 m by the sea | Copernicus -24.3, NASADEM -27.4, AW3D30 -25.3. One point, which may just be the level of the sea |
| **Step a wheel could feel** | Grade changes by less than 0.84 points in 10 m at 99% of places, 2.0 at most (Copernicus). A number, not a ride |

The laser spots came from OpenAltimetry's public service, without an account. [CHORE-1](../chores/chore-1-licences-for-baku.md) had found only the way that needs one.

## Not checked

- **Any street by eye, photo or ride.** Whether a rider likes these hills.
- The build. These numbers are the trial's, on its own pieces of street, except [the 20 blocks of the built pack](#the-20-blocks-of-the-built-pack).
- Whether the checks are fully independent. The makers of [NASADEM](https://portal.opentopography.org/raster?opentopoID=OTSDEM.032021.4326.2) and of Copernicus say that gaps were filled from other models, that of AW3D30's satellite among them. Which cells over Baku were filled was not looked up.
- Terraces and walls: a smooth ground has none. On a few hill streets smoothing moves the height by 6 to 8 m.
- Whether constants set on San Francisco's low, even roofs hold among Baku's towers, beyond the checks above.
- The trial's code was written once and reviewed by nobody. For this page two sources were run again; the tables were copied and compared with its logs, not made again.
- 640 m of street lies on Copernicus cells that read as sea: land made, or shore moved, since. The fit bridges them from the land beside.

## Credits for the comparison

- Produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved. The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30.
- European Space Agency (2024). Copernicus Global Digital Elevation Model. Distributed by OpenTopography. https://doi.org/10.5069/G9028PQB. Accessed 2026-12-27.
- NASA JPL (2021). NASADEM Merged DEM Global 1 arc second V001. Distributed by OpenTopography. https://doi.org/10.5069/G93T9FD9. Accessed 2026-12-27.
- NASA Shuttle Radar Topography Mission (SRTM) (2013). Shuttle Radar Topography Mission (SRTM) Global. Distributed by OpenTopography. https://doi.org/10.5069/G9445JDF. Accessed 2026-12-27.
- Credit: AW3D30 (JAXA). Japan Aerospace Exploration Agency (2021). ALOS World 3D 30 meter DEM. V3.2, Jan 2021. Distributed by OpenTopography. https://doi.org/10.5069/G94M92HB. Accessed 2026-12-27.
- ICESat-2 data: NASA National Snow and Ice Data Center Distributed Active Archive Center, through OpenAltimetry. Accessed 2026-12-27.
- San Francisco's laser survey: USGS 3D Elevation Program. Streets and buildings: © OpenStreetMap contributors.
