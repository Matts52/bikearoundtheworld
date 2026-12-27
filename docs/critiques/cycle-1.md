# Critique, cycle 1

Build judged: uncommitted work on `playable-v0-game-prototyp-fa36115d`, source hash `caef4d093111`, pack `f9568bda9fda`, seed 1, Apple M1 Pro 32 GB, Chrome, WebGPU and WebGL 2.

Five critics who did not build it, working apart: fidelity, cycling safety, code review, playtest, QA. The performance critic was skipped: the builder measured frame times, so **that result is not independent**. No human had played it when they judged it; Matt began on 2026-12-26 and asked for a faster bike. A real gamepad and sound were not tested.

## Findings

"Fixed" means changed and covered by a test or a repeated measurement by the builder. "Re-checked" means the critic who found it looked again.

| Severity | Finding: place, expected, shown | Found by | Outcome |
|---|---|---|---|
| Blocker | Divided streets (Divisadero, Guerrero, Dolores) scored as one half, so they looked calmer | Safety | Fixed, test |
| Blocker | 88 of 622 turn instructions named the wrong way | Safety | Fixed; the first test allowed 1% wrong, which hid the U-turns found at the gate |
| Blocker | Routes used turns that signs forbid | Safety, fidelity | Fixed, test. Part-time bans count all day; 10 kinds the map records by a middle street are not used |
| Blocker | "At least" scores shown as plain ones on the map, route cards and arrival | Safety | Fixed |
| Blocker | The line to follow ran in the door zone | Safety | Fixed, test: 1.2 m or more from parked cars |
| Blocker | Stop signs missing at Duboce and Church, Page and Webster, and others | Fidelity | Fixed, test on six junctions |
| Blocker | Haight, Octavia to Gough: eastbound is for buses only, shown as open | Fidelity | Fixed, test |
| Blocker | Bikeways and speed limits crossing the map edge were dropped | Fidelity | Fixed: 385 to 425 and 782 to 881 records |
| Blocker | Posts beside separated bikeways ran up to the stop line, as at Fell and Baker | Fidelity | Changed: posts stop short, and the game says the junction layout is unknown |
| Blocker | Pack labels claimed files made with OpenStreetMap were free of its licence | Code | Fixed |
| Blocker | Duboce's 25% climb: a car overtook, cut back in and hit the rider, who was blamed; going back replayed it up to seven times | Playtest | Fixed, tests: no pass is started that cannot be finished, no crash comes twice in a row, being hit from behind is not blamed on the rider |
| Major | A route that returns to its start was over at once | Code | Fixed, test |
| Major | A finished ride was saved as unfinished | Code | Fixed, test |
| Major | GPX out and in changed 35 of 279 rides | Code | Mostly fixed: 2 of 150 differed for the builder, 6 of 276 for the code reviewer, 0 of 142 at the gate. Not all say so |
| Major | After a wrong turn the new line skipped places you asked to pass | Code | Fixed, test |
| Major | Saving failed silently; two tabs overwrote each other | Code | Fixed, test |
| Major | Drivers ran red lights where streets are short | Code | Fixed, test now allows none |
| Major | Stretches of unknown stress counted as calm in the ride summary | Code | Fixed |
| Major | Parking left out for lack of room was reported as "no parking" | Code, safety | Fixed |
| Major | Changing a key could crash the ride screen, or steal a later key press | Code | Fixed; not tested by hand |
| Major | Rolling a stop sign at 14 km/h went unremarked | Safety | Fixed, test |
| Major | Streetcar tracks across the route were not warned about | Safety | Fixed |
| Major | Nothing said that drivers here are kinder than real ones | Safety | Fixed, on the title and arrival screens |
| Major | Transit lanes not shown | Fidelity | Fixed |
| Major | Street widths about 1.4 m narrower than the city's kerbs on 81% of blocks | Fidelity | Backlog |
| Major | Slow Streets not mentioned | Fidelity | Backlog |
| Major | The end card never mentioned the climb or compared the two ways | Playtest | Fixed |
| Major | The map opened mid-ride hid the route, and changing it started again at A | Playtest | Fixed, test |
| Major | The line doubled back on itself at Duboce and Church and 12 other places | Playtest | Fixed; no sharp reversals left in 155 routes |
| Major | Wandering had nothing to aim for | Playtest | Points to the nearest place not found yet. Not played again |
| Major | The map did not show hills | Playtest | Arrows uphill at 5, 10 and 15% |
| Minor | Wording, dates, dead code, memory, map edge and similar | All | Mostly fixed. Left: route times assume a steady rider whatever strength is set; streets with odd lane counts; the ground by Duboce's tunnel mouth |
| Blocker | A rider on a slow climb was hit from behind and blamed, 23 times in 40 rides | QA | Re-checked: 0 |
| Blocker | Giving Pause the Map's key left the ride unable to start | QA | Re-checked: closed |
| Major | Six more: loops, stops lost on reroute, finished flag, silent saving, gamepad menus, a GPX file that froze the game | QA | Re-checked: closed. The gamepad was a simulated one |
| Major | Cars entering late on red | QA | Fixed further: 3 of about 19,600 entries come over 5 s into red, at Market and Church |
| Major | Cars and riders waiting for each other for ever | QA | 0 of 40 Wiggle rides then, 2 of 75 at the gate, 0 of 76 after the last fix. Queues can still lock at Market and Church if you stand in the junction |

