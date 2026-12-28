# FRQ-15: Streets for walking

Status: **part A built, and walking the bike from part B**, 2026-12-28. Requested 2026-12-27. Raised by the "Watch out" list of [FRQ-10](frq-10-baku.md); the player has not asked for it by itself. Requirement: RIDE-1 (ride anywhere a bike may go). **Not needed to ship Baku** if part A is done. Evidence: [research 7](../research/07-baku-data.md).

## Request

Say what a bike may do on Baku's pedestrian streets, in the seafront park, on steps and in underpasses, and show those places instead of leaving a hole.

## In short

- The middle of Baku is for walking. **7.7 km of pedestrian streets**, Nizami Street among them, **23.1 km of park paths** by the sea, 189 flights of steps, 44 underpasses.
- The map says nothing about bicycles on almost all of them. The game keeps riders out wherever the map is silent, so today they would simply be missing.
- The network holds together without them: 98% is one piece. So this is about honesty and feel, not about whether Baku can be ridden.

## Today

`kindOf` in `pipeline/build.ts` keeps a pedestrian street or a footway only when the map says bicycles may use it. The rest is drawn as a walk, where it is drawn at all, and no route can use it. Steps are drawn and never ridden. Paths on foot in a tunnel are left out.

The seafront park does have a 2.3 km cycleway on the map. The game would keep that.

## Scope

In order. Each part can be the last.

| Part | What it gives | Size |
|---|---|---|
| **A. Shown, and explained** | Pedestrian streets and park paths are drawn and named. The street panel says "the map does not say whether bikes may ride here" or "no bikes", whichever is true. The planner says why a route goes round | Small |
| **B. Walk the bike** | Get off and push at walking pace where riding is not allowed but walking is. Routes may include a short walk and say so: "walk 180 m along Nizami Street" | Large |
| **C. Ride where the rule allows** | If the law or the park's own rule lets bikes ride somewhere, the game does too, with the rule as its source | Small, after the rule is known |

Part C waits for [CHORE-2](../chores/chore-2-read-the-law.md) and [CHORE-3](../chores/chore-3-letters-from-the-player.md).

## Watch out

- **Do not guess the rule.** FRQ-10: visitors' accounts of the seafront disagree. Until the park answers, its paths are "not known".
- **Never reward riding among people on foot.** If part B is built, pushing is slow, and riding there is not offered.
- Steps: 37 note a ramp for wheels. A ramp beside steps is for pushing, not for riding.
- Underpasses are how people cross the big avenues. A rider at street level needs to know where the next crossing is.
- People on foot would be thick on Nizami Street. That has a cost a frame: ask the `performance-engineer` agent first.
- Part B is a new thing for the player to do. Design it with the `creative-design` skill, not as a setting.

## Done when

Part A:

- Nizami Street and the seafront paths are on the map and in the picture, with their names.
- The street panel says which of three things is true: bikes may ride, bikes may not, or the map does not say. Each with its source.
- A route that goes round a pedestrian street says so.
- The `route-safety-review` skill finds no route over steps or a pedestrian-only way.

## Questions for the player

- Is a centre you cannot ride through a disappointment, or simply true?
- Would you push the bike for 200 m in the game if it made a better route?

## Not checked

- Whether bikes may ride on any of these streets. Nothing but the map's silence is known.
- How many of the 57 pedestrian ways are squares drawn as outlines. 20 are.
