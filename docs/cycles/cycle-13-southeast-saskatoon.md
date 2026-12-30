# Cycle 13: southeast Saskatoon

Goal: ride from downtown Saskatoon to the edge of the prairie, through Eastview, Lakeview, Briarwood, Rosewood and Stonebridge, without a gap and no less smoothly than before ([FRQ-71](../frq/frq-71-southeast-saskatoon.md)).

## Items

| ID | P | Item | Accepted when |
|---|---|---|---|
| A | 0 | Streets, signs, paths and places of the southeast | One graph with the old map; a ride from the riverbank to Rosewood and Stonebridge exists both ways |
| B | 0 | Ground, bridges, buildings and trees from the flight of 2022 | No step where two flights meet; the decks over Circle Drive and Highway 16 at their surveyed height; ponds level |
| C | 1 | Houses that suit the years a neighbourhood was built in | Bungalows in Eastview, garages in front in Rosewood; stated as invented |
| D | 1 | Places to fly to and to find | The new neighbourhoods by name |
| E | 0 | Speed, by the allowance below | Measured old against new, in turns |

Allowance, set by the `performance-engineer` agent before building (`high`, WebGPU, 1080p): at most 4.0 MB more before the first pedal and 30 in all; first pedal at most 1.0 s later; longest block at most 50 ms longer; script memory at most 25 MB more; downtown 830 draw calls and 3.65 million triangles, riverbank 580 and 3.0; no frame held for tiles.

## Design

- **An area is a list of boxes** (`pipeline/pilot-area.ts`), each with its own downloads, and a fixed zero point, so that nothing already on the map moves.
- **One survey for each place, in order:** 2021 by the river, 2021 in the south, then 2022. A flight sometimes keeps a bridge as ground (2021 did it with Clarence Avenue over Circle Drive): where another is lower by more than 3 m, the lower is used.
- **Houses built since the last flight**, or missed by it, are as high as their neighbours of a like size and marked `inferred` or `unknown`, in place of the one storey they silently had.
- **No parked cars on bare main roads.** Assumed: nobody parks on a main road of 60 km/h or more, nor on a side with no building within 25 m. The game says parking is not known there.
- **What is far costs little.** Two things were drawn for the whole city however far away. Far houses in blocks under two dots high are left out while riding; far ground squares are drawn nine at a time with a twelfth of the triangles. This serves every city.

## Not this cycle

Parts of the city named in the FRQ; sights of the southeast; bus routes.

## Result

| Item | Result and evidence |
|---|---|
| A | Built. 443 km of streets and 123 km of paths in one graph. From the riverbank to Rosewood is 10.5 km, Stonebridge 7.2, Briarwood 8.8, Lakeview 7.6, and back (`tests/southeast.test.ts`) |
| B | Built. 34,144 buildings, 91,566 trees, 37 ponds level. Bridges over the highways clear them by 4 m or more, and the road goes on at the height of each bridge (tests). A house of under 100 m² that the survey reads as over 8 m is a tree: it has its neighbours' height |
| C | Built, looked at in pictures of Nutana Park, Eastview, Lakeview, Briarwood, Rosewood and Stonebridge |
| D | Built: 15 more places to fly to |
| E | Within the allowance but for three small excesses, below |

**Speed**, old and new in turns, `high`, WebGPU:

| | Old | New | Allowed |
|---|---|---|---|
| MB before the first pedal | 19.6 | 23.8 | 23.6: **0.2 over**; 30 in all |
| First pedal, s | 2.8 to 3.0 | 3.6 | 3.8 |
| Longest block, straight into a ride, ms | 129 to 138 | 150 | 185. It was 290 before heights and lanes were taken apart |
| Script memory, MB | 77 | 102 | 102 |
| Downtown, draw calls and triangles | 755, 3.39 M | 769, 3.63 M | 830, 3.65 M |
| Riverbank | 526, 2.84 M | 583, 3.19 M | 580, 3.0 M: **over**. The new streets begin 770 m away and are in sight |
| Rosewood, new | | 669, 2.47 M | 755, 3.4 M |
| Frames held for tiles; p99 | | 0; 16.8 ms | 0; 33 ms |

Median frame, two runs each, on a machine that other work kept busy: Broadway 8.2 to 8.6 ms, now 8.7 to 9.3; downtown 8.1 to 9.1, now 11.2; river 7.5 to 8.0, now 9.1 to 9.4. The 99th percentiles swing from 15 to 154 ms between runs of the same build, so they show nothing either way. San Francisco, New York and Baku draw the same or slightly less than before.

Measured on: Apple M1 Pro, headless Chrome, WebGPU. Load and counts on pack `bf755f69f4ed`; frame times on `8b13f1f6ec72`, before the critics' fixes.

## Critique

One round, by the `fidelity-auditor` and `code-reviewer` agents, who had not built it.

- **Two blockers, both fixed with tests.** Vic Boulevard fell 7.7 m at the end of its bridge. The lights where ramps of Circle Drive meet Preston, Clarence and 8th were in the record and not in the game; five of six are there now, the last is in BUG-70.
- **Fixed as well:** a ridge invented in Churchill Park where two surveys met; roofs that only the second survey saw; College Park with the wrong years; trees read as roofs; dates that said 2021 for ground of 2022; far blocks hidden too early.
- **Of the sample drawn beforehand**, 10 blocks of 10 agree on direction, lanes and limit, and 9 junctions of 10 on who yields, the tenth being unverified. The city's own layers were the yardstick, so this is not a wholly separate source.
- **Left:** [BUG-70](../bugs/bug-70-southeast-saskatoon-lights-limits-and-zones.md), [BUG-71](../bugs/bug-71-southeast-saskatoon-ground-and-buildings.md).

Pictures of the finished build: [Eastview](cycle-13-eastview.jpg), [Nutana Park](cycle-13-nutana-park.jpg), [Stonebridge](cycle-13-stonebridge.jpg), [Rosewood](cycle-13-rosewood.jpg), [Lakeview](cycle-13-lakeview-pond.jpg), [8th Street](cycle-13-8th-preston.jpg), [Clarence Avenue in winter](cycle-13-clarence-winter.jpg).

Not tested: a Windows computer; a person riding it; photos of the streets; spring and summer; memory on a long ride. `npm run test:all` still fails the five tests of [BUG-68](../bugs/bug-68-five-tests-fail-in-the-full-run.md), and no others; the same five fail on the version before.

Surprises: a test hung for ever because a light was red at the first moment and its clock stood still. The overview kept corners in numbers too small for a city 8 km wide.
