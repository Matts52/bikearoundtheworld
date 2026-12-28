# FRQ-44: A view over the handlebars

Status: built in [cycle 9](../cycles/cycle-9-photoreal.md), waiting for the player's verdict. Before: requested, 2026-12-27, as part of [FRQ-34](frq-34-photoreal-city.md), from the player's screenshot of another game's settings. Requirements: RIDE-1, RIDE-2. Owners: `gameplay-engineer` agent, with the `game-designer` agent. Size: medium.

## Request

Ride with your own hands on the bars.

## Today

Three cameras: behind, near, and eyes. "Eyes" hides the rider and the bike, so nothing in the picture says you are on one: a floating camera at 1.68 m.

## Scope

1. **Bars, stem, hands, bell, front wheel and the top of the bag**, seen from the rider's eyes, turning as they turn.
2. **The view moves as a head does:** it looks into a bend, leans a little less than the bike, and is steadier than the bars.
3. **Speed and slope on the bars**, on a small screen as electric bikes have. The corner card can then be hidden ([FRQ-18](frq-18-lighter-hud.md)).
4. **Hands that act:** brake levers pulled, a thumb on the bell, an arm out before a turn if the player signals.
5. **Which view first?** Ask Matt after he has tried both. Behind stays the default until then.

## Resources

- Gloves and hands: [leather driving gloves](https://sketchfab.com/3d-models/leather-driving-gloves-3d-scan-e47dd2b1c075455e85962ccc8330170e), CC BY, 897,082 triangles before thinning; or our own from [FRQ-41](frq-41-people-and-rider.md).
- Our own bicycle model has real bars already (`src/render/cyclists.ts`).

## Watch out

- **Comfort.** The view from the saddle makes more people sick. Bobbing off by default; reduced motion stills the head; field of view stays the player's.
- The bars must not hide the road just ahead, a pothole or a track.
- The bars' screen repeats what is known elsewhere, large enough to read ([FRQ-23](frq-23-text-and-contrast.md)).
- Hands are close to the eye: the most detailed thing in the game, and the cheapest place to look false.

## Done when

- A ride down the Wiggle in this view, by someone who did not build it, without feeling ill and without missing a turn.
- Left hand, right hand and wheel agree with the steering at every angle (test).
- Every camera still works with every light and level.

## Questions for the player

- Would you ride like this, or is seeing the rider part of the fun?

## Not tested

Any of it. Whether it feels good can only be told by riding it.
