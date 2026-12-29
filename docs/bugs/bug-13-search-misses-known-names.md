# BUG-13: The place search misses names the game itself uses

Status: **fixed 2026-12-28**, see [Fixed](#fixed). Before: found by playtest 2026-12-27 ([critique](../critiques/cycle-3-design-and-feel.md)), not reported by the player. Severity: low to medium. Owner: `gameplay-engineer` agent for `src/route/search.ts`; the `geospatial-engineer` agent if the pack must carry more names.

## What happens

Typed into "To" in the planner, San Francisco, with the first four results read:

| Typed | Found | Expected |
|---|---|---|
| ocean beach | Ocean Beach Cafe, and a streetcar stop | Ocean Beach. The game's own message says the map covers "the Mission to Ocean Beach" |
| the wiggle | Nothing, and that message | The Wiggle: the ride on the title screen |
| wiggle | Wiggle Bike Mural | The ride first, then the mural |
| dolores park | A church, a public toilet, a cafe, another toilet | Mission Dolores Park first. It is in the pack, and found by its full name |
| market st | Four streetcar stops on Market Street | Market Street |
| gg park | Nothing | Golden Gate Park, or at least no harm |

Working well: "panhandle", "golden gate park", "painted ladies", "twin peaks", "castro", "cafe", "market and castro", "haight and ashbury", "18th". "zoo" and "caltrain" are off the map and the message says so.

## To reproduce

`npm run build`, `npm run preview`, open the address, press "Plan a route", and type each into "To".

## Why

Read in `src/route/search.ts` and the pack, not traced step by step:

- Only areas of kind `park` are added from the pack's areas. Ocean Beach is there as kind `beach`.
- A place whose name starts with the typed words ranks above one that ends with them, so "Dolores Park Cafe" beats "Mission Dolores Park".
- Streetcar stops named after their crossing come before the street they are on.
- The suggested rides have no entry.

## Done when

- Every row of the table gives the expected result first. "gg park" may stay unfound if the `game-designer` agent says short forms are not worth it.
- Parks, beaches, squares and sights rank above shops, stops and toilets when both match all the typed words.
- The city's own rides can be found by name, in both cities, and choosing one opens that ride's route.
- The examples above are a test in `src/route`, so the next change to ranking cannot lose them.
- The words in `src/world/cities.ts` that say what the map covers name only things the search can find.

## Watch out

[BUG-4](bug-4-search-misses-letters.md) and [FRQ-14](../frq/frq-14-names-in-two-languages.md), for Baku, change how names are matched. This bug changes how matches are ranked and what is listed. One owner at a time for `src/route/search.ts`, and one list of test searches for both.

## Not tested

Saskatoon's search. Names with accents or apostrophes. What a player really types: these are one session's guesses.

## Fixed

Cycle 9 took the planner away. The search that a player reaches today is the box over the city from above ("Find a place or street"), and it had a finder of its own in `src/ui/skymap.ts` that used none of `src/app/search.ts`: it knew no crossing and no ride, and no name in Baku typed without its letters, so [BUG-4](bug-4-search-misses-letters.md) was back. Both are one now, `Search` in `src/app/search.ts`.

First result, on the packs of 2026-12-28, with the old finder of the city map and with the new one:

| Typed | Before | Now |
|---|---|---|
| ocean beach | Ocean Beach | Ocean Beach |
| the wiggle, wiggle | The Wiggle, a name on the map | The Wiggle, the ride: one lands where it begins, facing the way it goes |
| dolores park | Dolores Park Cafe, then a toilet | Mission Dolores Park |
| market st | Three streetcar stops | Market Street, at the block nearest to where one looks |
| gg park | Nothing | Golden Gate Park. First letters are cheap to follow, and only for what a city is known for |
| haight and ashbury | Nothing | The crossing |
| over the river (Saskatoon), over the East River (New York) | Nothing | The city's ride |
| icerisheher, qiz qalasi, nizami st (Baku) | Nothing | The Old City, the Maiden Tower, Nizami küçəsi |

- **Order:** the city's rides, the names seen from above, parks, beaches, squares and sights, streets, gardens and art, then shops, crossings, stops and toilets. A name typed in full goes first. "cafe" or "library" alone lists cafes or libraries.
- **Rides:** choosing one flies to its beginning. There is no route to open any more, and no line to follow.
- **Nothing found** says what the map covers. Those words, in `src/world/cities.ts`, name only what the search finds; "downtown" is gone from San Francisco's. Words nobody reads since cycle 9 (taglines, the sidewalk law, room for doors) are out of that file.
- **Tests:** `tests/search.test.ts`, 76 searches over the four cities, and for each city: rides, the words of the map, parks before shops, and streets that land on their street.
- **Start-up:** the lists are made when the box is first used and not while the city loads. The part made at the start took 135 ms for San Francisco and 37 ms for New York, in Node on a busy laptop, and now takes nothing.

Not tested: spelling mistakes, Cyrillic, what a player really types. Named streets closed to cars are found in Baku only; the other packs hold none.
