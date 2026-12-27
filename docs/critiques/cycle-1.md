# Critique, cycle 1

Build judged: uncommitted work on `playable-v0-game-prototyp-fa36115d`, source hash `caef4d093111`, pack `f9568bda9fda`, seed 1, Apple M1 Pro 32 GB, Chrome, WebGPU and WebGL 2.

Five critics who did not build it, working apart: fidelity, cycling safety, code review, playtest, QA. The performance critic was skipped: the builder measured frame times, so **that result is not independent**. No human had played it when they judged it; Matt began on 2026-12-26 and asked for a faster bike. A real gamepad and sound were not tested.

## Findings

"Fixed" means changed and covered by a test or a repeated measurement by the builder. "Re-checked" means the critic who found it looked again.

| Severity | Finding: place, expected, shown | Found by | Outcome |
|---|---|---|---|
| Blocker | Divided streets (Divisadero, Guerrero, Dolores) scored as one half, so they looked calmer | Safety | Fixed, test |
| Blocker | 88 of 622 turn instructions named the wrong way | Safety | Fixed; test allows 1% on short jogs |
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
| Major | GPX out and in changed 35 of 279 rides | Code | Fixed: 2 of about 150 still differ, and say so |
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
| Major | Cars and riders waiting for each other for ever | QA | 0 of 40 Wiggle rides. Queues can still lock at Market and Church if you stand in the junction |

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

## Disagreements

- **How much is known.** The safety expert wanted every gap shown; the playtester found "2+" and "hollow" hard to follow. The gaps stay, with plainer words.
- **Would people keep riding?** The playtester: the user probably, a cautious rider or a game player probably not. That was before the fixes, and only a person can settle it.
