# Cycle 1: a playable Wiggle

Goal: play the whole loop once, small but real: scout a route, ride it in traffic, notice the street, change the route, take it away. Pilot area, starting with the Wiggle from Market Street to the Panhandle.

**Scope changed on 2026-12-26.** The first plan was an empty street, no traffic, scores or menus. Matt asked for a playable first version and to keep going until there is one, so this cycle takes a thin slice of everything P0 instead. W-1 to W-8 stand; W-9 to W-14 are new.

## Items

| ID | P | Item | Accepted when |
|---|---|---|---|
| W-1 | 0 | Pack builder: ground, buildings, roads for the pilot area | One command builds it from pinned downloads; two builds are byte-identical; it prints measured, inferred and unknown counts |
| W-2 | 0 | Streets from data (gate G2) | Lanes right at 8 of 10 hard junctions |
| W-3 | 0 | Rideable ground (gate G3) | 10 sampled blocks within 1 percentage point of grade; no steps or holes along the route |
| W-4 | 0 | Drawing at speed (gate G1) | Frame budget met on the reference machine, WebGPU and WebGL 2 |
| W-5 | 0 | A bike that climbs | At equal power, speeds match a power calculation within 5% |
| W-6 | 0 | Keyboard and gamepad, chase camera | Ride end to end without leaving the road by accident; reduced-motion setting works |
| W-7 | 1 | Bikeways drawn by class | Valencia, 15th to 19th, shows separated kerbside lanes; sharrows do not look like lanes |
| W-8 | 0 | Run and screenshot commands, and a skill named run-game that documents them | An agent can start the game, ride a recorded path and save pictures with one command |
| W-9 | 0 | Traffic: cars, buses, cyclists, signals, stop signs, yielding (LIFE-1) | Same seed, same traffic; nobody runs a red; cars pass a rider with 3 feet or wait; density can be set |
| W-10 | 0 | Stress on every street and crossing, with reason (ROUTE-1) | Follows the published tables; missing facts are shown and never lower a score |
| W-11 | 0 | Plan, compare, ride, change, save routes; GPX out and in (ROUTE-2, 3, 4) | The signed Wiggle is found turn by turn; no route breaks a one-way; GPX comes back the same |
| W-12 | 0 | Ask any street what it is and how we know (CITY-2) | Every fact shows source, date, and whether it is recorded, assumed or unknown |
| W-13 | 0 | Rides, routes and settings are kept | They survive a reload |
| W-14 | 1 | The map fills in; places to find (EXPL-1) | Streets ridden and places found are shown and kept |

## Design

- **Streets:** a section model of our own instead of osm2streets or `netconvert`: strips either side of a centre line, cut back at junctions. The two converters were **not** compared, so G2's method was not followed; only its result can be judged.
- **Ground:** the survey blurs walls and cuts into roads, so each street gets a bed smoothed along its length.
- **Stress:** Furth 2012, applied so that a missing width, speed or volume gives the worse score or an "at least".
- **Mistakes:** a crash rewinds a few seconds and says what the street wanted. No score, no reward for risk.

## Not this cycle

People on foot, opening car doors, moving streetcars, trainers, a second city, an app to install.

## Result

A playable prototype. Measured on an Apple M1 Pro with 32 GB, macOS 27, Chrome, 1920 by 1080, pack `3813cb75085b`. Critique and score: `docs/critiques/cycle-1.md`.

| Item | Result | Evidence |
|---|---|---|
| W-1 | Met | The pack rebuilds byte for byte (gate), also from a fresh clone |
| W-2 | Met, just | Fidelity critic: 8 of 10 hard junctions right; Fell at Baker wrong, Market at Octavia unsettled |
| W-3 | Partly | 9 of 10 blocks within 1 point. Palm Lane is 5.25 out, where walls confuse the survey |
| W-4 | Met here; not on the reference machine | The budget names a base laptop, and this is an M1 Pro. 16.7 ms median, 16.8 ms at the 99th percentile over 30 s, WebGPU and WebGL 2, no browser window shown.  |
| W-5 | Met | Test: within 5% of the power calculation, for the ordinary bike |
| W-6 | Met by script | 76 of 76 scripted rides on the electric bike, and key presses from end to end. Gamepad only simulated |
| W-7 | Met | Fidelity critic: Valencia separated on both sides |
| W-8 | Met | `npm run play:shots`, `run-game` skill |
| W-9 | Partly | Same seed, same traffic. 3 of about 19,600 entries come over 5 s into red. Vehicles still overlap at times |
| W-10 | Met | Tests against the published tables; safety critic's six blockers closed |
| W-11 | Partly | Wiggle found turn by turn; no one-way broken in 738 routes. 6 of 276 GPX round trips differ, and three of those did not say so |
| W-12, W-13, W-14 | Met | QA; tests |

**Gates:** G1 (drawing) and G3 (ground) hold. G2 (junctions) is met at its lowest passing mark, and the two converters it names were not compared.

**Not tested:** Safari, Firefox, Windows, a slower laptop, touch, a real gamepad, screen readers, how it sounds, long sessions, and any street in person.

**Surprises:** a car passing on a climb needs far longer than a flat street suggests, so passes failed there first. The city's stop sign records name compass points the streets do not follow. And the honest speed of a bike is slow to play.

### Changed while Matt was playing
- Matt, on first playing: "make the bike faster". The default is now an electric bike: 500 W of help up to 20 mph, 25 mph with a push. Measured on Oak Street with key presses: 20 mph after 7 seconds, where the ordinary bike does 10. The ordinary bike is in Settings and is what W-5 measures. Which streets a route picks does not depend on the bike; the riding time shown does.
