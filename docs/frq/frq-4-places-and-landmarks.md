# FRQ-4: Places and landmarks

Status: done in [cycle 2, places](../cycles/cycle-2-places.md), 2026-12-26, not yet judged by an independent critic. Requirements: CITY-1, EXPL-1.

## Request

Show places and landmarks, perhaps from Google Places or something else that makes sense.

## Today

Before the work, as first requested:

- The pack holds 78 named places: 25 transit stops, 23 parks, and 30 sights and artworks. The 53 that are not stops can be "found" by riding near them, and "Wander" points to the nearest one not found yet.
- There are no cafes, shops, schools or libraries, and you cannot search: a route starts by clicking a street.
- **Nothing marks a place in the street.** On Steiner Street the game says "Found: Painted Ladies" in front of ordinary invented houses, so the best-known view in the area is a line of text.

## Where the data should come from

**Recommendation: OpenStreetMap first. Not Google Places.**

| Source | Fits? | Why |
|---|---|---|
| **OpenStreetMap** | Yes, start here | Already a source. The pilot area has **1,241** named shops, sights, amenities and leisure places (counted 2026-12-26). `pipeline/download.ts` asks only for parks, sights and stops, so the rest must be added to its query |
| [Overture Places](https://docs.overturemaps.org/guides/places) | Possible later | Open licences (CDLA Permissive 2.0, some records Apache 2.0) and no OpenStreetMap data inside. Quality here not checked |
| Google Places | No | [Its policy](https://developers.google.com/maps/documentation/places/web-service/policies) forbids storing content, with few exceptions such as place IDs, and its results may be shown on a map only if it is Google's |

Google would also break three decisions of ours: packs work offline, nothing needs a paid service, and no Google content is used ([ADR 0002](../adr/0002-data-and-licences.md)). A link that opens a place in the player's own map app might be a harmless extra; check the terms first.

## Scope

1. **More places** in the pack: food and drink, shops, schools, libraries, bike shops, bike parking, water, toilets and landmarks. Each keeps its source and date. The `add-map-layer` skill covers the steps.
2. **Search.** Type a name to set a start or an end. Show kinds of place on the map, with switches.
3. **See them in the street.** Names on shop fronts, which exist but are blank, and markers for landmarks from a distance.
4. **Recognisable landmarks.** A short list with shapes of their own, starting with the Painted Ladies, then Mission Dolores and the Castro Theatre, modelled from sources we may use.
5. **Worth finding.** One or two lines on why a place matters, written by us or from a source whose licence allows it.

## Watch out

- **Finding would lose its meaning with 1,200 places.** Keep it for a chosen list; shops are for search and signs.
- Found places are saved by name alone, so two branches of one shop would count as one. Save something that tells them apart, and keep what was already found.
- A place needs a street the rider can reach: see the seven that fail today in [FRQ-2](frq-2-richer-san-francisco.md).
- Shops close and move. Show the date of the record and do not claim a place is open.
- Show few labels while riding and more on the map. Use names as text, not brand logos.
- If Overture is added, decide which source owns which kind of place, so that one source for each property still holds.

## Done when

- A player can type the name of a cafe, get a route to it, and see its name on arrival.
- The Painted Ladies can be recognised in a picture without a label.
- Every place shows its source and date, and map credits are still on every screen that needs them.
- 20 places chosen at random are checked, with the error rate written down.

## Questions for the player

- Which kinds matter most to you: places to stop, sights, or useful things such as bike parking?
