# Research 7: Baku, from public data

Measured 2026-12-27 for [FRQ-10](../frq/frq-10-baku.md) and [the Baku lifecycle](../cycles/baku-lifecycle.md). **Nothing here was built into a pack, and no street was looked at in a photo.**

How it was counted: throwaway scripts, not `npm run data:audit`, which does not know Baku yet ([CHORE-4](../chores/chore-4-baku-in-the-data-audit.md) makes these counts repeatable). The box is FRQ-10's: south 40.358, west 49.826, north 40.380, east 49.862, 3.1 by 2.4 km. Lengths count only what lies inside it.

## In short

- **Ground is better than FRQ-10 feared, and still the hard part.** Copernicus opened its 30 m heights for Azerbaijan in December 2023. Three independent sources now cover Baku. As published, none gives a usable grade for a block. Fitted to the streets, they start to agree.
- **69% of the street length lies below sea level.** Two faults in the game would hide or drown it: [BUG-2](../bugs/bug-2-heights-below-sea-level.md), [BUG-3](../bugs/bug-3-low-land-drawn-as-sea.md).
- **The map is joined up.** By the game's own rule, 98% of the streets and cycleways are one network.
- **Who must stop is unknown at 77% of junctions**, and the speed limit on 54% of the street length.
- **102 of 107 street names hold a letter our search cannot match** ([BUG-4](../bugs/bug-4-search-misses-letters.md)).

## Streets, from OpenStreetMap

Downloaded 2026-12-27 through Overpass. "The game's rule" is `kindOf` in `pipeline/build.ts`, copied into the script.

| What | Count | Meaning |
|---|--:|---|
| Ways with a `highway` tag | 2,946, 235.0 km | |
| Kept as streets | 645, 68.1 km | FRQ-10 counted 65.6 km with a narrower list of classes |
| Kept as paths | 91, 14.3 km | All `highway=cycleway` |
| **Left out** | 2,210, 152.6 km | Footways 109.8 km, service roads 30.4, **pedestrian streets 7.7**, **steps 2.9 (189 ways)**, a race track 1.4 |
| Street length with a speed limit | 31.1 km, 46% | 60 on 22.6 km, 30 on 4.4, 50 on 2.4, 20 on 1.2, 40 on 0.5 |
| Street length with a lane count | 21.0 km, 31% | |
| One-way | 55.8 km, 82% | |
| With a bus lane | 9.7 km, 104 ways | Whether a bicycle may use one: the law, [CHORE-2](../chores/chore-2-read-the-law.md) |
| With any parking tag | 6.5 km | 90% would be assumed |
| With a sidewalk tag | 9.0 km | Sidewalks drawn apart: 32.1 km, crossings 5.3 km |
| Paved in stone (sett, cobbles) | 3.3 km | The Old City: Böyük Qala, Kiçik Qala, Qüllə, Asəf Zeynallı and others |
| Any access tag on a street | 0 | **The Old City's limit on cars is not on the map** |
| Streets in a tunnel | 2 ways, 0.1 km | Mirzəağa Əliyev and Füzuli streets, both main roads: [BUG-6](../bugs/bug-6-tunnel-streets-on-the-surface.md) |
| Streets on a bridge | 0 | |
| Turn bans | 82 | |

**Speed limits by class.** On residential streets, 22.5 of 35.5 km have no limit on the map. Where one is mapped it is 60 on 7.7 km and 30 or less on 4.5 km. So "60 where unknown" is not a finding about Baku's side streets: one mapped kilometre in three is slower. Main roads (trunk, primary) are 60 wherever mapped.

**Joined up.** Following shared points, the kept streets and cycleways fall into 6 parts. The largest holds 81.0 of 82.3 km. Only 1.1 km of cycleway lies outside it, 0.6 km once street-level crossings on foot are counted.

### Bikeways

