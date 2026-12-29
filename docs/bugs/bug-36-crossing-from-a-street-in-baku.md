# BUG-36: In Baku, a rider who crosses from a street is not always told when the cars are held

Status: closed 2026-12-28 but for what is under Still open. Most of it was about route cards and directions, which left the game in cycle 9. Found 2026-12-28 by the `cycling-safety-expert` agent in [round 2](../critiques/baku-round-2.md). Severity: high. Owners: the `traffic-engineer`, `gameplay-engineer` and `geospatial-engineer` agents. The same fault from a bikeway, and in the other cities, is [BUG-35](bug-35-bikeway-shares-green-with-crossed-cars.md).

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

## What became of each, 2026-12-28

**Void, because no route, card, note or sign tells the rider when to cross any more:** pushes without a word on when to go; the sign that says "Wait" for ever; the ride that turns left at 49.84534, 40.37692; the second "Wait" that comes late; the sign that goes blank on the road; the two mapped crossings without a sign; merged walks and the length of notes. Rides 14 and 85 no longer exist.

**Mended, in every city**

- Simulated cyclists who turn left from a street rode from the right-hand lane across the other lanes of their own street, whose cars have the same green. They now wait for a gap, as they did for cars coming the other way, and after 40 s (ASSUMED) give the turn up and ride straight on. In Baku another rule did this already. A test tries at least 20 places in San Francisco; the old code fails at the first.
- Drivers who turn wait for the player who rides or pushes over from a bikeway: the rule worked in Baku only.
- The HUD shows a rider on a street that street's light, which is theirs, and a rider on a bikeway none ([BUG-35](bug-35-bikeway-shares-green-with-crossed-cars.md)).

## Still open

- Turning drivers wait only for a rider who is moving, at 0.5 m/s or more, or who stands in their way. For one who stands at the kerb they drive on.
- A cyclist who turns left from a street goes by gaps on green, not while all cars are held. That is ordinary riding, but not the rule below word for word.
- At about ten mapped crossings close to lights in Baku, cars that wait at red stand across the crossing. Not looked at again.
- The sharp turn at 49.85884, 40.37650 crosses two phases. It is on the list of ways never held in `tests/crossings-held.test.ts`: simulated cyclists do not take it, the player can.
- The safety critic has not looked again.

## Expected

One rule for every crossing at lights, riding or pushing: go only while the cars you cross are held. One sign says so, and it never goes blank while those cars have green and the rider is at the crossing or on it.

## Done when

- Drivers who turn give way to a rider on the crossing.
- The safety critic has looked again.
- Void with the routes: words and signs at each push, and stopping between two roads on the 16 places.

Evidence: `artifacts/round2-safety/`. A draft that marks every crossing on the route and walks round the corners: `artifacts/route/r7`. Neither is in the repository.
