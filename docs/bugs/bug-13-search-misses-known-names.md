# BUG-13: The place search misses names the game itself uses

Status: open, found by playtest 2026-12-27 ([critique](../critiques/cycle-3-design-and-feel.md)), not reported by the player. Severity: low to medium. Owner: `gameplay-engineer` agent for `src/route/search.ts`; the `geospatial-engineer` agent if the pack must carry more names.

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
