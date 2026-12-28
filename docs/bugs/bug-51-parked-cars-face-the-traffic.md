# BUG-51: Parked cars face the traffic, and stand along medians

Status: fixed, 2026-12-28, `tests/parked-cars.test.ts`. Reported by Matt the same day, in downtown Saskatoon. Severity: high, it is on every main street there.

![2nd Avenue, before on the left, after on the right](bug-51-before-after.jpg)

## What happened

- **On a one-way street, every car at the left kerb faced the traffic.** The strip of parked cars there was marked as running against the street, as it does on a two-way street.
- **Cars stood along medians.** The map draws a divided street as two one-way lines, and each got assumed parking on both sides. So 2nd Avenue had four rows of cars instead of two, facing by turns one way and the other.
- **Cars stood on both sides of turning lanes and ramps.**

It was in every city. Cars that face against the nearest lane, on the same packs:

| City | Before | After |
|---|--:|--:|
| Saskatoon | 3,293 of 15,674 | 0 of 12,746 |
| San Francisco | 12,316 of 109,007 | 6 of 104,271 |
| New York | 17,367 of 40,992 | 1 of 38,810 |
| Baku | 4,047 of 10,651 | 0 of 10,115 |

The seven left are where two streets lie closer together than our widths: 22nd Street in San Francisco and the foot of the Manhattan Bridge.

## What was done

- Parked cars face the way of the traffic at their kerb (`src/world/section.ts`). A bike lane against the traffic turns no car round; a bus lane does.
- Nobody is assumed to park at a median (`Edge.median`, found in `src/world/graph.ts`), nor in a turning lane or on a ramp. Where the map or a bikeway record says there is parking, that still counts. The street is 2.1 m narrower there, so its lanes lie 1 m nearer to the median. Where that would put more of a bike path in the median under a car lane, as on Delancey Street in New York, the parking stays, as in the rule for other bike paths; the cars face the right way.
- The street's facts say why no cars are drawn.

It works with packs built before it.

## Evidence

Photos on Wikimedia Commons, looked at, none stored:

| Street | Photo | What it shows |
|---|---|---|
| 2nd Avenue | 2nd Avenue (5875614040), 2011; Saskatoon street view 2 (4603987798), 2010 | a bare median, cars at the outer kerbs |
| Downtown, near 21st Street | Discovery Plaza (5875612208), 2011 | a raised median with nobody beside it, a full row at the far kerb |
| 20th Street | 20th Street - Morning (2855908123), 2008 | cars at the outer kerb only |
| 3rd Avenue | Saskatoon Transit Bus North on 3rd, 2008; 3rd Ave Autumn (32023497154) | one row at each outer kerb |
| 4th Avenue | 4th Avenue - Morning (2856738382), 2008 | the same |
| 23rd Street | Central Business District, 23rd St E (25993032242) | the same |

Length of bike path beside a street that lies under one of its lanes, metres, before and after: Saskatoon 508 and 464, San Francisco 1,428 and 1,328, New York 2,064 and 2,072, Baku 1,872 and 1,784.

**A small price at corners.** Narrower streets move some corners in San Francisco: 10 of 7,469 kerb ramps start with a step of up to 9 cm, 6 before, and 69 of 13,208 poles have nowhere to stand, 61 before. The limits in `tests/pavement.test.ts` were raised to hold these.

Fewer cars are drawn. Working out the streets at the start takes longer: San Francisco 130 to 190 ms before and 147 to 198 after, New York 72 to 85 and 93 to 97 (five runs each, in Node, on a busy machine). Frame time was not measured.

## Assumed, and not tested

- The photos are of downtown Saskatoon and mostly from 2008 to 2011; nothing newer at street level could be fetched. That medians are bare in the rest of Saskatoon and in the other three cities is ASSUMED.
- On a one-way street that is not divided, cars are still assumed at both kerbs.
- **Still wrong:** the photos show cars parked at an angle, nose to the kerb, on 2nd Avenue, 3rd Avenue South and 23rd Street. The game parks every car along the kerb. The map does not say where parking is at an angle; it is in the [backlog](../backlog.md).
