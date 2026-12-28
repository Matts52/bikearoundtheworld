# BUG-28: The bay has no surface, and nothing stops a rider at the shore

Status: fixed in [cycle 3, downtown](../cycles/cycle-3-downtown.md). Found 2026-12-27 by reading heights from the ground survey for [FRQ-50](../frq/frq-50-downtown-and-the-embarcadero.md). Severity: blocks FRQ-50. Owner: the `geospatial-engineer` agent, then the `gameplay-engineer` agent.

## What happens

`open` in `pipeline/san-francisco.ts` takes any height above -100 m as ground. In the bay the survey holds the sea floor:

| Place | Height |
|---|--:|
| Open bay east of Pier 9 | -22.2 m |
| Off Pier 14 | -1.1 m |
| North of Pier 39 | 0.0 m |
| The Embarcadero at the Ferry Building | 3.2 m |

Water is painted wherever the ground is below 0.7 m, at the ground's own height. So the bay would be a blue valley 35 m deep. The rider could ride down into it: water keeps riders out only where the map has it as an outline (`edges` in `src/world/solid.ts`), and the sea has none.

The second half can be met today at Ocean Beach. It was not tried in play.

**Expected:** the sea is level, and the shore stops a bike.

## Done when

- No height in the San Francisco pack is below sea level, and the bay varies by less than 0.1 m away from piers and shore.
- A rider pushed at the water from ten places, Ocean Beach among them, never stands on it. A test holds it.
- A path that crosses a pier or a bridge stays open.
