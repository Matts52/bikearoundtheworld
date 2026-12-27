# FRQ-3: Turn traffic and pedestrians on and off

Status: done in [cycle 2, traffic and people](../cycles/cycle-2-traffic-and-people.md), 2026-12-26, not yet judged by an independent critic. The question about parked cars is still open. Requirement: LIFE-1 (cars, cyclists and people; density can be set).

## Request

Switch traffic and pedestrians on or off.

## Today

- Settings has "Traffic, from the next ride". One choice sets motor vehicles and cyclists together: none (0 and 0), light (35 and 8), normal (80 and 14) or heavy (140 and 22). Changing it does nothing to the ride you are on.
- **There are no pedestrians**, so there is nothing to switch off. LIFE-1 is a P0 requirement and asks for them; they are second in the [backlog](../backlog.md), and the final gate named them among the three changes that would help most.
- Vehicles can already be taken away during a ride, but without grace: a car that blocks the rider for 45 seconds vanishes, even in plain view.

## Scope

**Part A, traffic (small):**
- Two settings instead of one: motor traffic, and other cyclists. Each is off, light, normal or heavy.
- They work during a ride, from the pause menu and with a key that can be changed.
- Turned down, vehicles leave out of sight or fade. Turned up, new ones start out of sight. Use the same way out for the car that is stuck.

**Part B, people on foot (large):**
- People on sidewalks and at crosswalks, who mostly obey signals.
- Drivers yield to them, and the game expects the rider to.
- The same four levels, as a third setting.

## Watch out

- **Stress scores must not change.** They describe the real street, not the setting. With traffic off the screen should say so, or a busy street will seem calm.
- The same seed and inputs must give the same ride, so a change during a ride counts as an input. Going back after a crash must restore the level too.
- An old saved "none" should turn both new settings off.
- The numbers of vehicles and people are assumed. Say so in Settings.
- Hitting a person ends in a rewind and a lesson, as with cars. No gore, and nothing to gain.
- Known traffic faults get worse with people about: cars stopping across bike lanes when they turn, vehicles overlapping, and queues that lock at Market and Church. Fix or measure them before part B.

## Done when

- Each kind can be changed during a ride, by keyboard and gamepad, and the choice survives a reload.
- Tests show that scores and routes are the same at every setting, and that nothing appears or vanishes within an agreed distance of the rider.
- The whole-ride tests in `tests/rides.test.ts` still arrive, on both bikes.
- For part B: the `traffic-tuning` and `perf-check` skills pass with people at crosswalks.

## Questions for the player

- Should parked cars have a switch too? They hide views and stand for the door hazard, so the suggestion is to leave them on.
