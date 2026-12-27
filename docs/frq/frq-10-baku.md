# FRQ-10: A map of Baku

Status: requested, 2026-12-26. Requirement: CITY-3 (more cities from the same pipeline). Budget: [the quality PRD](../prd/02-quality.md).

## Request

Ride Baku, Azerbaijan, as a third city beside San Francisco and Saskatoon.

## In short

- **Good news:** central Baku has a real, joined-up network of bikeways, and OpenStreetMap has most of it.
- **Hard news:** this would be the first city with **no official record we can use** and **no laser survey**. Hills would be rough, half the speed limits are unknown, and so is who must stop at most junctions.
- **So the first step is small:** a test of the ground heights, then a decision by the player. See part 0.

## Today

[FRQ-1](frq-1-saskatoon.md) gave each city its own file of sources (`pipeline/<city>.ts`) and settings (`src/world/cities.ts`). Units, saved rides and the city choice take a third city as they are. These do not:

| Where | What goes wrong in Baku |
|---|---|
| `pipeline/download.ts`, `pipeline/canada.ts` | Heights of 0 m or less are read as "no data". Central Baku lies mostly **below** sea level. The pack itself stores such heights correctly |
| `src/render/land.ts` | Land beyond the pack is painted as water wherever it is lower than 0.7 m |
| `src/world/evidence.ts`, `src/route/gpx.ts` | Speed limits, signals and stop signs are always called the city's own records. Here they would come from the map |
| `src/world/places.ts` | Search drops most accents, but not `ə` and `ı`. "Icerisheher" does not find İçərişəhər, and "kucesi" does not find küçəsi, the word for street |

## What the data looks like

Counted live from OpenStreetMap on 2026-12-26 for one central box, 3.1 by 2.4 km (south 40.358, west 49.826, north 40.380, east 49.862): the Old City, the seafront, Nizami Street and 28 May station. Saskatoon's numbers are from [its audit](../research/05-saskatoon-data.md).

| What | Baku | Saskatoon | Meaning |
|---|--:|--:|---|
| Streets | 65.6 km | 102 km | |
| with a speed limit | 47% of the length | 99%, city record | **Half have no known limit** |
| with a lane count | 32% of the length | 59% of the pieces | Most would be assumed |
| one-way | 84% of the length | not counted | Direct ways will be rare |
| Bikeways, lanes and tracks | 26.4 km | 25 street pieces | 21.2 km of it is one connected network |
| Signals, stop signs, yield signs | 78, 18, 8 | 67 signals, signs from the city | Streets meet at 327 points, so **who must stop is mostly unknown** |
| Buildings | 1,362 | 6,434 | Big blocks, or gaps in the map: not checked |
| with a height or a number of floors | 47% | 1%, the rest by laser | The others have nothing to go by |
| Trees mapped one by one | 353 | by laser | Few |
| Streets named in English too | 460 of 465 | | Helps search |

