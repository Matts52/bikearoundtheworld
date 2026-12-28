# FRQ-5: Better graphics

Status: built, 2026-12-26, in [cycle 2, graphics](../cycles/cycle-2-graphics.md); slice 6, movers, was taken over by [FRQ-7](frq-7-realistic-riders-and-vehicles.md). Not done until the player has looked at the pictures and prefers them. "Today" below describes the game before. Requirement: CITY-1. Budget: [the quality PRD](../prd/02-quality.md).

## Request

Improve how the game looks.

## Today

From new pictures of every screen and hard place (`npm run play:shots -- --tour`):

- **Works already:** house fronts with bay windows, cornices, garages and shop fronts; pastel colours; clear lane paint and green bikeways; shadows; hills in the distance.
- **The first view is among the weakest.** The title screen and the start of the Wiggle look past two large blank walls and flat green ground, while Valencia and Steiner look far better.
- **Side walls are blank** wherever a building stands taller than its neighbour or beside a gap.
- **Trees** are a few smooth blobs, all alike. Near ones fill the view, and the playtest found that trees and poles hide the rider.
- **Cars** are plain boxes, windows are dark and empty, sidewalks are bare, and there is nobody on them.
- **Light** never changes: one sun, one blue sky, no clouds and no fog bank.

**Speed:** 16.7 ms for the middle frame and 16.8 ms at the 99th percentile, on an M1 Pro. That is the pace of a 60 Hz screen, so it does not show how much time is left over. A base laptop, which the budget names, has not been tried.

## Direction

**Clear and handsome, not photoreal.** (The player has since asked for photoreal: [FRQ-34](frq-34-photoreal-city.md), proposed, not agreed.) Photoreal facades are out of scope in [the product PRD](../prd/01-product.md). The street must stay easy to read: lanes, kerbs, signals and hazards come before decoration.

## Scope, in slices that can ship alone

1. **First view (small).** Open the title screen somewhere that looks good, and dress the blank walls at the start of the ride. The real Duboce path has a bike mural, which the game already lists as a place; paint a mural of our own, not a copy.
2. **Measure.** Find the real time per frame without the 60 Hz limit, here and on a base laptop. Every later slice spends from that.
3. **Light and air.** Warmer light, soft contact shadows, clouds, and San Francisco fog. Time of day as a setting.
4. **Trees and street furniture.** Several kinds of tree, lamp posts, wires, bins and benches. Fade whatever hides the rider. The kinds of tree, from the city's own species records, are built in [cycle 3](../cycles/cycle-3-trees.md).
5. **Walls, roofs and ground.** Side walls, roof detail, and asphalt, concrete and grass with more life in them.
6. **Movers.** Better cars, buses, bikes and rider, with smoother movement. Now [FRQ-7](frq-7-realistic-riders-and-vehicles.md).
7. **Quality setting.** One low, medium or high choice in place of "Shadows" and "Picture", with a sensible first pick for the machine.

Landmarks with their own shape are in [FRQ-4](frq-4-places-and-landmarks.md).

## Watch out

- Invented details stay labelled as invented. Style must never suggest a lane, sign or kerb that is not on record.
- Models and textures need a licence that allows reuse: nothing non-commercial or without derivatives ([ADR 0002](../adr/0002-data-and-licences.md)).
- Fog and dusk must not hide hazards unfairly. Reduced motion still applies.
- Everything has to work in the WebGL 2 fallback, or be left out there.

## Done when

For each slice:
- Before and after pictures from the same tour places, which the player has looked at and prefers.
- The `perf-check` skill shows the frame budget still met on the same machine, on WebGPU and WebGL 2.
- Lanes, signals and the route line are at least as easy to see as before.

## Questions for the player

- Is there a game whose look you would like this to be close to?
- What bothers you most now: buildings, light, ground, or cars and trees?
