# FRQ-21: A route that shows its stress and its climb on the map

Status: withdrawn 2026-12-28: the player took route planning out. Before: requested 2026-12-27. From the player's ask for "a better designed experience"; the parts below are a playtest's reading, to be confirmed ([critique](../critiques/cycle-3-design-and-feel.md), [direction](../design/experience-direction.md)). Requirements: ROUTE-1 to ROUTE-4. Size: medium. Owners: `game-designer` agent to design, `gameplay-engineer` agent for `src/ui/map.ts` and `src/ui/scout.ts`.

## Request

In the planner, the player should see at a glance where a route is calm, where it is busy and where it climbs, and should be able to compare ways without reading every card.

## Today

Commit `de14df6`. Pictures 4 to 6 in [the sheet](../critiques/pictures/cycle-3-design-hills-arrival.jpg).

What works, and stays: typing a place or two streets; three ways as cards with distance, time, climb and steepest; honest lines such as "The same way as Lower stress here" and "Some facts are missing: may be busier"; a list of things to watch for, with reasons; "How do we know?"; a legend whose levels differ by pattern as well as colour; save, and GPX out and in.

What stands out:

| Where | Seen |
|---|---|
| The route line | One solid blue, drawn over the street colours. The stress it was chosen by is hidden under it |
| Climb | Two numbers on a card. No profile, and no way to see where the steep part is |
| Three ways | Often the same route. Then two of the three cards say "The same way as Lower stress here": true, but three cards for one route |
| The map opened during a ride | It fits the whole route. The rider is a small mark at the edge, and nothing says "you are here" |
| Street colours | Level 2 and level 3 lines have 2.5 and 2.2 to 1 against the map's ground. The published floor for important graphics is 3 to 1. The patterns help |
| "About" a place | Larger text than the rest of the panel |
| Search | [BUG-13](../bugs/bug-13-search-misses-known-names.md) |

## Scope

1. **The route keeps its stress.** Draw the chosen way as a dark or blue casing with the stress colour and pattern inside, so it stands out and still shows calm, busy and unknown along its length. Stretches with missing facts are marked as such.
2. **A profile under the cards.** Height along the route, shaded by steepness, with the hardest part and each thing to watch for marked. Pointing at, or stepping along, the profile shows the same spot on the map.
3. **Compare at a glance.** The other ways as thin lines on the map and on the profile. When all three are the same, one card says so.
4. **The map during a ride** opens on the rider, with their heading, the rest of the route ahead, and a button to see it all.
5. **Colours that clear 3 to 1** against the map's ground for every level, keeping the patterns.
6. **One text size** in the panel, to [FRQ-23](frq-23-text-and-contrast.md).

## Watch out

- No meaning by colour alone: the patterns, the level numbers and the words stay.
- Unknown is never drawn as calm.
- The profile needs a form for keys, pads and screen readers: for example a short list, "Steepest: 15% for 260 ft on Steiner Street".
- The map is a canvas redrawn while dragging. Ask the `performance-engineer` agent before adding per-point work.
- Narrow windows: at 600 by 800 the sheet already scrolls past the chosen card (backlog item 19). The profile must not make that worse.
- GPX files and saved routes do not change.

## Done when

- A person can point to the busiest and the steepest part of a route on the map without opening a card. **Only a person can show this.**
- The profile and the map mark the same places, by pointer, keys and a simulated gamepad.
- The map opened during a ride shows the rider within the middle half of the screen.
- Every stress colour measures 3 to 1 or more against the map's ground.
- `npm run play:menus` passes at all six sizes.

## Questions for the player

- When planning, do you look at the map or the cards first?
- Is a height profile something you would use, as in other route planners?