The transport agency, AYNA, counted [67.8 km of bikeways in the whole city in October 2026](https://report.az/infrastruktur/bakida-mikromobillik-zolaqlarinin-uzunlugu-68-kilometre-catdirilib) and plans 100 km by 2030. It [extended the Vaqif Avenue lanes on 22 December](https://ayna.gov.az/az/news/yeni-mikromobillik-zolaqlari-seherin-merkezini-metronun-genclik-stansiyasi-ile-elaqelendirir-1314), so any map of them ages fast.

### Ground: the weakest part

| Source | Verdict |
|---|---|
| Copernicus 30 m | **Not published here.** The file for Baku is missing from the public store, as are four others we tried over Azerbaijan and Armenia; San Francisco's is there |
| Copernicus 90 m | Published. Too coarse for a street, fine for the land beyond |
| SRTM 30 m, radar, flown in 2000 | Covers Baku. NASA's reworked version, NASADEM, is listed as shared without restriction; its terms still have to be read at the source |
| Laser survey | None found |

Both sources give street heights from about -27 m by the sea to 87 m (Copernicus) or 102 m (SRTM) on the hill in the south-west corner, so the climb is real. The detail is not to be trusted: they put 8% and 14% of street length steeper than 8%. Neftçilər Avenue, along the sea, spreads over 10 to 12 m in height. Both see roofs as well as ground, and we cannot yet tell which of the two they saw.

### Speed: one number decides the map

The law says [60 km/h in towns where nothing is posted](https://en.apa.az/infrastructure/azerbaijan-to-reduce-speed-limit-in-populated-areas-from-60-kmh-to-50-kmh-542828). A draft law of 17 December 2026 would make it 50. Our stress rule for streets without a bikeway (55.3 km), tried with each:

| Assumed where unknown | Easy | Busy | Hard |
|---|--:|--:|--:|
| 60 km/h, the law today | 10% | 3% | **87%** |
| 50 km/h, the draft | 10% | 55% | 35% |

Neither is a finding about Baku. It is one assumption, painted over half the streets.

### Other sources

| Source | Verdict |
|---|---|
| [opendata.az](https://opendata.az/en), the state portal | Lists 69 transport and 33 geography sets; not opened yet. Its [terms](https://opendata.az/en/page/term-of-use) let you use, copy and share, but claim all rights to the content and do not mention changed versions. **Not usable under [ADR 0002](../adr/0002-data-and-licences.md) without written permission** |
| GlobalBuildingAtlas, building models with heights | [Non-commercial](https://huggingface.co/datasets/vitrobot/GBA.LoD1/blob/main/README.md): ruled out by ADR 0002. Its separate height file was not checked |

## Scope

In order. Each part ends with something to look at.

| Part | What it gives | Size |
|---|---|---|
| **0. Try the ground** | Ten streets in Baku, ridden on SRTM heights in a rough build. The player says if hills this rough are worth having | Small |
| **A. Ready for a city like this** | The four faults above, fixed and tested. A source for each fact, not for each city. Useful for any later city | Medium |
| **B. Baku, rideable** | The `data-audit` skill, a pack, a suggested ride on the connected lanes, and the city on the title screen. Move the north edge out a few blocks: 28 May station lies right on it | Large |
| **C. Baku, recognisable** | The Old City walls, the Maiden Tower, Government House, the Caspian at its own level, near [-29 m](https://report.az/en/ecology/researcher-caspian-sea-level-hits-48-year-record-low) | Medium |

If part 0 fails, part A is still worth doing, and Baku waits for better ground data.

**Not asked for here:** the whole city, menus in Azerbaijani, the Formula 1 circuit as a race.

## Watch out

- **Unknown must look unknown.** A street with no known limit must not look calm, and must not be painted Hard as if that were known. The `cycling-safety-expert` agent decides how it is shown and how routes treat it, before part B.
- **Rough hills must say so.** Climb and gradient are on screen all the time. In Baku they need a mark that they are estimates.
- **Who must stop.** Saskatoon's "not known who must stop: be ready to" would be the usual case. Check what the law says where there is no sign, and give traffic that rule.
- **Riding law is only read in the news so far.** The Interior Ministry said in [May 2026](https://www.azernews.az/nation/259140.html) that riders may use a sidewalk only if they do not obstruct people, and must use a bike lane where there is one. The second would change routes. Read the law itself.
- **The seafront park.** Its paths carry no word on bicycles, so the game would keep riders out. Visitors' accounts disagree on whether bikes are allowed. Find the park's own rule; do not guess.
- **`cycleway=shoulder`** is on 90 street pieces. It is the edge of the road, not a bikeway.
- **Race weeks.** The Grand Prix runs on streets in this area, next on [24 to 26 September 2027](https://report.az/en/formula-1/azerbaijan-grand-prix-set-for-september-24-26-in-2027). Do not take the map data near those dates.
- **One source per property.** Nearly everything here is OpenStreetMap. Gaps stay gaps.

## Done when

- The same commands build all three cities, and the other two packs are byte for byte what they were.
- A test rides and routes on ground below sea level, and pictures from the hill show land as land and the sea as sea.
- `icerisheher`, `nizami kucesi` and `28 may` each find the right place, typed on an English keyboard. A test proves it.
- No fact in Baku is called a city record, and every one shows its source and date.
- The game tells the player how much of a route has an unknown speed limit or an unknown right of way.
- A ride between 28 May station and the Old City can be planned and ridden from end to end.
- The `fidelity-check` skill has been run on Baku and its error rate is written down, with gradients at 20 blocks compared with a second source.
- The `route-safety-review` skill has passed the wording and the scores.
- Start-up and frame budgets hold in all three cities, inside an allowance set by the `performance-engineer` agent.

## Questions for the player

- **Are rough hills acceptable?** This decides whether to go on after part 0.
- What draws you to Baku? Have you ridden there, or do you know someone who could check streets?
- Street names in Azerbaijani, in English, or both?
- Is the centre the right first area? It leaves out Heydar Aliyev Center and most of the newer seafront.

## Not checked

- The data was counted, not compared with the street. No place in Baku has been looked at in photos.
- Stress shares use the rule in `src/route/stress.ts` on raw map tags. A built pack will differ somewhat.
- Bikeway lengths count a lane twice if the map draws it twice.
- The Flame Towers were not found by name in the map data, so whether this box holds them is open.