### Found in the second look, on source `7e3e85c36312`, pack `c62b16cf6725`

| Severity | Finding | Found by | Outcome |
|---|---|---|---|
| Blocker | Mission south of 16th: the bus lane drawn on the wrong side | Fidelity | Fixed. The map gives no side for that block, so the lane is left out there and the count shown as assumed |
| Major | Going back after changing the route ended the ride or skipped ahead | Code | Fixed, test |
| Major | Cars crawled away from long red lights | Code | Fixed, test |
| Major | A turning car stopped with its tail across the bike lane at Scott and Fell | Playtest | The message now says what happened. The cars still do it: backlog |
| Minor | Broken green where no car can turn across | Fidelity | Fixed, test: 35 of 65 approaches open up, only where a car can cross |
| Minor | Fell at Baker: the turn lane beside the bikeway was not told | Fidelity | Fixed, test: told, and the score says "at least" |
| Blocker | Two all-way stops still had an approach without a stop | Fidelity | Masonic and Upper Terrace: fixed, test. Saturn and Temple: the city's stop records list only Temple, so it stays as recorded; backlog |
| Major | Fell at Baker: four straight arrows beside the bikeway where the left lane turns | Fidelity | A turn arrow is now drawn. The bikeway is still drawn separate to the end, where photos show it shared |
| Minor | Red paint on transit lanes was assumed | Fidelity | Now plain asphalt marked BUS |
| Minor | No turn instruction at Duboce and Church | Safety, playtest | Fixed: "Right, then left, across Church Street". The line stays on the signed route |
| Minor | Deleted routes came back from another tab; settings overwritten | Code, QA | Fixed, test |
| Minor | Slow cars touched a rider standing still in a junction, 5 of 240 | Code, QA | 1 of 240, mid-block |
| Minor | Cars vanished 19 m away at the map edge by Castro and 18th | QA | 93 to 12 in 20 minutes |
| Minor | Wrong blame in two cases, a silent arrival chime, lost track warnings, a wander arrow pointing the wrong way, "Shortest" meaning two things | Code, safety, playtest | Fixed |

### Found at the final gate, on source `9ab89d777045`, pack `3813cb75085b`

| Severity | Finding: place, expected, shown | Found by | Outcome |
|---|---|---|---|
| **Blocker** | Routes that turn back across a divided street can name the wrong side. Market at Castro (from -122.441871, 37.761604 to -122.434634, 37.763790, "Lower stress"): the line sweeps left across the tracks and the oncoming lanes; the card says "Right to stay on Market Street" with a right arrow. Also on Dolores, Guerrero and Octavia. 14 of 842 lower-stress and 17 of 839 shortest random routes. At Laguna and Market, 6 more lower-stress routes have words and a tangled line that disagree. Cause: `describe` in `src/route/router.ts` takes the side from the sign of an angle near 180 degrees. No words say it is a U-turn, and nothing warns of it | Gate | Fixed, test: words come from the line itself, turning back costs more, is called a U-turn and is warned about. No wrong side in about 8,000 instructions |
| Major | Planned routes that cannot be ridden: 11 of 464 random routes run more than 30 m beyond the invisible wall 5 m inside the map edge (Ivy, Hayes, 18th). In the browser the rider was held at 0.5 m/s on the grass, told "This is the edge of the map", with the route still pointing on | Gate | Fixed, test: 0 of 461 |
| Major | Waiting for each other for ever is back: 2 of 75 Wiggle rides on the electric bike (game seeds 144 and 156) stood still for 10 minutes or more in front of a stopped car or van, on Duboce and Pierce. A person could steer round; the pilot did not | Gate | Fixed: 76 of 76 arrived, with no wait over two minutes. A driver stuck for 45 s facing a rider gives up and is taken away |
| Major | Whole rides in traffic (`tests/rides.test.ts`) and the passing test use only the ordinary bike. The default is now the electric one | Gate | Whole rides now use both bikes. The passing test still uses a steady 3 m/s rider |
| Major | The turn-words test allows 1% wrong, which let the blocker through. By its own measure, five sets of 150 routes gave 1.1 to 1.8% wrong, 43 of 3,119 | Gate | Fixed: no wrong side allowed at all; 0.5% may be vague |
| Minor | At 1280 by 720 the map legend covers the destination and part of the route | Gate | Backlog |

## Disagreements

- **How much is known.** The safety expert wanted every gap shown; the playtester found "2+" and "hollow" hard to follow. The gaps stay, with plainer words.
- **Would people keep riding?** The playtester: the user probably, a cautious rider or a game player probably not. That was before the fixes, and only a person can settle it.

