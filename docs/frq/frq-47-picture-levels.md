# FRQ-47: Picture levels a player can trust

Status: built in [cycle 9](../cycles/cycle-9-photoreal.md): low, medium, high, film. Before: requested, 2026-12-27, as part of [FRQ-34](frq-34-photoreal-city.md), from the player's screenshot of another game's settings. Requirement: RIDE-2. Owner: `gameplay-engineer` agent, with the `performance-engineer` agent. Size: small; the levels themselves are [FRQ-31](frq-31-steady-frames-on-any-machine.md) and [FRQ-27](frq-27-detail-by-distance.md) part E.

## Request

Choose how good the picture is, know what it costs, and see what the machine is doing.

## Today

"Detail": Automatic, Low, Medium, High. They differ in sharpness, shadows and distance, and `low` still draws half of what `high` does. Nothing tells the player which one Automatic chose, whether the game runs on WebGPU, or how fast.

## Scope

1. **Low, Medium, High, Film.** Film is for strong graphics cards and for photographs. Automatic never picks it.
2. **One line under the choice:** "Lower runs smoother. Film is for strong graphics cards, and downloads about 50 MB more."
3. **"Runs on":** backend, level in use, browser, dots drawn and shown, frames a second, graphics memory by our own count. A button copies it, for a bug report.
4. **Full screen**, on and off.
5. **What each level holds**, in one table in the code that tests can read: textures, shadows, steps after the picture, distances.

| | Low | Medium | High | Film |
|---|---|---|---|---|
| Photographed surfaces | No | Half size | Full | Full |
| Light | Today's | Sky, tone mapping | And dark corners, cascades | And all of [RQ-14](../research/13-realism-resource-library.md#rq-14-what-does-each-step-after-the-picture-cost) |
| Models of cars and people | Simple | Middle | Full near | Full further |
| Memory on the card, proposed | 300 MB | 600 MB | 1,000 MB | 2,000 MB |

## Watch out

- **Say "by our own count".** No page can read the card's true memory.
- The browser's name and the card's name stay on the machine. Copying is the player's act.
- The player's choice wins over the tuner's.
- Nobody pays for photographs they did not choose: `low` and `medium` must not download the full ones.

## Done when

- Changing level changes the picture without starting again, and gives the memory back ([CHORE-16](../chores/chore-16-a-memory-command.md)).
- Each level is inside its budget on the four fixed scenes.
- The "Runs on" line agrees with the command's own numbers.
- `npm run play:menus` passes in six window sizes.

## Not tested

Any of it. The memory numbers are proposals ([CHORE-26](../chores/chore-26-agree-direction-and-budgets.md)).
