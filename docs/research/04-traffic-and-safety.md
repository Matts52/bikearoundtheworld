# Research 4: Traffic and safety

## Traffic

**Recommendation: our own small deterministic simulation in TypeScript, checked against SUMO offline.**

[SUMO](https://github.com/eclipse-sumo/sumo) is the reference tool and has been [joined to Unity](https://sumo.dlr.de/pdf/2024/2-1.pdf) and [Unreal](https://arxiv.org/html/2604.08497v1). For us it would be a separate native program, not a browser part, and its [own guide](https://github.com/eclipse-sumo/sumo/blob/main/docs/web/docs/Simulation/Bicycles.md) says it has no movement model made for bicycles, no special junction handling for them, and by default no overtaking on a single-lane road. Those are the moments this game is about.

- Cars follow with IDM and change lanes with MOBIL; signals run real phases, with timings assumed.
- Full behaviour within about 300 m of the rider, simple flow beyond. To be tuned.
- Fixed step and seeded chance: a scary junction can be replayed, tested and shared.
- Density is a player setting by time of day. We have no turning counts, so volumes are **assumed** and labelled.

## Route stress

**Recommendation: Level of Traffic Stress (LTS), from 1 (suits children) to 4 (strong and fearless).** It is published, explainable and needs data we mostly have. Tables below are from [Furth's criteria](https://peterfurth.sites.northeastern.edu/files/2014/05/LTS-Tables1.pdf). [His page](https://peterfurth.sites.northeastern.edu/level-of-traffic-stress/) labels these version 1.0 (2012). A search also reported a v2.2 from May 2022; its file could not be downloaded. Find it before writing the scorer.

Paths and separated cycle tracks: LTS 1. **The worst value in any row governs.**

**Mixed traffic**

| Speed | 2-3 lanes | 4-5 lanes | 6+ lanes |
|---|---|---|---|
| to 25 mph | 1 or 2* | 3 | 4 |
| 30 mph | 2 or 3* | 4 | 4 |
| 35+ mph | 4 | 4 | 4 |

\* The lower value only with no marked centre line and at most 3,000 vehicles a day.

**Bike lane beside parking**

| | LTS 1 | LTS 2 | LTS 3 | LTS 4 |
|---|---|---|---|---|
| Through lanes each way | 1 | | 2+ | |
| Bike lane plus parking width | 15 ft+ | 14-14.5 ft† | 13.5 ft or less | |
| Speed | to 25 | 30 | 35 | 40+ |
| Blocked by vehicles | rarely | | often | |

† Any width is acceptable for LTS 2 below 25 mph, or on residential streets with little parking turnover.

**Bike lane with no parking**

| | LTS 1 | LTS 2 | LTS 3 | LTS 4 |
|---|---|---|---|---|
| Through lanes each way | 1 | 2 with raised median | more, or 2 without median | |
| Bike lane width | 6 ft+ | 5.5 ft or less | | |
| Speed | to 30 | | 35 | 40+ |
| Blocked by vehicles | rarely | | often | |

**Crossing without a signal** (no island / with island)

| Speed | to 3 lanes | 4-5 lanes | 6+ lanes |
|---|---|---|---|
| to 25 mph | 1 / 1 | 2 / 1 | 4 / 2 |
| 30 mph | 1 / 1 | 2 / 2 | 4 / 3 |
| 35 mph | 2 / 2 | 3 / 3 | 4 / 4 |
| 40+ mph | 3 / 3 | 4 / 4 | 4 / 4 |

Right-turn lanes have their own table (Table 5 in the source).

## Beyond the tables

- LTS ignores hills and streetcar tracks. Show both beside the score, never mixed into it.
- Separated is not the same as harmless. An [IIHS study](https://www.iihs.org/news/detail/some-protected-bike-lanes-leave-cyclists-vulnerable-to-injury) found risk varied widely by design, and collisions in protected lanes clustered at junctions and driveways. So junctions get their own warnings even on LTS 1.
- Map data for cycle tracks is the [least consistent kind](https://trid.trb.org/View/1494934) (six Canadian cities). Show each source's date.
- Missing input gives "at least N, unknown". Bike lane width is missing nearly everywhere here, so expect many of these.

## What we say to players

"Lower stress", with the reason and the data date. Never "safe". Real streets change, and a rehearsal is not a guarantee.
