# Cycle 2: Saskatoon, over the river

Goal: [FRQ-1](../frq/frq-1-saskatoon.md). Choose a city when starting, and in Saskatoon plan and ride a route from downtown over the river to Broadway.

## Items

| ID | P | Item | Accepted when |
|---|---|---|---|
| S-1 | 0 | Both cities from the same commands | `data:get` and `data:build` make either; the San Francisco pack is byte for byte what it was |
| S-2 | 0 | Bridges | A route across the river is planned and ridden end to end, in traffic; someone below a bridge stays below |
| S-3 | 0 | Nothing saved is lost | Routes, pins, rides and found places from before open under San Francisco |
| S-4 | 0 | Honest about missing records | A missing sign record is shown as unknown; 50 km/h default with a source; km/h from the start |
| S-5 | 0 | `fidelity-check` on Saskatoon | Error rates written down |
| S-6 | 1 | City choice on the title screen | Remembered; a city that will not open offers San Francisco |

## Design

- **Cities:** `pipeline/<city>.ts` turns a city's own records into one common form; `build.ts` knows no city. What the running game needs to know is in `src/world/cities.ts`.
- **Bridges:** the pack holds heights along each bridge, fitted to the lidar surface. Height then depends on where you already are, so bike, cars, pilot, route line and labels carry their own. Freeway decks are drawn, but nobody can get onto one.
- **Saves** stay version 1. Things made outside San Francisco carry a city; no mark means San Francisco.
- **Disagreeing sign records** count as unknown, not as the friendlier of the two.

**Assumed, not answered by the player:** the area suggested in FRQ-1, and summer.

## Not this cycle

Winter, button signals that work, menus (FRQ-6, done beside this).

## Result

| Item | Result | Evidence |
|---|---|---|
| S-1 | Met | San Francisco pack `11bfc2807e94`, and `ae9b62398239` once the parks were joined in, compared with one built by the code without Saskatoon from the same downloads: identical, all six files. Saskatoon built twice: `fc0b7e3f6c71` both times |
| S-2 | Met | Tests: the riverbank and Broadway Bridge on the ordinary bike, and the Traffic Bridge roadway on the electric one. In Chrome the pilot arrived after 1.3 km |
| S-3 | Met | Test with a version 1 save; `npm run play:menus` goes from an old save to Saskatoon and back in Chrome |
| S-4 | Met | Tests |
| S-5 | Met; the builder ran it | [Critique 2](../critiques/cycle-2-saskatoon.md) |
| S-6 | Met | `npm run play:menus`. The offer to go back when a city will not open was not tried |

Measured on: Apple silicon, 10 cores, macOS 27, Chrome without a window, WebGPU, 1920 by 1080. Over the 260 s river ride: 16.7 ms median, 16.8 ms at the 99th percentile and worst; ready in 1.8 s. With places, the new menus and the new riders and cars, over 60 s: the same, ready in 1.7 s, 2.0 million triangles. With people on foot added, 40 s standing at 23rd and 4th: 16.7 ms median, 16.8 ms at the 99th percentile, one frame of 83 ms, on a computer busy with other work. With the new light and trees, 45 s of the river ride at high quality: 16.7 ms median, 16.8 ms at the 99th percentile, two frames over 33 ms, 2.7 million triangles. On the final build other work kept the computer so busy that a 60 s ride drew every second frame (33.3 ms). With the 60 Hz limit lifted, two rides of 20 s in each city, taken in turn, cost the same: 12.2 ms median in Saskatoon, 11.9 and 12.2 ms in San Francisco. Saskatoon was ready in 5.8 and 7.7 s, San Francisco in 4.9 and 5.1 s. To be measured again on a quiet computer. These are not a player's frame times.

**Not tested:** WebGL 2 in Saskatoon, other browsers, a person riding it, any street in person, memory over 30 minutes.

**Joined with [places](cycle-2-places.md) and [menus](cycle-2-menus.md)**, which were built at the same time. Saskatoon has 851 places to search for and 43 to find, all from OpenStreetMap, with shop names on 301 fronts. None has a line on why it matters yet, so no landmark names float over the roofs there. Found places are kept by their OpenStreetMap record, which no two cities share. `check:places` covers San Francisco only. The [new riders and cars](cycle-2-movers.md) are drawn at the height of the bridge they are on, with a test, because joining the two pieces of work would have put them on the river without any error. [People on foot](cycle-2-traffic-and-people.md) know their height too; the bridges have none, because their walkways are mapped as shared paths.

**Surprises:** the survey that leaves out bridges keeps some overpasses as ground, and the 2021 flight has no tall buildings at all. Both looked plausible in the numbers; comparing with other records found the towers, and random rides found the overpass.

## Joining the other cycles

This branch was merged five times with work done beside it. What that turned up, each fixed, and tested where a test can see it:

- Places under a bridge counted as reached from its deck.
- Cars, cyclists and the rider were drawn at river level on a bridge.
- People on foot had no height, so someone below a bridge could have stopped a rider on it.
- Lamp posts and benches could have stood in the river, on a freeway or up through a bridge. San Francisco's fog bank stood west of Saskatoon, and squares of earth lay round trees on grass.
- The pilot, passing under the Broadway Bridge, took itself to be on it, 400 m further along, and left the trail by up to 2.3 m. The player's own guidance never did this.
- Grass and park furniture: benches could have stood in the river, and the riverbank parks asked for over half a million tufts of grass, which took minutes to place. In a city with this much parkland grass now stands only beside the ways, about 90,000 tufts, and costs as much time as in San Francisco (2.2 s of processor time against 1.8 to 2.9 s).

Saskatoon's parks have what the map records: 177 benches, 85 lamps, 36 bins, 27 picnic tables. Its trees stay those of the 2021 height survey. The planting written for San Francisco's parks is not used here, so kinds of tree say nothing. Pack `edb8519ce3a5`; San Francisco's `ae9b62398239` is byte for byte what `main` builds.
