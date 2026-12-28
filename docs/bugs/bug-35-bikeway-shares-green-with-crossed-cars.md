# BUG-35: A bikeway's green light is also the green of the cars it crosses

Status: open in San Francisco, Saskatoon and New York. In Baku riders from a bikeway were mended on 2026-12-27, which the safety critic confirmed. Riders who cross **from a street** were not, which the same critic found ([round 2](../critiques/baku-round-2.md)); what is left of that is [BUG-36](bug-36-crossing-from-a-street-in-baku.md). Found 2026-12-27 in [Baku's first playtest](../critiques/baku-round-1.md), where a car hit a rider on green; the cause was found by the `traffic-engineer` agent in a replay and in the code. Severity: the `cycling-safety-expert` agent called it a blocker in Baku. Nobody has judged the places in the other cities. Owner: the `traffic-engineer` agent.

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

## Done when

- In each city, no way over a street from a bikeway shares its green with the cars it crosses. A test goes through all of them, as Baku's does.
- Where the cars are never all held at once, the route crosses in two stages or goes another way.
- The screen does not show a bicycle light that no source has.
- The change to traffic is measured with `npm run traffic:report` for each city, before and after.