## Scores

Final gate, on source `9ab89d777045`, pack `3813cb75085b`, Apple M1 Pro 32 GB, Chrome without a window. Everything here was run by the gate unless it says otherwise. The gate did not build the game, but it is a program: no score rests on a person's enjoyment.

| Criterion | 0-5 | Evidence |
|---|--:|---|
| Ride | 2 | A key-press ride of the Wiggle on the electric bike arrived in about 6.5 minutes, 18 mph on Haight. 55 of 55 piloted rides at 20 mph arrived, at 17 km/h on average with stops. But the only human verdict is "make the bike faster", given before the change. Nobody has said ten minutes feels good, and nobody has judged the electric bike |
| Truth | 3 | Stop signs against the city's records at 172 junctions: 151 agree at once, and those of the other 21 looked up on the map were explained by split junctions or streets leaving the junction. Valencia, Fell and Duboce look as recorded. Not checked by the gate: lane counts, photos. By the fidelity critic: 8 of 10 hard junctions, widths 1.4 m narrow |
| Route honesty | 3 (2 before the fixes) | 283 random routes: none against a one-way, none through a turn ban the pack holds. Reasons, dates and "at least" are shown. But the open blocker gives the wrong side, and 2.4% of routes leave the rideable map |
| Street life | 2 | 5,118 signal entries: 25 more than 1 s into red, 1 more than 5 s. 0.22% of close pairs overlap. 60 minutes of climbs: 4 touches, none told as being hit from behind. Against that: two endless waits, nobody on foot though LIFE-1 asks for people, no moving streetcars |
| Comfort and clarity | 2 | Street, reason, next turn and signals read well in pictures at 1920 by 1080. At 1280 by 720 the legend hides the route. A real gamepad, screen readers, sound and motion comfort are untested |
| Performance and reliability | 3 | 16.7 ms median and 16.8 ms at the 99th percentile: 60 s on WebGPU, 30 s on WebGL 2, and 23,639 frames over the whole key-press ride. Ready in under 2 s from this machine; the built game is 3.8 MB packed. A saved route and settings survived a reload; saved rides were checked only by tests. The budget names a base Apple laptop, and this is not one. 30 minutes of memory was not measured |
| Engineering | 3 | `npm run check` passes in 34 s. The pack rebuilt byte for byte in a copy. The game contacted no outside host. Licences and attribution are present. But the default bike is missing from the ride tests, and a tolerance hid a blocker |

**Decision: another cycle.** One blocker was open: wrong turn directions where a route turns back across a divided street.

**Rechecked by the gate** on source `0dbf58f80b58`: the blocker is closed and none is open. The decision stands: a playable prototype, not ready for others, because nobody has judged ten minutes of riding and the safety, code and fidelity critics have not seen this build. No U-turn is told the wrong side in 3,351 routes, no route leaves the map, and 68 of 68 electric Wiggle rides arrived. What it still found:
- Major: some reversals read "Left to stay on Dolores Street" with no warning: 29 of 28,875 lower-stress routes, 133 of 74,583 shortest. Four of those shortest say "Continue on Market Street".
- A car that blocks the rider for 45 seconds is removed, even in plain view. It ends the wait but is not believable.
- The ride tests do not guard the lock-up itself, and the scripted rider was also slowed in bends to stay on the road. The passing test has no electric bike.

- **(a) A playable prototype? Yes.** It can be planned, ridden end to end, changed and saved, and the signed Wiggle itself is not affected by the blocker.
- **(b) Ready to release to others? No.** Not while the blocker is open, and not before the safety critic, code reviewer and fidelity critic have looked at this build: they last saw earlier ones.

Three changes that would raise the score most:
1. Get turning back right: avoid it on divided streets where there is another way, call it a U-turn where there is not, warn about it, and let the test allow no wrong side at all.
2. Have Matt ride ten minutes on the electric bike and write down what he says; run the ride and passing tests on that bike, and end the endless waits.
3. Keep routes inside the part of the map that can be ridden, and put people on foot at the crossings.

**Statements in the docs found untrue or out of date** (all corrected since):
- This file: wrong turn words "Fixed; test allows 1% on short jogs". The 1% also covers U-turns on Market, Dolores and Guerrero.
- This file: "0 of 40 Wiggle rides" waiting for ever. On this build, 2 of 75.
- This file: "No human has played it". Matt has.
- This file and the backlog: GPX trips that differ "say so". `docs/cycles/cycle-1.md` says three did not. The gate found 0 of 142 that differ.
- `docs/prd/fidelity-matrix.md`: grades right at "10 of 10 test blocks". `docs/cycles/cycle-1.md` says 9 of 10.
- `docs/cycles/cycle-1.md`: W-4 "Met". The frame times hold here, but the budget's reference machine is a base laptop, and the `run-game` skill says times without a window are not a player's.
- `docs/cycles/cycle-1.md`: W-1 has no result. It holds: rebuilt byte for byte.
- `docs/prd/02-quality.md`: "Nothing here has been measured yet".
