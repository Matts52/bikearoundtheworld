# Research 7: Baku, from public data

Measured 2026-12-27 for [FRQ-10](../frq/frq-10-baku.md) and [the Baku lifecycle](../cycles/baku-lifecycle.md). Counts of the map, photos, trees and laser points come from `npm run data:audit -- --city baku`; the saved result is [baku-pilot-audit.json](data/baku-pilot-audit.json). They were first made by throwaway scripts in a smaller box: [how the two compare](#the-script-against-the-first-counts). Lengths count only what lies inside the area.

## In short

- **Ground is better than FRQ-10 feared, and still the hard part.** Copernicus opened its 30 m heights for Azerbaijan in December 2023. Three independent sources now cover Baku. As published, none gives a usable grade for a block. Fitted to the streets, they start to agree.
- **59% of the street length lies below sea level.** Two faults in the game would hide or drown it: [BUG-2](../bugs/bug-2-heights-below-sea-level.md), [BUG-3](../bugs/bug-3-low-land-drawn-as-sea.md).
- **The map is joined up.** By the game's own rule, 96% of the streets and cycleways are one network.
- **Who must stop is unknown at 79% of junctions**, and the speed limit on 58% of the street length.
- **114 of 119 street names hold a letter our search could not match** when this was counted ([BUG-4](../bugs/bug-4-search-misses-letters.md)).
- **Laser heights from orbit cross the area, and need no account**: 585 points on 13 passes. They can check a ground made from the other three.
- **Open photos are many on Wikimedia Commons and few elsewhere**: 4,492 there, 908 of them taken in 2026, though most of those opened so far show buildings, not streets. Pictures from a moving car are all from 2019.

## The area

South 40.356, west 49.823, north 40.3816, east 49.862: 3.3 by 2.8 km, 941 ha, some of it sea. It is `BAKU` in `pipeline/pilot-area.ts`. It holds 28 May station, the Old City, the three Flame Towers, the funicular and the seafront between them.

| Edge | Reason |
|---|---|
| **South, 40.356** | Holds all of the Highland Park, the terrace above the funicular (its south end is 11 m inside; the upper station is 252 m inside). Cuts three streets and no junction. The first suggestion, 40.358, ran 7 m from the junction where Abbasqulu Abbaszadə Street meets İzzət Nəbiyev Street |
| **West, 49.823** | 200 m past the nearest Flame Tower, so all three can be ridden around. Cuts 14 streets, the fewest of ten lines tried between 49.820 and 49.8245 |
| **North, 40.3816** | 87 m past the railway station. FRQ-10's edge, 40.380, ran through it. A larger area adds mostly unknowns: the box first suggested (40.358, 49.820, 40.384, 49.862) has 20 km more street and a known speed limit on 37% of it, against 42% here |
| **East, 49.862** | FRQ-10's own. Holds all of the seafront park this side of the port, which ends 455 m inside, and the junction of Nizami and Sabit Orucov streets. Cuts five streets |

**Known cost.** The west edge strands 0.6 km of small streets (Qədirli and Cəfərov Qardaşları) whose way out lies west of it. Seen from inside, they are not joined to anything.

The Grand Prix runs through this area on 24 to 26 September 2027 ([CHORE-8](../chores/chore-8-map-date-and-refresh.md)).

## Streets, from OpenStreetMap

Downloaded 2026-12-27 through Overpass. "The game's rule" is `kindOf` in `pipeline/build.ts`, copied into the script.

| What | Count | Meaning |
|---|--:|---|
| Ways with a `highway` tag | 3,443, 287.2 km | |
| Kept as streets | 763, 85.8 km | |
| Kept as paths | 110, 17.5 km | Cycleways, and 0.2 km of footway marked for bicycles |
| **Left out** | 2,570, 183.9 km | Footways 123.9 km, service roads 46.2, **pedestrian streets 8.0**, **steps 3.7 (222 ways)**, a race track 1.4 |
| Street length with a speed limit | 35.9 km, 42% | 60 on 25.8 km, 30 on 5.1, 50 on 2.9, 20 on 1.6, 40 on 0.5 |
| Street length with a lane count | 24.3 km, 28% | |
| One-way | 68.0 km, 79% | |
| With a bus lane | 10.9 km, 111 ways | Whether a bicycle may use one: the law, below |
| With any parking tag | 6.5 km | 92% would be assumed |
| With a sidewalk tag | 9.6 km | Sidewalks drawn apart: 36.7 km |
| Paved in stone (sett, cobbles) | 3.0 km | The Old City: Böyük Qala, Kiçik Qala, Qüllə, Asəf Zeynallı and others |
| Any access tag on a street | 3 ways, 0.1 km | Tolstoy Street, private to cars. **The Old City's limit on cars is not on the map** |
| Streets in a tunnel | 2 ways, 0.1 km | Mirzəağa Əliyev and Füzuli streets, both main roads: [BUG-6](../bugs/bug-6-tunnel-streets-on-the-surface.md). 7 more ways, 0.1 km, pass through a building |
| Streets on a bridge | 0 | |
| Turn bans | 92 | |
| Without a name | 104 ways, 6.8 km | |

**Speed limits by class.** On residential streets, 27.9 of 41.6 km have no limit on the map. Where one is mapped it is 60 on 8.3 km and 30 or less on 4.6 km. So "60 where unknown" is not a finding about Baku's side streets: two mapped kilometres in five are slower. Main roads (trunk, primary) are 60 wherever mapped.

**Joined up.** Following shared points, the kept streets and cycleways fall into 13 parts. The largest holds 98.8 of 103.3 km. Most of the rest is cycleway the map does not tie to a street: 2.0 km in the Central Park, 0.5 km by the seafront, 0.4 km near the Flame Towers.

### Bikeways

| What | Length | Meaning |
|---|--:|---|
| Cycleways apart from streets | 17.3 km | 5.4 km of it shared with people on foot |
| Lanes and tracks on streets | 11.2 km, 119 ways | Lanes 7.0, tracks 4.2 |
| `cycleway=shoulder` | 6.8 km, 87 ways | The edge of the road, not a bikeway. Our rule already ignores it |
| Lane on the **left** of a one-way street, with the traffic | 3.6 km, 37 ways | Nizami, Üzeyir Hacıbəyli, Mehdi Mehdizadə. The graph knows `bikeLeft` |
| **Two-way bikeway on a one-way street** | **3.0 km, 28 ways** | Azərbaycan Avenue, İstiqlaliyyət, Mirzəağa Əliyev (tracks); Bülbül Avenue (lane). **Saskatoon's rule would give it to one direction only**: [BUG-7](../bugs/bug-7-two-way-bikeway-one-direction.md) |
| Bicycles allowed against the traffic with no lane or track | 1.7 km, 20 ways | Azadlıq Avenue, Rəsul Rza and others: a shoulder at most |
| Width, buffer, what separates it | none | |

AYNA, the transport agency, reported 47 km on 43 streets in December 2025, 63.2 km in May 2026 and 67.8 km in October 2026 for the whole city. It was reported to be [fencing lanes on İstiqlaliyyət Street and Azərbaycan Avenue](https://caliber.az/en/post/bike-paths-being-fenced-off-in-centre-of-baku) in January 2024, which fits the tracks the map draws there. More central streets are [being closed to cars](https://report.az/infrastruktur/bakida-daha-bir-nece-merkezi-kuce-piyadalasdirilir). **The centre changes by the month**: [CHORE-8](../chores/chore-8-map-date-and-refresh.md).

### Where the map is silent about bicycles

| Place | On the map | By the game's rule |
|---|---|---|
| Pedestrian streets, 8.0 km | 56 of 58 ways say nothing about bicycles. Nizami Street is among them | Left out |
| The seafront park | 23.1 km of footways, no word on bicycles. **Also a 2.3 km cycleway**, which FRQ-10 missed. First count, not repeated by the script | The cycleway is kept, the rest left out |
| Steps | 222 ways. 48 say whether there is a ramp, 102 which way is up, 18 how many steps | Drawn, not ridden |
| Underpasses on foot | 47 ways, 1.9 km | Left out |

The park's [own page on bicycles](https://bulvar.gov.az/en/park/sports/velosipedler) is about hiring one. No rule on riding was found. [FRQ-15](../frq/frq-15-streets-for-walking.md) and [CHORE-3](../chores/chore-3-letters-from-the-player.md).

### Junctions

| What | Count |
|---|--:|
| Junctions of three or more street arms | 442 |
| with a signal within 30 m | 67 |
| with a stop or give-way sign within 30 m, no signal | 27 |
| **with nothing mapped** | **348, 79%** |
| Signals, stop signs, give-way signs | 93, 21, 11 |
| Crossings on foot | 630: 114 with lights, 167 without, 348 not said, 1 marked "informal" |
| Roundabouts | 1, Azneft |
| Streets marked as priority roads | 0 |
| Gates, lift gates, bollards | 103. Only 6 stand on a street the game keeps |

[FRQ-13](../frq/frq-13-a-mostly-unknown-city.md) is about this table.

### Names

119 different street names. **114 hold ə, ı or İ.** 108 also have an English name, 103 a Russian one, 6 an old name. 95 end in `küçəsi` (street), 7 in `prospekti` (avenue). One is in Cyrillic. [FRQ-14](../frq/frq-14-names-in-two-languages.md).

### Buildings, trees, water

| What | Count | Meaning |
|---|--:|---|
| Buildings | 1,658 | |
| with a height, with floors, with either | 28, 850, 862 | **48% have nothing to go by** |
| The Flame Towers | Three, named "Tower 1" to "Tower 3", 181.8, 164.6 and 160.8 m | All inside the area. FRQ-10 could not find them by name |
| Trees mapped one by one, rows of trees | 391, 95 | One has a height, none a kind |
| Coastline | Mapped | The sea need not be guessed from ground height |
| Points with a height | 2 | |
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
| Laser from orbit: ICESat-2, GEDI | Laser, 2018 on | Yes, as lines of points, not a surface: [below](#laser-points-from-orbit) | -45.7 m: heights are above the ellipsoid | NASA |
| Laser survey from the air | | None found | | |

All three see roofs and trees as well as ground. Licences: [CHORE-1](../chores/chore-1-licences-for-baku.md).

### Along the streets

Streets and cycleways, a point every 10 m, grade taken over 30 m. **The first row is the script's, for this area. The others are the first counts, for FRQ-10's box**; [FRQ-11](../frq/frq-11-hills-from-rough-heights.md) is where a fit is made and judged.

| Heights taken | | Copernicus | SRTM | AW3D30 | Two sources agree on grade within 1 point |
|---|---|--:|--:|--:|--:|
| **As published**, between cells | Steeper than 8% | 29.3% | 15.7% | 35.2% | **10 to 12% of points** |
| | Changes between up and down, per km | 14.2 | 7.7 | 15.8 | |
| Smoothed 60 m along the street | Steeper than 8% | 17.9% | 9.9% | 24.3% | 13 to 16% |
| **Lowest cell within 45 m, then smoothed 150 m** | Steeper than 8% | 3.9% | 1.6% | 3.1% | **34 to 39%** |
| | Changes between up and down, per km | 1.2 | 0.7 | 1.0 | |

What this says:

1. **As published, the heights are roofs.** Nearly a third of the street length would be steeper than 8%, and the sources contradict each other block by block. Copernicus is the roughest because it is the sharpest: it sees each building.
2. **The city's shape is real.** All three put streets between about -28 m by the sea and 106 to 115 m on the hill. Mehdi Hüseyn Street climbs about 60 m in 1.9 km in each of them. Two sources differ by 2.3 to 2.7 m at half the points.
3. **Fitting to streets helps a lot, and this first try is not good enough.** Agreement on grade rises from one point in ten to more than one in three. But "the lowest cell" also picks up holes in the data: it puts parts of Neftçilər Avenue at -35 m, below the sea. San Francisco has 9 of 10 blocks within 1 point.
4. **Hills here will be estimates.** No method on this data can pass gate G3 of [ADR 0001](../adr/0001-platform-and-architecture.md) as written, because there is no true grade to compare with.

59% of the street length is below 0 m in Copernicus and SRTM, 54% in AW3D30. In FRQ-10's lower box it was 69% and 63%.

### Laser points from orbit

NASA's catalogue lists 48 ICESat-2 passes near the area, from November 2018 to August 2026. [OpenAltimetry](https://openaltimetry.earthdatacloud.nasa.gov/data/) reads out their points (product ATL08, one for each 100 m of a beam) **without an account**. It served 26 of the 48. For the other 22 it gave nothing for 40 km around: cloud, or passes it does not hold. They are not counted as zero.

- **585 points on 13 passes lie inside the area**, in lines running north to south. About 100 are over the sea and 234 are within 15 m of a street or cycleway.
- **Their heights are above the ellipsoid.** The sea reads about -45.7 m where Copernicus says -28.0, so take off that difference before comparing.
- **They read lower than Copernicus on land**, by about 2 m in the middle case once that is done. That fits a radar that sees roofs. Half the points lie within about 2.5 m of that middle.
- **A point stands for 100 m of ground**, so it can check a height, not a grade.
- A trap: the service's `getTracks` answers "none" for this area on every date, because it knows only the middle line of a pass and not its six beams.

GEDI passed over with 50 files, May 2019 to August 2026. The files need an account, so its points were not counted.

The splits by sea, street and Copernicus were made once by a throwaway script. The 585 is the audit's.

### A better fit: the idea to try

For [FRQ-11](../frq/frq-11-hills-from-rough-heights.md). Not tried when this was written.

- **A cell under a roof is a ceiling, not a measurement.** Radar never reads below the ground, apart from noise. So a cell covered by buildings or trees says only "the ground is not higher than this". A cell over open ground (a square, a wide avenue, the seafront, a park lawn) is an estimate. The map's building outlines and a canopy map tell the two apart.
- **Solve heights on the lane graph, not on a grid.** One unknown every 10 m of street. Keep streets smooth along their length, equal where they meet, near the open cells, under the ceilings.
- **Use what the map knows.** The sea is flat and the shore is mapped. 102 flights of steps say which way is up, and 18 say how many steps. Nothing may lie below the sea.
- **Give every block an error band**, from how many open cells hold it and how far the three sources, each fitted the same way, disagree. The value comes from one source. The others only say how far to trust it, which is what [ADR 0002](../adr/0002-data-and-licences.md) allows.
- **Check against data kept out of the fit**: laser points from orbit at open places, and steps with a count. One study of a city found ICESat-2 ground heights [3.6 m off](https://doi.org/10.1109/LGRS.2021.3127540) among buildings and far better in the open, so it can check the seafront and squares, not every block.

A recorded ride by someone in Baku with a barometer would settle more than any of these. Nobody has been asked.

## Trees

Meta and WRI publish a [canopy height map](https://registry.opendata.aws/dataforgood-fb-forests/) at about 1 m, listed as CC BY 4.0, made by a model from satellite photos. Its file for Baku is there, 38 MB.

| In the area, 941 ha | |
|---|--:|
| Canopy 3 m or taller | 65.2 ha, 6.9% |
| Crown tops (highest cell within 3 m) | 4,737 |
| Mapped single trees with canopy within 3 m | 161 of 391, **41%** |
| The same at random points | 11% |

It sees a tree at two in five of the places where the map has one. Of the 38 mapped trees the larger area adds, it sees one: the map's trees are small there, or new, or the model is wrong, and nobody looked. In San Francisco's parks the laser survey found 76% and 90%. A candidate, with a known weakness: it is a model's guess, its photos have no single date, and nobody checked what it takes for a tree.

## The law, read at the source

Read 2026-12-27 for [CHORE-2](../chores/chore-2-read-the-law.md): the Law on Road Traffic, No. 517-IQ of 3 July 1998, at [e-qanun.az/framework/3423](https://e-qanun.az/framework/3423), marked "in force". **The address we had, number 3615, is another document** (an order of 2001 about the prosecutor's office).

- **Version read:** the state's joined-up text, its file dated 26 October 2026, with every change up to [438-VIIQD](https://meclis.gov.az//documents/438-VIIQD.pdf) (published 3 August 2026). The [law of 15 December 2026](https://president.az/az/articles/view/75510) lists no later change. It takes effect on 1 January 2027 and only removes one paragraph of Article 35, on replacing a driving licence.
- **"Since"** below is the last change the state's text notes for that passage. Where the changing law names no start date, the day it was published is given. "1998" means no change is noted.
- **The English is ours**, checked by nobody who speaks Azerbaijani. The law says "vehicle" (nəqliyyat vasitəsi) for bicycles too (Article 1, points 17 and 28).

### A new law is on its way, and it changes some answers

**The 50 km/h draft is a whole new Law on Road Traffic, not a small change.** Parliament publishes [the draft](https://meclis.gov.az/news-layihe.php?id=2795&lang=az&par=0). It is item 19, first reading, on the [proposed agenda for 28 December 2026](https://meclis.gov.az/news-cari.php?id=1072&lang=az). **It has not passed.** Its Article 87 would start it on **1 July 2027** and end the 1998 law, so every article number below would change.

| | Law in force | Draft, first reading |
|---|---|---|
| Limit in a town | 60 | 50 (57.2) |
| Bus lane | Not for bicycles | Allowed where the bus lane is on the right and there is no bicycle lane (48.10) |
| Footway | No permission given | Banned, with exceptions: children, a rider carrying a child under 7, and a marked pedestrian strip when the road's edge cannot be used (48.2 to 48.4, 48.7.1) |
| Left turn, two or more lanes one way | Banned | Only on foot, unless a left turn is allowed from the right lane (48.7.9, 48.8) |
| Against a one-way street | Not dealt with in words | Banned for all vehicles (56.3) |
| Equal streets, roundabouts | From the right; circle first | The same (72.5) |

### The eleven answers

**1. The limit where nothing is posted: 60 km/h in a town, 20 in a residential zone and in a yard.** Article 50, part II, point 1. Since 2 July 2010 for the 20; the note on scooters since 24 July 2024.
> yaşayış məntəqələri daxilində — saatda 60 kilometrdən çox olmayan sürətlə (səlahiyyətli orqanlar yolun müəyyən sahələrində daha yuxarı hədd müəyyən edə bilərlər, lakin bu hədd saatda 90 kilometrdən çox ola bilməz), yaşayış zonalarında və həyət ərazilərində isə saatda 20 kilometrdən çox olmayan sürətlə

"Within settlements, at no more than 60 km/h (the authorities may set a higher limit on certain stretches, but not above 90), and in residential zones and yards at no more than 20 km/h." A residential zone is only what signs 5.51 and 5.52 mark (Article 1, point 50). A street of homes without the sign is 60.

**2. Equal streets, no sign or light: give way to the right.** Article 77, part III. Since 1998.
> Eyni əhəmiyyətli yolların kəsişdiyi yolayrıcında relssiz nəqliyyat vasitəsinin sürücüsü sağdan yaxınlaşan nəqliyyat vasitələrinə yol verməlidir.

"Where roads of equal importance cross, the driver of a vehicle not on rails must give way to vehicles approaching from the right."
- Turning left, also give way to those coming straight on or turning right (part IV).
- Turning into a street, give way to people crossing it on foot, and to cyclists crossing it on a bikeway (Article 75, part I).
- A light that is off or flashes yellow counts as no light (Article 75, part IV).
- Streets are **not** equal where signs mark a main road, where one is paved and the other is earth, or at the way out of a yard or other land beside the road (Article 1, point 9). Width, lanes and traffic are not named. A big avenue without signs is equal to a side street.

**3. Roundabout: those in the circle go first, unless signs say otherwise.** Article 42, part XV. Added by a law of 6 November 2007.
> Yol nişanları ilə hərəkət üstünlüyü müəyyən edilməmişdirsə, dairəvi hərəkət təşkil olunmuş yolayrıcına daxil olan sürücü dairədə hərəkət edən nəqliyyat vasitələrinə yol verməlidir.

"If signs do not set who goes first, a driver entering a junction with circular traffic must give way to vehicles moving in the circle."

**4. Cyclists: from 14, at the right edge, in single file. No left turn from the saddle on a street with two or more lanes in that direction, or with trams.**
- Age, Article 33, part II, point 1 (since 24 July 2024 in this wording; 14 before that too):
  > velosipedi, kiçik elektrik nəqliyyat vasitəsini və ya arabanı idarəetmə hüququ - 14 yaşdan

  "The right to drive a bicycle, small electric vehicle or cart: from 14." No licence is needed (part IV).
- Place, Article 46, part I. Since 26 March 2026, three months after [307-VIIQD](https://meclis.gov.az//documents/307-VIIQD.pdf) was published:
  > yalnız yolun sağ kənar zolağında, yol nişanları və ya yol nişanlanmasının tələblərinə riayət etməklə, mümkün qədər sağ tərəfdə bir cərgə ilə hərəkət etməlidirlər. Piyadalar üçün maneə yaratmamaq şərti ilə velosipedlərin yol çiyini ilə hərəkətinə icazə verilir.

  "[Bicycles] must move only in the road's right-hand edge lane, obeying signs and markings, as far right as possible, in single file. Bicycles may use the **shoulder** if they do not hinder people on foot."
- Left turn, Article 46, part II, point 4, in the list of what a rider is forbidden. The point itself since 1998:
  > tramvay hərəkəti olan yollarda və həmin istiqamətdə hərəkət üçün birdən artıq zolağı olan yollarda sola və ya geriyə dönmək

  "To turn left or turn round on roads with trams, and on roads with more than one lane in that direction." How to turn instead, the law does not say. A [police officer said in 2021](https://report.az/hadise/dyp-den-velosiped-suruculerine-muraciet): get off and push across. That fits answer 5. Elsewhere a left turn is allowed, with a hand signal (Article 42, parts I and II).

**5. Sidewalks: no permission to ride. Pushing makes you a pedestrian. Pedestrian streets: the law does not say.**
- Article 1, point 16 (since 1998):
  > səki – yolun hərəkət hissəsinə bitişik olan və ya qazon vasitəsilə ondan ayrılmış, piyadaların hərəkəti üçün nəzərdə tutulan hissəsidir

  "Sidewalk: the part beside the carriageway, or parted from it by a lawn, meant for people on foot." No sentence names a bicycle on a sidewalk. That riding there is not allowed is **our reading**, from this and from "only" in Article 46.
- Pushing, Article 1, point 36: a person who is **velosiped … aparan** (leading a bicycle) "piyadaya bərabər tutulur", counts as a pedestrian.
- The words "pedestrian street" and "pedestrian zone" are not in the law. What holds is the sign at the entrance: 3.2 closes a street to all vehicles, bicycles too, apart from public transport and those of people who live or work there or serve it (Article 64, part V); 3.9 to bicycles; 3.3 to motor vehicles only; 4.6 marks a way for people on foot. **The map does not give us these signs.**
- Parks: the law lets small electric vehicles into parks (Article 46-1, 10 km/h) and says nothing about bicycles there. So the park must be asked: [CHORE-3](../chores/chore-3-letters-from-the-player.md).

**6. Yes: where there is a bikeway, a cyclist must not use the road beside it.** Article 46, part II, point 3. Since 24 July 2024 in this wording.
> velosiped yolu olduğu halda, onun yanındakı yolla hərəkət etmək (yalnız velosipedçilərə şamil edilir)

"[Forbidden:] where there is a bicycle road, to move along the road beside it (applies to cyclists only)." Article 38 says the same as a duty. Not said: what "beside" covers, or what holds when the bikeway runs only the other way, is blocked, or is on the far side.

**7. Bus lanes: no.** Article 48, part IV. Since 1998.
> ümumi istifadədə olan nəqliyyat vasitələri üçün nəzərdə tutulmuş zolağı olan yollarda hərəkət edən digər nəqliyyat vasitələrinin həmin zolaqda hərəkəti və dayanması qadağandır

"On roads with a lane meant for public transport, other vehicles may not move or stop in that lane." It holds for lanes marked by signs 5.9 and 5.10.1 to 5.10.3. Crossing a broken line to turn is allowed. Bicycles are not excepted. A bicycle lane beside a bus lane must be a lane of its own, to the right of it (Article 46, part II-I). **Where the bus lane is the right-hand lane and there is no bikeway, the law does not say where a cyclist belongs**: Article 46 says "only the right-hand lane", Article 48 closes it.

**8. Against a one-way street: the law does not say it in words, and gives bicycles no exception.** The "no entry" sign (3.1) spares only public transport (Article 64, part V, point 1). A bicycle path is "a separate road or part of a road", so it may have its own direction; the law does not say so. A plate with a bicycle exists (7.4.7), and plates can limit a sign (Article 68). So: only where the map shows a bikeway running that way.

**9. Lane, path and road.** Article 1, points 15-1 to 15-3. Since 24 July 2024 ([1196-VIQD](https://meclis.gov.az/documents/1196-VIQD.pdf)).

| Word | Meaning, in short |
|---|---|
| velosiped zolağı, lane | "yolun hərəkət hissəsinin … uzununa nişanlama xətti ilə ayrılmış hissəsidir": part of the carriageway, set off by a line, with marking 1.26 |
| velosiped cığırı, path | "konstruktiv şəkildə ayrılır": a separate road or part of one, set apart by construction, with marking 1.26 |
| velosiped yolu, road | "velosiped cığırı və ya zolağıdır": either of the two |

- Who else: small electric vehicles. No other vehicle may drive, stop or park there (Article 48, part IV-I). People on foot may, only where there is no sidewalk, footway or shoulder, and without hindering cyclists (Article 40, part I, point 1). Turning vehicles may cross a broken line.
- How fast: 20 km/h for small electric vehicles (Article 38-1). **For bicycles the law sets no limit of their own.**
- Where a bikeway crosses a road away from a junction, with no lights, **the cyclist gives way** (Article 46, part III).

**10. Tunnels: no ban by itself.** Bicycles are banned from motorways (Article 43, part II, point 1) and from roads with sign 5.3, a road for cars (part IV), so a tunnel on such a road is closed to them. Elsewhere only a sign closes it. In a tunnel lights must be on (Article 73, part III), and overtaking (51), turning round (42) and stopping (52) are banned. Underpasses for pedestrians: push. Riding there is not dealt with in words.

**11. Passing: no distance is given. Lights: yes, in the dark. Helmets: unclear.**
- Passing: the law gives no metres for the gap at the side. A motor vehicle's driver must take "mümkün olan bütün tədbirləri", every possible measure, for the safe movement of the most vulnerable, cyclists among them (Article 37, part I, point 11). Since 24 July 2024 in this wording.
- Lights, Article 73, part III, point 1, in the dark, in poor visibility and in tunnels. Bicycles since 2 July 2010:
  > velosipedlərdə və kiçik elektrik nəqliyyat vasitələrində - faralar və ya fənərlər

  "on bicycles and small electric vehicles: headlights or lamps."
- Helmets, Article 46, part II, point 1: a rider may not move "təhlükəsizlik dəbilqələrindən istifadə qaydalarını pozmaqla", breaking the rules on using safety helmets. **No such rules for cyclists are in the law.** Police said in [2021](https://report.az/hadise/dyp-den-velosiped-suruculerine-muraciet) that a helmet is not compulsory, and in [2023](https://report.az/hadise/dyp-velosipedcilere-muraciet-edib) and [2024](https://report.az/hadise/dyp-velosiped-surenlere-muraciet-edib) that cyclists must use one. The game should state neither.

### Where officials and the law differ

| Statement | The law |
|---|---|
| Ministry, [31 May 2026, in English](https://www.azernews.az/nation/259140.html): bicycles on **sidewalks** are allowed if they do not obstruct pedestrians | Says **shoulder** (yol çiyini), in otherwise the same sentence. Probably a slip in the English report. The Azerbaijani original could not be opened |
| Same report: at **intersections** without bicycle lane markings cyclists must yield | Says where a bikeway crosses a road **away from** a junction |
| Police, 8 February 2021: riding on sidewalks and footways is banned | Not in those words, but it fits |

**The law is used.** If the ministry meant the shoulder, the two statements no longer clash.

### What it means for the game

For the `cycling-safety-expert` agent to judge; not decided here.

- Default 60, and 20 only where the map has a residential zone or a yard. Article 50.
- A junction with nothing on the map: right goes first, by law. **But "not on the map" is not "no sign on the street"**, so the panel should still say "not known", then the rule.
- Routes: not on the road beside a bikeway, not in bus lanes, not against one-way without a mapped bikeway, no riding on sidewalks.
- **Left turns are new.** On a street with two or more lanes in the rider's direction a route needs "get off and cross on foot", or another way round. Lane counts are on the map for 31% of the street length only.
- Look again before release, and before 1 July 2027.

**Not read:** the Code of Administrative Offences (fines), any city or park rule, the earlier versions of the law, and the draft beyond the articles on cycling, speed, passing and junctions. The Old City: a [ministry page](https://mincom.gov.az/en/media-en/news/implementation-of-important-changes-proposed-on-icherisheher-and-aziz-aliyev-street-begins), undated, says most vehicles may not enter; whether that covers bicycles is not known.

## Evidence to check streets with

There is no official record to compare with, so the `fidelity-check` skill needs photos: [CHORE-6](../chores/chore-6-checking-without-official-records.md).

| Source | Found |
|---|---|
| Wikimedia Commons | **4,492 placed photos inside the area.** Taken in 2026: 908. 2025: 103. 2024: 418. 2023: 136. 2020 to 2022: 190. 2013 to 2019: 2,348. Earlier: 380. No date: 9. Dates are what each page says: 33 "from 1970" are probably cameras with no clock set. The position may be the photographer's or the building's |
| KartaView | **2,139 pictures from 11 drives, all 2019.** Asked by place, it answers with one picture of each drive, which is why it looked nearly empty |
| Panoramax | 191 pictures, all January 2020, around the Old City |
| Mapillary | Not checked: it needs a key |

What the photos settle, place by place, is in [Baku in photos](07-baku-photos.md).

### Ten features drawn at random

One from each of ten kinds, drawn by a fixed seed before any photo was looked for. Then every open photo within 45 m (Commons) or 60 m (the drives, Panoramax) was listed, and the likeliest opened.

| Feature | Photo | Verdict |
|---|---|---|
| Tree, node 13005402027 | Drive, June 2019 | **Fits**: trees line both sides |
| Pedestrian area inside the Old City wall, way 370817621 | 2013 | **Probably fits**: a paved garden with benches, no cars |
| Three lanes, one way, Azneft, way 1167453168 | Drive, June 2019 | All traffic goes one way. Lanes cannot be counted |
| Steps beside the lower funicular station, way 626400423 | 2011 | Flights of steps are there. Which one is this cannot be told |
| Bikeway on Xaqani Street, way 1415063203 | 2015, 2016 | Shows buildings only, and is too old |
| Four floors, Əbdülkərim Əlizadə Street 13, way 175839292 | 2016, 2026 | Shows neighbours and plaques, not this house |
| One-way on Şəmsi Bədəlbəyli Street, 60 km/h on Zərifə Əliyeva Street, a signal (node 13866888798), a crossing (node 13014839234) | None | **Not checked** |

**Nothing was contradicted, and that says little**: two of ten fit, and no photo that helped is newer than 2019.

## The script against the first counts

The audit script was also run on the first box (south 40.358, west 49.826, north 40.380, east 49.862). **It gives the first counts again, nearly all to the last digit**: 645 streets, 362 junctions of which 280 with nothing mapped, 1,455 buildings, 107 names, 28 ways with a two-way bikeway, 48.2 ha of canopy. So the numbers above differ from the first ones because the area is larger. These differ for another reason. The first scripts are gone, so some reasons are guesses:

| What, in the first box | First | Script | Why |
|---|--:|--:|---|
| Crossings with lights, without, not said | 102, 105, 321 | 108, 130, 299 | The script also reads `crossing:signals`, `zebra`, `marked` and `unmarked` |
| Streets with an access tag | 0 | 2 ways | The script also reads `motor_vehicle` |
| Names with an old name | 3 | 5 | The script reads every `old_name` tag, on every piece of the street |
| Paved in stone | 3.3 km | 3.0 km | Not known. Perhaps paths were counted |
| Cycleways shared with people on foot | 2.9 km | 3.2 km | Not known. The script counts `foot=yes` and `foot=designated` |
| Steps that say something of a ramp | 37 | 40 | The script reads every `ramp` tag |
| Gates and bollards | 80 | 73 | Not known. The script counts gates, lift gates and bollards only |
| Separate parts of the network | 6 | 9 | The script cuts streets exactly at the edge, which leaves short ends |
| Below 0 m in AW3D30 | 64% | 63% | Not known: perhaps where along a street the points start |
| Crown tops | 3,213 | 3,403 | Not known: perhaps how cells of equal height are counted |
| Mapped trees with canopy within 3 m | 172, 49% | 160, 45% | Not known. Within 4 m the script's way gives 174 |

## Not used, and why

| Source | Verdict |
|---|---|
| opendata.az | Terms claim all rights and do not cover changed versions (FRQ-10). Needs written permission |
| GlobalBuildingAtlas | Non-commercial (FRQ-10) |
| Building outlines by Microsoft or Google | Made from Bing and Google pictures. ADR 0002 bars both as input |
| FABDEM, a ground model with buildings removed | Non-commercial, as far as we know. Not read |

## Not checked

- Every licence named here: for this research only the summaries were read. [CHORE-1](../chores/chore-1-licences-for-baku.md) is where they are read.
- Whether most numbers above match the street. Ten features were looked for in photos and two could be said to fit.
- GEDI's points: its files need an account, and none was made.
- The canopy map's second version and its licence.
- Which store a build should download Copernicus from, and whether that needs an account.
- The fitted rows under "Along the streets" and the seafront's lengths: made once by throwaway scripts that are gone. The audit script itself was written by one agent and reviewed by nobody yet.
