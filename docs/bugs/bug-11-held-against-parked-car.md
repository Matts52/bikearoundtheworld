# BUG-11: Held against a parked car, the bike crawls and nothing says why

Status: fixed in [cycle 9](../cycles/cycle-9-photoreal.md): the bike slides along cars and walls. Before: open, found by playtest 2026-12-27 ([critique](../critiques/cycle-3-design-and-feel.md)), not reported by the player. Severity: low to medium. A new player who stops here may think the game has frozen. Owner: `gameplay-engineer` agent.

## What happens

Point the bike at a parked car, or at a wall, and pedal. The bike stays at about 1 mph for as long as the pedal is held.

- Hit at speed, there is a bump sound and a good note: "You hit a parked car. Ride about a car door's width, four to five feet, away from them." It goes after about six seconds. The bike is still held.
- Met slowly, there is no note at all.
- In neither case does anything say how to get free, or show that the rider is against something. The rider and the bike look as they do when riding.

Two runs: 14 mph into a car on Duboce Avenue, then held for 10 s; and a slow turn into a van on Oak Street, held at 0.9 mph for 15 s with W down.

**Expected:** the player can see what they are against, and is told the two ways out after a moment: steer away, or hold S to walk the bike back.

## To reproduce

1. `npm run build`, `npm run preview`, open the address, press "Ride the Wiggle".
2. On Duboce Avenue past Church Street, steer right into the row of parked cars and keep W held.

Picture 4 in [the sheet](../critiques/pictures/cycle-3-design-goes-wrong.jpg).

## Why

`touch` in `src/app/game.ts`, lines 322 to 331, pushes the bike out of anything solid and cuts its speed by a tenth every step while it still points in. The note is only for a hit faster than 1.6 m/s, and only for parked cars. Nothing watches for "held for a while".

## Done when

- Held against anything solid for 2 s with the pedal down, a note says how to get free, in the player's own keys or buttons. It goes when the bike is free.
- The picture shows the stop: the rider puts a foot down, or the bike rocks back. The `game-designer` agent chooses one; reduced motion gets the still version.
- A slow meeting with a parked car gets the same teaching note as a fast one, once.
- Steering help does not steer back into the thing. Not seen, but not ruled out.
- No reward and no penalty: this is not a crash to score.

## Not tested

Whether S walks the bike back from this state: the key list says "Brake, or walk back", and it was not pressed here. Walls, fences, trees and poles. A gamepad.
