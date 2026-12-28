# FRQ-48: More to do on the bike

Status: partly in [cycle 9](../cycles/cycle-9-photoreal.md): wheelie, hop, skid, stand, no hands. Before: requested, 2026-12-27, as part of [FRQ-34](frq-34-photoreal-city.md), from the player's screenshot of another game's controls. Requirements: RIDE-1, RIDE-2. Owners: `game-designer` agent to choose, `gameplay-engineer` agent; `cycling-safety-expert` agent rules on part C. Size: medium.

## Request

The other game's list: stand on the pedals, hop, skid, wheelie or balance at a stop, lift the back wheel, ride no-handed, dock or take a bike, bell, change view, look round by dragging, glance back, back to the street, city map, photo, hide everything.

**The player sent the list and did not say which they want.** What follows is a proposal.

## Today

Pedal, brake or walk back, steer, push harder, look behind, camera, map, two pins, about this street, go back five seconds, pause, and four switches for sound and traffic. `src/app/save.ts` holds them; every key can be changed.

## Scope

| Part | What | Why |
|---|---|---|
| **A. Now** | **Bell.** People on foot look up and may step back; drivers do not hear it. **Look round** by dragging or the right stick, coming back by itself. **Stand on the pedals** when pushing hard, as a pose and a sway | Useful, safe, and what a real rider does |
| **B. Next** | **Track stand** at a stop, as a skill. A **small hop** for a kerb or a rail. **Hand signals** before a turn | Skills of city riding. The rail matters: tracks are a real hazard |
| **C. Ask first** | Skid, wheelie, back wheel lift, no hands | **They meet a rule of this project: never reward dangerous riding.** If wanted: only off the road, no points, no words of praise, and a skid costs grip |
| **D. Not proposed** | Docks, taking a bike, going into buildings | New systems, for another purpose. The bike-share data the other game uses is not offered for reuse |

"Back to the street", "photo" and "hide" are our Go back 5 seconds and [FRQ-46](frq-46-photo-mode.md).

## Watch out

- **C is Change camera today** and skid in the other game. Our keys stay ours; new ones get free keys, and all can be changed.
- The bell must not clear a path: no one is made to jump by it.
- A hop over a kerb must not make riding on the sidewalk a way to get ahead.
- `sim` stays deterministic: every move is an input, on a fixed step, and recorded rides still replay.
- Each new sound has its sign ([FRQ-22](frq-22-sound.md)).

## Done when

- Part A works by keys, gamepad and remapping, and `npm run play:menus` shows it in Controls.
- The same seed and inputs give the same ride, with every move used (test).
- The safety expert has ruled on part C in writing.
- Matt says it is more fun to ride, not only that there is more to press.

## Questions for the player

- Which of these did you use in the other game after the first five minutes?
- Do you want tricks here at all?

## Not tested

Any of it.
