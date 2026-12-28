# BUG-36: In Baku, a rider who crosses from a street is not always told when the cars are held

Status: open. The worst of it, words and a card that sent a rider over six lanes in front of cars, is mended. Found 2026-12-28 by the `cycling-safety-expert` agent in [round 2](../critiques/baku-round-2.md). Severity: high. Owners: the `traffic-engineer`, `gameplay-engineer` and `geospatial-engineer` agents. The same fault from a bikeway, and in the other cities, is [BUG-35](bug-35-bikeway-shares-green-with-crossed-cars.md).

## What happens

The critic rode 160 calm and 160 direct rides by a program, and read the words and signs at each crossing with lights.

**Mended before the release**

- At 49.83825, 40.36697, left from Neftçilər on to the path, the words said "Wait for green" for six lanes whose cars have that same green. The same at two places on Üzeyir Hacıbəyli. No route in Baku says so any more: "Wait until its cars are held and have stopped, and watch for turning cars" (`tests/paths.test.ts`, over the same 320 rides).
- Where the route has a rider push at lights, from a street too, the card shows "Wait: cars have green", "Wait: cars go soon" or "Cars held: look, then cross". At 310 steps and notes at lights on those rides "Green light" never showed while the cars that are crossed had green. At 77 of them the new sign did not show either, and nobody has looked into why.

**Left**

- Many pushes at lights still have no word on when to go, or do not name the street. The critic counted 85 of 125 before the sign was changed. Not counted again.
- **The sign can say "Wait" for ever.** Some pushes from a street go over cars of two phases, which are never held together: 18 on the 160 calm rides, 20 on the direct ones. At 49.84735, 40.37313 (9 calm rides), 49.84088, 40.37672 (6), and once each at 49.84483, 40.37791, 49.84400, 40.37985 and 49.85832, 40.37821. The rider is not stuck, but has to judge the gap alone. Read from the light plan, not ridden.
- 12 of the 320 rides turn left at 49.84534, 40.37692, riding on green over oncoming cars that share it.
- Where a crossing has two roads with little room between, "Wait" for the second comes late. A rider who brakes early managed 14 of 16 places. Worst: 49.85889, 40.37646, with 3 m of room.
- No sign shows while the rider is on the road and its cars get green. More than 6 m from the route line, and where one rides rather than pushes across, the card shows the light of the street.
- Two mapped crossings get no sign: Rəşid Behbudov at 49.84802, 40.37231 and Puşkin at 49.85421, 40.37525, about 10 calm rides each.
- Turning drivers wait only for a rider who is moving, so they may still cross the line while the sign says "Cars held". Simulated cyclists who turn left from a street do not follow the rule.
- At about ten mapped crossings close to lights, cars that wait at red stand across the crossing.
- A sharp turn at 49.85884, 40.37650 crosses two phases. Nobody has checked whether a ride uses it.
- Two of eleven merged walks are too long by the critic's ruling, at most 30 s more for each push saved (rides 14 and 85). The first note at a crossing should have at most about 25 words.

## Expected

One rule for every crossing at lights, riding or pushing: go only while the cars you cross are held. One sign says so, and it never goes blank while those cars have green and the rider is at the crossing or on it.

## Done when

- On the same rides, no push at lights is without a word or a sign on when to go.
- At the 16 places with a second road, a rider who brakes early stops clear of the cars.
- Drivers who turn give way to a rider on the crossing.
- The safety critic has looked again.

Evidence: `artifacts/round2-safety/`. A draft that marks every crossing on the route and walks round the corners: `artifacts/route/r7`. Neither is in the repository.
