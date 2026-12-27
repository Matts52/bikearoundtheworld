# BUG-29: Private cars drive on Market Street, where they are not allowed

Status: fixed in [cycle 3, downtown](../cycles/cycle-3-downtown.md). Found 2026-12-27 by reading map tags and `kindOf` in `pipeline/build.ts`. Severity: major today, a blocker with downtown. Owners: the `geospatial-engineer` agent for the pack, the `traffic-engineer` agent for `src/sim`.

## What happens

OpenStreetMap marks Market Street from 10th to Steuart `motor_vehicle=no`, `bus=yes`, `taxi=yes`, `bicycle=yes`. The build turns a street closed to cars into a path only if no bus uses it. A street with buses stays an ordinary street, and the pack does not keep the ban. So the game fills it with private cars, and its stress score counts them.

It can be met today on the one block of Market between 10th and 9th, at the edge of the map. With downtown it covers 5.0 km of centre line, the best-known bike street in the city.

**Expected:** buses, streetcars, taxis and bikes, and hardly anything else. Since 2025 some hired cars are let in at some hours; the map says so in a tag of its own (`rideshare:conditional`).

## Done when

- The pack marks such streets. No private car starts on one, turns into one or is parked on one. A test holds it.
- Asked about Market Street, the game says that private cars are not allowed, and names the source and date.
- The stress score uses the rule for the traffic that is there, and the `cycling-safety-expert` agent has agreed the wording. Buses are not nothing.
- Streets that cross Market still have their cars.
