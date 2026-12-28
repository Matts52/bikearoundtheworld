# FRQ-40: Vehicles from real models

Status: built in [cycle 9](../cycles/cycle-9-photoreal.md), waiting for the player's verdict. Before: requested, 2026-12-27, as part of [FRQ-34](frq-34-photoreal-city.md). Requirements: CITY-1, LIFE-1. Owner: `rendering-engineer` agent. Size: medium. After [CHORE-22](../chores/chore-22-asset-pipeline.md) and [CHORE-23](../chores/chore-23-asset-ledger-and-credits.md); shares `movers.ts` with [FRQ-26](frq-26-a-lighter-scene.md) part A.

## Request

Cars that look like cars parked on a real street.

## Today

Four body shapes, a van and a bus, made in code from cross-sections ([FRQ-7](frq-7-realistic-riders-and-vehicles.md)). They are the best thing on screen up close, and still plainly made: blank glass, no inside, no seams, one kind of wheel. Matt has not given a verdict on them.

## Scope

1. **Ten to twelve bodies** from generic, unbranded models: small, saloon, hatchback, estate, tall estate, pickup, van, delivery truck, taxi shape, bus.
2. **An inside that can be seen:** seats, wheel, a dark shape at the wheel of a moving car.
3. **Paint** with a clear coat, reflecting the photographed sky; dust near the ground.
4. **A mix by city:** more pickups in Saskatoon, more small cars in San Francisco. Assumed, and said so, until a count is found.
5. **Two steps further off:** a few hundred triangles, then a few dozen.
6. **Keep ours if they win.** Compare one bought-in saloon with our own, both in the new light, before replacing anything.

## Resources

[Generic passenger car pack](https://sketchfab.com/3d-models/generic-passenger-car-pack-20f9af9b8a404d5cb022ac6fe87f21f5) and [civil service vehicles](https://sketchfab.com/3d-models/generic-civil-service-vehicles-pack-8ff2a13f30914932a70c7950cfa58465) by comrade1280, [light truck](https://sketchfab.com/3d-models/lct-3000-95-low-poly-model-663a0953c038434a918cb85725c88ffa) by DanielZhabotinsky: all CC BY 4.0 when read on 2026-12-27. The reference uses the first two, changed, and another truck by the third author. **For a look of our own, look for others too.** Two bus shapes still to be found.

## Watch out

- **Lamps carry meaning.** Brake lights and indicators at least as large and bright as today, tested as in [cycle 2, movers](../cycles/cycle-2-movers.md).
- Bodies must fit the box the simulation uses, within 3 cm. The box does not change.
- No badges, plates, liveries or police markings.
- A car must be told from its surroundings at 100 m, at dusk, in dark paint.
- Doors that open are backlog item 4: choose models whose doors are separate.

## Done when

- `npm run play:shots -- --closeup`, old and new in the same light, and Matt prefers the new.
- The lamp and size tests pass.
- Draw calls and triangles on Valencia Street are no higher than before.

## Not tested

The models have not been opened. Their shapes, seams and separate parts are unknown.
