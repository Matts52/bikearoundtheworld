# BUG-24: San Francisco's houses in Saskatoon

Status: fixed in [cycle 9](../cycles/cycle-9-photoreal.md), `tests/fronts.test.ts`. Before: open, reported by Matt 2026-12-27 ("every city looks the exact same"), cause found by reading the code. Severity: **high**: it is the first thing the player said about the second city. Owner: `rendering-engineer` agent. Size: small for the bug; the full answer is [FRQ-37](../frq/frq-37-each-citys-own-buildings.md).

## What happens

Homes in Saskatoon are pastel, stand under heavy cornices, carry bay windows, and open to the street with garages. Pictures 2, 4 and 5 here are Saskatoon, 1 and 3 San Francisco:

![Six streets of our game](../research/realism-today.jpg)

**Expected:** a prairie house: low, gabled or hipped, siding, brick or plaster in quiet colours, a front door and a wide window, the garage on the back lane. Not checked against photographs yet.

## To reproduce

`npm run data:build`, `npm run dev`, choose Saskatoon, and stop on Main Street. Compare with Potomac Street in San Francisco.

## Why

`raise` in `src/render/buildings.ts` is one recipe, San Francisco's. The New York work added the first way out of it: `walkUps` in `src/world/cities.ts` turns off garages, bay windows and pitched roofs. New York sets it; Saskatoon has no setting of its own and gets everything:

- `PAINTS`, 18 house colours, and `PLAIN`, 7 for large buildings, are fixed lists.
- **Bay windows** go on four of five plain boxes under 9 corners (`chance() < 0.8`). They are San Francisco's.
- **Cornices** in two steps on every home.
- **Pitched roofs** on 45% of four-cornered houses and no others. In Saskatoon most homes should have one.
- **Storeys** are 3.2 m. The middle building in Saskatoon is 6.0 m tall, against 8.0 in San Francisco, so a one-storey house with a roof is drawn as two storeys with a flat top.

## Where to start

1. Grow `walkUps`, one switch, into a small style record for each city in `src/world/cities.ts`: colours, share of bays, share of pitched roofs, cornice or eaves, whether garages face the street.
2. Read it in `raise`. San Francisco and New York keep today's numbers, so their pictures do not change.
3. Give Saskatoon first values from ten dated photographs. No Google, Apple or Bing pictures ([ADR 0002](../adr/0002-data-and-licences.md)).
4. Make the record required, so that Baku cannot be built without one.

## Done when

- San Francisco and New York are the same, dot for dot, at the tour's places.
- On Main Street and Broadway Avenue there are no bay windows and no two-step cornices on homes, and most homes have a pitched roof.
- A test fails for a city without a style record.
- Matt, shown the cities with the words hidden, can say which is which.

## Not tested

No fix has been tried. Real shares of roofs and materials in Saskatoon are not known: [CHORE-24](../chores/chore-24-what-records-say-about-buildings.md).
