# Bugs

Something the game does wrong today. A bug says what happens, what should happen, how to see it, why, and how we would know it is fixed. A wish for something new is a [feature request](../frq/README.md). Work nobody plays is a [chore](../chores/README.md).

| ID | Bug | Found by | Severity | Status |
|---|---|---|---|---|
| [BUG-1](bug-1-slow-first-load.md) | The first loading screen is far too slow | Matt, in play | High | open, partly better |
| [BUG-2](bug-2-heights-below-sea-level.md) | Ground at or below sea level is read as "no data" | Reading the code | Blocks Baku | fixed in [cycle 5](../cycles/cycle-5-baku-a.md), `tests/baku-pipeline.test.ts` |
| [BUG-3](bug-3-low-land-drawn-as-sea.md) | Land lower than 0.7 m is drawn as sea | Reading the code | Blocks Baku | fixed in [cycle 5](../cycles/cycle-5-baku-a.md), `tests/baku-picture.test.ts` |
| [BUG-4](bug-4-search-misses-letters.md) | Search cannot find names with ə or ı | Reading the code, then run | Blocks Baku | fixed in [cycle 5](../cycles/cycle-5-baku-a.md), `tests/baku-words.test.ts` |
| [BUG-5](bug-5-street-signs-wrong-capitals.md) | Street signs write Azerbaijani names with the wrong capital I | Reading the code, then run | Medium | fixed in [cycle 5](../cycles/cycle-5-baku-a.md), `tests/baku-picture.test.ts` |
| [BUG-6](bug-6-tunnel-streets-on-the-surface.md) | A street in a tunnel is drawn on the surface | Reading the code | Low | fixed for a city that asks, in [cycle 5](../cycles/cycle-5-baku-a.md). **Live in Saskatoon**: one parking ramp |
| [BUG-7](bug-7-two-way-bikeway-one-direction.md) | A two-way bikeway on a one-way street serves one direction only | Reading the code | Blocks Baku | fixed in [cycle 5](../cycles/cycle-5-baku-a.md), `tests/baku-pipeline.test.ts` |
| [BUG-8](bug-8-route-cards-in-feet.md) | Route cards in a metric city say feet | An agent, in the running game | Medium | fixed in [cycle 5](../cycles/cycle-5-baku-a.md), `tests/unknown-screen.test.ts` |
| [BUG-9](bug-9-exported-ride-comes-back-short.md) | An exported ride can come back cut short | An agent, with a test | High | fixed in [cycle 5](../cycles/cycle-5-baku-a.md), `tests/round-trip.test.ts` |

**Latent** means the fault is in the code and cannot be met in San Francisco or Saskatoon as they are built today. Each of these would show in Baku. BUG-6 turned out not to be latent: Saskatoon's pack holds one underground parking ramp as a surface street. BUG-2 to BUG-7 belong to [the Baku lifecycle](../cycles/baku-lifecycle.md), stage A.

## Life of a bug

`open` > `in cycle N` > `fixed`, with the test or the measurement that shows it, or `not a bug` with the reason. A bug found by reading the code says so, and says whether anyone has seen it happen.

To add one: copy the headings of an existing file, take the next number and add a row above. Numbers are never reused.
