# BUG-68: Five tests fail when every sample is tried

Status: open. Found by `npm run test:all` in [cycle 12](../cycles/cycle-12-smooth-fast-riding.md), 2026-12-29. Not made by it: the same five fail with the same messages at `28b955e`. Severity: medium: `test:all` is asked for before a release, and `npm run check` does not see them. Owner: `traffic-engineer` agent for people, `rendering-engineer` agent for street things.

## What happens

`TEST_ALL=1 node --test tests/people.test.ts tests/street-things.test.ts`, 456 of 461 tests pass in the whole run:

| Test | It says |
|---|---|
| people wait for the light, drivers let them cross | `60 crossings`: a count the test does not accept |
| things on the sidewalk stop a bike, San Francisco | tile `12,9 does not know that it reaches 3038.4, 2124.7` |
| the same, Saskatoon | tile `-2,0 does not know that it reaches -332.6, 418.4` |
| the same, New York | two orders of arrival do not give the same things |
| nobody gets stuck among stoops, sheds, tables and bins | someone is `inside a thing at -685.6, 473.2` |

## Why

Not known. The New York one may be [BUG-66](bug-66-street-things-depend-on-loading-order.md), which was found by reading and is now seen. In the other two cities a thing stands further over a tile's edge than the tile says.

## Fixed when

`npm run test:all` passes, without a wider limit in a test.

## Not tested

Which commit began it. Whether a player meets any of it.
