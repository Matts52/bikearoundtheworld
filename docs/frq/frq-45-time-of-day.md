# FRQ-45: Time of day

Status: built in [cycle 9](../cycles/cycle-9-photoreal.md), waiting for the player's verdict. Before: requested, 2026-12-27, as part of [FRQ-34](frq-34-photoreal-city.md), from the player's screenshot of another game's settings. Requirement: CITY-1. Owner: `rendering-engineer` agent. Size: medium. After [FRQ-35](frq-35-light-and-sky.md).

## Request

Move the sun: a slider with a clock, and light that is right for that hour in that city.

## Today

Four named lights in `src/render/presets.ts`: clear day, late afternoon, fog and dusk. The sun's place is written by hand and is the same for every city. The file says so: "Not worked out from a date: the light is a choice, not a forecast".

## Scope

1. **A slider from night to night** with the hour in words and figures: "2:00 pm, afternoon". Keys and gamepad move it in steps of fifteen minutes.
2. **The sun's true place** from the city's latitude, a date and the hour. The date is a setting too, or one good day for each city.
3. **Weather beside it:** clear, some cloud, fog. Fog is San Francisco's; Saskatoon has a wide clear sky.
4. **Skies blended** from a few photographs by the sun's height, or a computed sky with photographed clouds, whichever RQ-14's numbers allow.
5. **Night:** street lamps, windows, lamps on every bike and car.
6. **Time stands still in a ride** unless the player asks for it to pass.

## Resources

Skies by hour: [research 13](../research/13-realism-resource-library.md#skies). The `qwantani` set at Poly Haven has one place at dawn, morning, noon, afternoon, dusk and night, CC0: the best start for blending. Sunrise tables to check against: any almanac.

## Watch out

- **`world` and `sim` have no clock and get none.** The hour is a setting that `render` reads. The same seed gives the same ride at noon and at night.
- **Night riding is harder and more dangerous in life.** Do not make it a prize. The rider has lights; the notes may say what they do.
- Hazards, lanes and signals must be readable at every hour, or that hour is not offered.
- Old saves hold a named light. Turn each into an hour.
- Sun in the eyes at a low hour is real, and unfair: soften it.

## Done when

- The sun's height and direction are within one degree of an almanac for every city on four dates (test).
- Pictures every two hours at three places in each city, looked at by someone who did not build it.
- `npm run play:menus` passes with the new control.
- An old save opens in the light it had.

## Not tested

Any of it.
