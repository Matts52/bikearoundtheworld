# BUG-25: A garage and a front door every three metres

Status: fixed in [cycle 9](../cycles/cycle-9-photoreal.md), `tests/fronts.test.ts`. Before: open, found 2026-12-27 by looking at pictures, then in the code, then counted. Severity: medium: nearly every home, in San Francisco and Saskatoon. New York has no garages (`walkUps`); whether its ground floors have front doors was not looked at. Owner: `rendering-engineer` agent. Size: small.

## What happens

A home's ground floor is a row of small garages, each with a front door of its own. A 12 m front has four of each. Apartment blocks in Saskatoon have a long row of them (picture 5 [here](../research/realism-today.jpg)).

**Expected:** one front door to a house, and one garage, two or none. An apartment block has one main entrance and ground floor windows.

Counted from the packs by the drawing code's own rule:

| | San Francisco | Saskatoon |
|---|--:|--:|
| Buildings with such a front | 44,353 of 53,202 | 5,036 of 6,424 |
| Garage doors drawn | 189,073 | 31,142 |
| Buildings with one | 1,252 | 102 |
| With two or three | 27,984 | 1,886 |
| **With four or more** | **15,117** | **3,048** |
| Large buildings with garage fronts | 673 | 259 |

A building facing two streets has doors on both, and is counted once with the sum.

## To reproduce

Ride any street of homes and look at a ground floor. Saskatoon at -106.6500, 52.1150 is the plainest case.

## Why

In `raise`, `src/render/buildings.ts`: `bays = Math.max(1, Math.round(L / 3))`, and the ground floor is one flat piece with the `garage` picture repeated `bays` times. That picture holds a garage door **and** a front door. It suits a San Francisco front 7.6 m wide if used once; it is used two or three times there, and on every length of wall.

## Where to start

1. Cut the ground floor into pieces along its length, as the bay windows already are: a door, a garage or none, and wall with windows for the rest.
2. Choose once for a building, on its longest street side. The other sides get windows.
3. Large buildings get an entrance and windows.
4. New York already swaps the garage picture for the upper floors' one: the place to work is the same line.
5. Whether garages face the street at all is the city's own fact ([BUG-24](bug-24-san-francisco-houses-in-saskatoon.md)).

Watch the count of materials: use the pictures the tile already has, so that no draw is added.

## Done when

- No building has more than one front door for each 7 m of front, and no home more than two garage doors (test, both packs).
- No large building has a garage picture unless a record says so.
- Draw calls no higher, triangles no more than 2% higher, on the four fixed scenes.

## Not tested

No fix has been tried. The 7 m is a first guess from San Francisco's common lot, 25 feet wide.
