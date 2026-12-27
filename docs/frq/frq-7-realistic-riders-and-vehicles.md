# FRQ-7: More realistic riders and vehicles

Status: built in [cycle 2](../cycles/cycle-2-movers.md), 2026-12-26; waiting for the player's verdict. Requirements: CITY-1, LIFE-1. Budget: [the quality PRD](../prd/02-quality.md). Takes over slice 6, "Movers", of [FRQ-5](frq-5-better-graphics.md).

## Request

Improve the quality of the biker and the cars. Make them more realistic.

## Today

From close-up pictures of build `1b8ecfc`:

- **The rider** is on screen all the time, seen from behind, and is made of plain tubes: straight arms fixed to the bars, a box for a backpack, no neck or hands to speak of. The bars and front wheel never turn. At a stop the leg stretches to reach the ground.
- **Other cyclists** are frozen: one leg up, one down, and still wheels.
- **Cars** are side views pulled out to a width. No wheel arches, pillars, mirrors, doors or curved corners, and one flat black shape for all the glass.
- **Wheels** on moving cars do not turn or steer.
- **Lights:** the front indicators float beside the car, off the body.
- **Paint, glass, rubber and skin** all reflect light the same way: not at all.

## Scope

1. **The rider:** a body with believable proportions, joints, hands on the grips, helmet, face, clothes and pack. A bicycle with its real parts.
2. **How the rider moves:** bars and front wheel steer, arms follow, ankles work, the head looks into a turn, one foot is put down at a stop.
3. **Other cyclists:** the same body and movement, in different clothes, skin and bikes.
4. **Vehicles:** curved bodies with arches, separate windows, pillars, lamps, mirrors, door lines and proper wheels. Saloon, hatchback, tall estate, van and bus.
5. **How vehicles move:** wheels roll and steer; the body leans a little in bends and dips when braking.
6. **Materials:** paint, glass, metal, rubber, cloth and skin catch the light differently.

Not in this request: people on foot (FRQ-3), motorcycles and lorries, drivers seen inside, opening doors, damage, new traffic behaviour.

## Watch out

- **Sizes stay the same.** What you see must match what you can hit, so no model may stick out of the box the simulation uses.
- **Brake lights and indicators are information,** not decoration. They must be at least as easy to read as before, near and far.
- No real makes, badges or operator liveries, and no copied models: everything is made in code, so there is no licence to track.
- Drawing only. The same seed must still give the same ride.
- Nothing moves while the game is paused.
- Everything has to work in the WebGL 2 fallback.

## Done when

- Before and after close-ups of the rider and every kind of vehicle, from the same places, and the player prefers the new ones.
- Tests hold model sizes to simulation sizes, limb lengths constant through a whole pedal turn, and feet on the pedals.
- The frame budget is still met on the same machine, on WebGPU and WebGL 2.
- Every picture of the tour has been looked at again.

## Questions for the player

- Is the rider you? Height, clothes, skin, bag and bike could become settings.
- Should your bike look electric when it is? This request assumes yes: a battery shows in electric mode only.
