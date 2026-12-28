# CHORE-7: A test fixture from Baku

Status: **done in [cycle 5](../cycles/cycle-5-baku-a.md)**. Stage A of [the Baku lifecycle](../cycles/baku-lifecycle.md), first thing. Owner: the `qa-engineer` agent, with the `geospatial-engineer` agent.

## Why

Stage A fixes six faults that no existing pack can show. Each needs a test, and the tests need real records. The `add-map-layer` skill asks for "a small committed fixture of real records whose licence allows it, including one broken record".

## What it holds

A few blocks of OpenStreetMap, under ODbL with its credit beside it, chosen so that each case is there once:

| Case | For |
|---|---|
| A one-way street with a two-way track | [BUG-7](../bugs/bug-7-two-way-bikeway-one-direction.md) |
| A one-way street with a lane on the left, and one with a contraflow lane | BUG-7 |
| A street tagged `cycleway=shoulder` | It must stay "no bikeway" |
| A street in a tunnel under another | [BUG-6](../bugs/bug-6-tunnel-streets-on-the-surface.md) |
| Steps with a count, a pedestrian street, an underpass | [FRQ-15](../frq/frq-15-streets-for-walking.md) |
| A junction with nothing mapped, one with a signal, one with a stop sign | [FRQ-13](../frq/frq-13-a-mostly-unknown-city.md) |
| Streets with a limit and without | FRQ-13 |
| Names with ə, ı and İ, with and without an English name | [BUG-4](../bugs/bug-4-search-misses-letters.md), [BUG-5](../bugs/bug-5-street-signs-wrong-capitals.md), [FRQ-14](../frq/frq-14-names-in-two-languages.md) |
| A building with a height, one with floors, one with neither | [FRQ-16](../frq/frq-16-buildings-and-trees-without-a-survey.md) |
| A window of heights from the sea up the hill, with each source's mark for "no data" | [BUG-2](../bugs/bug-2-heights-below-sea-level.md), [BUG-3](../bugs/bug-3-low-land-drawn-as-sea.md), [FRQ-11](../frq/frq-11-hills-from-rough-heights.md) |
| One broken record | The pipeline must reject it and count it |

## Done when

- The fixture is under 200 KB, in `tests/fixtures`, with a note of its source, date and licence.
- Each fault of stage A has a test that fails before its fix and passes after.
- `npm run check` still takes about a minute.

## Watch out

Heights may only be committed from a source whose licence [CHORE-1](chore-1-licences-for-baku.md) has settled. Until then, use made-up heights of the same shape and say so.