| What | Length | Meaning |
|---|--:|---|
| Cycleways apart from streets | 14.3 km | 2.9 km of it shared with people on foot |
| Lanes and tracks on streets | 10.0 km, 112 ways | |
| `cycleway=shoulder` | 6.6 km, 86 ways | The edge of the road, not a bikeway. Our rule already ignores it |
| Lane on the **left** of a one-way street, with the traffic | 3.3 km | Nizami, Üzeyir Hacıbəyli, Mehdi Mehdizadə. The graph knows `bikeLeft` |
| **Two-way bikeway on a one-way street** | **3.0 km, 28 ways** | Azərbaycan Avenue, İstiqlaliyyət, Mirzəağa Əliyev (tracks); Bülbül Avenue (lane). **Saskatoon's rule would give it to one direction only**: [BUG-7](../bugs/bug-7-two-way-bikeway-one-direction.md) |
| Bikeway detail (width, buffer, what separates it) | none | Only which way it runs, on 33 ways |

AYNA, the transport agency, reported 47 km on 43 streets in December 2025, 63.2 km in May 2026 and 67.8 km in October 2026 for the whole city. It was reported to be [fencing lanes on İstiqlaliyyət Street and Azərbaycan Avenue](https://caliber.az/en/post/bike-paths-being-fenced-off-in-centre-of-baku) in January 2024, which fits the tracks the map draws there. More central streets are [being closed to cars](https://report.az/infrastruktur/bakida-daha-bir-nece-merkezi-kuce-piyadalasdirilir). **The centre changes by the month**: [CHORE-8](../chores/chore-8-map-date-and-refresh.md).

### Where the map is silent about bicycles

| Place | On the map | By the game's rule |
|---|---|---|
| Pedestrian streets, 7.7 km | 55 of 57 ways say nothing about bicycles. Nizami Street is among them | Left out |
| The seafront park | 23.1 km of footways, no word on bicycles. **Also a 2.3 km cycleway**, which FRQ-10 missed | The cycleway is kept, the rest left out |
| Steps | 189 ways. 37 note a ramp, 86 which way is up, 16 how many steps | Drawn, not ridden |
| Underpasses on foot | 44 ways, 1.8 km | Left out |

The park's [own page on bicycles](https://bulvar.gov.az/en/park/sports/velosipedler) is about hiring one. No rule on riding was found. [FRQ-15](../frq/frq-15-streets-for-walking.md) and [CHORE-3](../chores/chore-3-letters-from-the-player.md).

### Junctions

| What | Count |
|---|--:|
| Junctions of three or more street arms | 362 |
| with a signal within 30 m | 59 |
| with a stop or give-way sign within 30 m, no signal | 23 |
| **with nothing mapped** | **280, 77%** |
| Signals, stop signs, give-way signs | 78, 18, 8 |
| Crossings on foot | 538: 102 with lights, 105 without, 321 not said |
| Roundabouts | 1, Azneft |
| Streets marked as priority roads | 0 |
| Gates, lift gates, bollards | 80. Only 4 stand on a street the game keeps |

[FRQ-13](../frq/frq-13-a-mostly-unknown-city.md) is about this table.

### Names

107 different street names. **102 hold ə, ı or İ.** 98 also have an English name, 93 a Russian one, 3 an old name. 87 end in `küçəsi` (street), 5 in `prospekti` (avenue). One is in Cyrillic. [FRQ-14](../frq/frq-14-names-in-two-languages.md).

### Buildings, trees, water

| What | Count | Meaning |
|---|--:|---|
| Buildings | 1,455 | |
| with a height, with floors, with either | 26, 693, 705 | **52% have nothing to go by** |
| The Flame Towers | Three, named "Tower 1" to "Tower 3", 181.8, 164.6 and 160.8 m | **The box edge cuts them: Tower 2's middle is 20 m west of it.** FRQ-10 could not find them by name |
| Trees mapped one by one, rows of trees | 353, 95 | |
| Coastline | Mapped | The sea need not be guessed from ground height |
| Points with a height | 1: -28 m | |
| Funicular | Mapped, 6 ways | The download asks only for trams, so it would not be drawn as track |

[FRQ-16](../frq/frq-16-buildings-and-trees-without-a-survey.md).

## Ground

### Sources

All three files were fetched on 2026-12-27 from OpenTopography's public store. A cell is 23.6 by 30.8 m at this latitude.

| Source | Made from | Covers Baku | The sea reads | Licence |
|---|---|---|--:|---|
| Copernicus 30 m | Radar, 2011 to 2015 | **Yes.** Opened for Armenia, Azerbaijan and Moldova in [release 2023_1](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM), December 2023. The Amazon copy still lacks the file (404), which is what FRQ-10 saw | -28.0 m, flat | Free, with a notice, another for changed data and a line on liability. [Its text](https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Data/DEM/resources/license/License-COPDEM-30.pdf) was not read |
| SRTM 30 m | Radar, February 2000 | Yes | -29.0 m | NASA lists the reworked version as [shared without restriction](https://www.earthdata.nasa.gov/data/catalog/lpcloud-nasadem-hgt-001) |
| AW3D30 | Photos from orbit, 2006 to 2011 | Yes | **0.0 m: the sea is masked** | Free under [JAXA's terms](https://earth.jaxa.jp/en/data/policy/), not read |
| Laser from orbit: ICESat-2, GEDI | Laser, 2018 on | Not counted | | NASA. Lines of points, not a surface |
| Laser survey from the air | | None found | | |

All three see roofs and trees as well as ground. Licences: [CHORE-1](../chores/chore-1-licences-for-baku.md).

### Along the streets

79.9 km of streets and cycleways, a point every 10 m, grade taken over 30 m.

| Heights taken | | Copernicus | SRTM | AW3D30 | Two sources agree on grade within 1 point |
|---|---|--:|--:|--:|--:|
| **As published**, between cells | Steeper than 8% | 30.7% | 15.2% | 37.5% | **9 to 11% of points** |
| | Changes between up and down, per km | 14.2 | 7.7 | 15.8 | |
| Smoothed 60 m along the street | Steeper than 8% | 17.9% | 9.9% | 24.3% | 13 to 16% |
| **Lowest cell within 45 m, then smoothed 150 m** | Steeper than 8% | 3.9% | 1.6% | 3.1% | **34 to 39%** |
| | Changes between up and down, per km | 1.2 | 0.7 | 1.0 | |

What this says:

1. **As published, the heights are roofs.** Nearly a third of the street length would be steeper than 8%, and the sources contradict each other block by block. Copernicus is the roughest because it is the sharpest: it sees each building.
2. **The city's shape is real.** All three put streets between -29 m by the sea and 80 to 100 m on the hill. Mehdi Hüseyn Street climbs about 60 m in 1.9 km in each of them. Two sources differ by 2.3 to 2.7 m at half the points.
3. **Fitting to streets helps a lot, and this first try is not good enough.** Agreement on grade rises from one point in ten to more than one in three. But "the lowest cell" also picks up holes in the data: it puts parts of Neftçilər Avenue at -35 m, below the sea. San Francisco has 9 of 10 blocks within 1 point.
4. **Hills here will be estimates.** No method on this data can pass gate G3 of [ADR 0001](../adr/0001-platform-and-architecture.md) as written, because there is no true grade to compare with.

69% of the street length is below 0 m in Copernicus and SRTM, 64% in AW3D30.

### A better fit: the idea to try

For [FRQ-11](../frq/frq-11-hills-from-rough-heights.md). Not tried.

- **A cell under a roof is a ceiling, not a measurement.** Radar never reads below the ground, apart from noise. So a cell covered by buildings or trees says only "the ground is not higher than this". A cell over open ground (a square, a wide avenue, the seafront, a park lawn) is an estimate. The map's building outlines and a canopy map tell the two apart.
- **Solve heights on the lane graph, not on a grid.** One unknown every 10 m of street. Keep streets smooth along their length, equal where they meet, near the open cells, under the ceilings.
- **Use what the map knows.** The sea is flat and the shore is mapped. 86 flights of steps say which way is up, and 16 say how many steps. Nothing may lie below the sea.
- **Give every block an error band**, from how many open cells hold it and how far the three sources, each fitted the same way, disagree. The value comes from one source. The others only say how far to trust it, which is what [ADR 0002](../adr/0002-data-and-licences.md) allows.
- **Check against data kept out of the fit**: laser points from orbit at open places, and steps with a count. One study of a city found ICESat-2 ground heights [3.6 m off](https://doi.org/10.1109/LGRS.2021.3127540) among buildings and far better in the open, so it can check the seafront and squares, not every block.

A recorded ride by someone in Baku with a barometer would settle more than any of these. Nobody has been asked.

## Trees

Meta and WRI publish a [canopy height map](https://registry.opendata.aws/dataforgood-fb-forests/) at about 1 m, listed as CC BY 4.0, made by a model from satellite photos. Its file for Baku is there, 38 MB.

| In the box, 748 ha | |
|---|--:|
| Canopy 3 m or taller | 48.2 ha, 6.4% |
| Crown tops (highest cell within 3 m) | 3,213 |
| Mapped single trees with canopy within 3 m | 172 of 353, **49%** |
| The same at random points | 11% |

It sees a tree at half the places where the map has one. In San Francisco's parks the laser survey found 76% and 90%. A candidate, with a known weakness: it is a model's guess, its photos have no single date, and nobody checked what it takes for a tree.

## The law, so far only in the news

The Law on Road Traffic is No. 517-IQ of 1998. Its text at [e-qanun.az](https://e-qanun.az/framework/3615) is drawn by a script and could not be read by a plain download. **Nothing below was read in the law itself**, and several lines were read only as search results: [CHORE-2](../chores/chore-2-read-the-law.md).

- Where nothing is posted in a town: 60 km/h. A draft of 17 December 2026 would make it 50 (FRQ-10).
- Cyclists' rules are in Articles 38 and 46, by a [traffic police statement](https://report.az/hadise/dyp-den-velosiped-suruculerine-muraciet), which also says riding on sidewalks is banned and that a bikeway must be used where there is one. FRQ-10 read a ministry statement that allows the sidewalk if nobody is hindered. **The two disagree.**
- An [amending law](https://meclis.gov.az/documents/1196-VIQD.pdf) defines a bicycle lane, a bicycle path, a bicycle road and small electric vehicles.
- The [newest change](https://president.az/az/articles/view/75510) was signed on 15 December 2026 and takes effect on 1 January 2027. It touches Article 35.
- Who gives way where no sign stands, and at roundabouts: not found.
- The Old City: a [ministry page](https://mincom.gov.az/en/media-en/news/implementation-of-important-changes-proposed-on-icherisheher-and-aziz-aliyev-street-begins), undated, says most vehicles may not enter.

## Evidence to check streets with

There is no official record to compare with, so the `fidelity-check` skill needs photos: [CHORE-6](../chores/chore-6-checking-without-official-records.md).

| Source | Found |
|---|---|
| Wikimedia Commons | 500 or more placed photos within 1.5 km of the centre (the service stops at 500). Dates and what they show: not looked at |
| KartaView | An empty answer for Fountain Square. Not settled |
| Mapillary | Not checked: it needs a key |

## Not used, and why

| Source | Verdict |
|---|---|
| opendata.az | Terms claim all rights and do not cover changed versions (FRQ-10). Needs written permission |
| GlobalBuildingAtlas | Non-commercial (FRQ-10) |
| Building outlines by Microsoft or Google | Made from Bing and Google pictures. ADR 0002 bars both as input |
| FABDEM, a ground model with buildings removed | Non-commercial, as far as we know. Not read |

## Not checked

- Every licence named here. Only the summaries were read.
- Whether any number above matches the street. No photo was opened.
- ICESat-2 and GEDI: how many points cross the box, and whether they can be fetched without an account.
- The canopy map's second version and its licence.
- Which store a build should download Copernicus from, and whether that needs an account.
- The larger area the Flame Towers and 28 May station need. All counts are for FRQ-10's box.
- The scripts were written once and reviewed by nobody. A count that matters should be made again by `npm run data:audit` once it knows Baku.
