# BUG-35: A bikeway's green light is also the green of the cars it crosses

Status: fixed 2026-12-28 in San Francisco, Saskatoon and New York, with the rule Baku had since 2026-12-27. A named list of ways where no moment exists at which all cars are held stays, see below. No real junction was looked at, and the safety critic has not judged the three cities. Found 2026-12-27 in [Baku's first playtest](../critiques/baku-round-1.md), where a car hit a rider on green. Severity: the `cycling-safety-expert` agent called it a blocker in Baku. Owner: the `traffic-engineer` agent. Riders who cross from a street: [BUG-36](bug-36-crossing-from-a-street-in-baku.md).

## What happens

At a junction with lights the game gives each arm one light. A bikeway with a line of its own beside a street gets that street's light. Where it then crosses the street beside it, or cars coming the other way, those cars have green at the same moment. "Wait for green" sends the rider in front of them.

Counted by a program, as ways through a junction from a bikeway of its own over cars that go straight on the same green. Painted lanes on streets are not counted.

| City | Ways | Junctions | Over cars that go the same way |
|---|--:|--:|--:|
| San Francisco, before downtown was added | 59 | 18 | 30 |
| Saskatoon | 38 | 8 | 25 |
| New York | 88 of 274 | 33 | 66 |
| Baku, before the fix | 30 | 9 | 21 |

Two places in San Francisco: Fell Street at -122.45081, 37.77238, and the Great Highway at -122.51031, 37.76407. New York was counted by another agent with the same method. No real junction was looked at: some of these bikeways may have a light of their own that the maps do not show.

**In Baku since:** the cars crossed are held until the rider is clear, and where a way crossed two streams at once the route goes round the corner on foot. On 73 rides the self-riding bike crossed 92 streets, none while the cars had green; before, 32 of 81. Standing cars and queues did not grow: 35.8% of cars stand, 36.8% before. Counted with a stricter rule there were 32 such ways, not 30.

**Expected:** a crossing goes only while the cars it crosses are held.

## What was done

- The setting `crossHeld` is on in every city (`src/world/cities.ts`). Simulated cyclists from a bikeway go only while every car lane they cross has red for long enough. The cars stay behind their line until whoever is on the road is off it, the player too, whatever their light. The player is never held: they may ride through any light.
- The rule was tied to a second setting, for cities whose signs are not known, so switching it on alone did not make cars wait. That is untied.
- No light for bicycles is shown, on the HUD (`signal` in `src/app/game.ts`, which followed the setting already) or as a lamp on a post at the end of a bikeway (`src/render/lights.ts`, one line). No source says where such lights are. That took lamps away in Baku too.
- Cars wait for whoever is within 2.6 m of the middle of their path, 1.9 m before: between two lanes there was a strip where no car waited.
- A way over cars of two phases can go in the third, where there is one. It was shut before.

`tests/crossings-held.test.ts` goes through every way over a street from a bikeway:

| City | Ways | Roads crossed on them | Ways never held | At junctions |
|---|--:|--:|--:|--:|
| San Francisco | 225 | 257 | 49 | 23 |
| Saskatoon | 58 | 75 | 4 | 3 |
| New York | 186 | 229 | 43 | 20 |
| Baku | 92 | 99 | 28 | 9 |

**Never held:** those ways go over cars of every phase of the lights with less than 2.2 m between them, so there is no moment and nowhere to wait half way. Either two streets' cars go straight on near the corner where they meet, or a street ends there and all its cars turn into the one that is crossed. The test names every place, and fails on a new one. No simulated cyclist rides them. The player may, and the cars wait while they are on the road, but nothing tells the player that this crossing never gets a clear moment.

A bikeway that joins a street without crossing its cars' path is not counted as a way over it: that is merging, and goes by the gap.

## Done when

- [x] In each city, no way over a street from a bikeway shares its green with the cars it crosses. A test goes through all of them, with the list above.
- Void: "the route crosses in two stages or goes another way". Routes left the game in cycle 9.
- [x] The screen does not show a bicycle light that no source has.
- [x] The change to traffic is measured with `npm run traffic:report` for each city, before and after.


