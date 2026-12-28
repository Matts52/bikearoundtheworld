# FRQ-42: What stands between the kerb and the wall

Status: built in [cycle 9](../cycles/cycle-9-photoreal.md), waiting for the player's verdict. Before: requested, 2026-12-27, as part of [FRQ-34](frq-34-photoreal-city.md). Requirements: CITY-1, EXPL-1. Owner: `rendering-engineer` agent; placing rules reviewed by the `cycling-safety-expert` agent. Size: medium.

## Request

Streets that look lived in: front gardens, steps, fences, hydrants, meters, bins, planters and signs, right for the city.

## Today

Lamps, poles, wires, bins and hydrants are placed by rule in `src/render/furniture.ts`, the same models in every city. Between the sidewalk and the wall lies plain lawn or bare concrete. Doors open on to nothing: no step, path or drive leads to them.

## Scope

1. **What leads to a door:** steps, a path, a drive to each garage that [BUG-25](../bugs/bug-25-a-garage-every-three-metres.md) leaves standing. [BUG-26](../bugs/bug-26-bare-ground-beside-saskatoon-streets.md) first makes room for it: sidewalk, then lawn.
2. **Front gardens by city:** Saskatoon's lawn, hedge, low fence and path; San Francisco's steps, planters and tree wells.
3. **Street things by city:** hydrants, lamps, meters, mailboxes, bus shelters, bike racks, utility boxes, wires.
4. **Signs as they are there:** street-name signs in the city's own form (backlog item 30), parking and speed signs only where a record has them.
5. **Small life:** bins out by the kerb, leaves in the gutter, a pot of flowers.

## Resources

Poly Haven, CC0: [hydrant](https://polyhaven.com/a/fire_hydrant), [lamp](https://polyhaven.com/a/street_lamp_01), [utility box](https://polyhaven.com/a/utility_box_01), [bin](https://polyhaven.com/a/metal_trash_can), [poles](https://polyhaven.com/a/modular_electricity_poles), [fence](https://polyhaven.com/a/modular_chainlink_fence), [shrubs](https://polyhaven.com/a/shrub_01). More, with the warnings, in [research 13](../research/13-realism-resource-library.md#models). Places on record: OpenStreetMap has bike racks, shelters, hydrants and benches; nobody has counted how many.

## Watch out

- **Placed by rule, so invented, unless a record says otherwise.** Never a sign, meter or marking that says something about the street without a record.
- Nothing in a lane, a path, a ramp or a door's way, and nothing the bike can hit that cannot be seen.
- Nothing hides a person about to step out, more than the real street would.
- Small things add up. All of it through the pools, or [FRQ-49](frq-49-the-card-chooses-what-to-draw.md).

## Done when

- Every front door on the trial blocks can be walked to.
- The same kind of street in each city has different things in front.
- The tests that keep furniture off lanes and ramps cover every new thing.
- Objects and draws no higher than before.

## Not tested

Any of it.
