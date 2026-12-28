# BUG-8: The "Found" note wears the search list's style

Status: closed: that screen is gone since [cycle 9](../cycles/cycle-9-photoreal.md). Before: open, found by playtest 2026-12-27 ([critique](../critiques/cycle-3-design-and-feel.md)), not reported by the player. Severity: low to fix, but it spoils the one reward the game gives for exploring. Owner: `gameplay-engineer` agent.

## What happens

Ride past a place for the first time. The note "Found: Wiggle Bike Mural" appears at the bottom, drawn unlike every other note: smaller, white, with a thin grey outline, tight padding and no coloured edge. The other notes are larger cards with a thick edge in the colour of their kind.

**Expected:** the note for finding a place looks at least as good as a warning does. It has a green edge in the style sheet, which never shows.

## To reproduce

1. `npm run build`, `npm run preview`, open the address, press "Ride the Wiggle".
2. Hold W for ten seconds. The mural is on the left.
3. Compare with the note "Steepest climb: 9%" at the start of the same ride.

Picture 5 in [the first-minutes sheet](../critiques/pictures/cycle-3-design-first-minutes.jpg). Seen in every run that found a place, in both cities.

## Why

Two things share one class name.

- `src/ui/hud.ts` line 52 gives each note the class of its kind: `div.note.card.found`.
- `src/ui/style.css` line 92 styles `.found` for the list of search results (`ul.found` in `src/ui/placebox.ts`): margin, padding, border, white ground, a largest height and scrolling.

The second rule comes later in the file and wins over `.card` and `.note` for everything except the left edge's colour, which the border it sets then replaces.

## Why no check caught it

`npm run play:menus` checks that nothing is cut off or covered. No check looks at how a note is drawn, and the pictures of the tour are taken where no place is being found.

## Done when

- The search list's rule cannot match a note: name it by its element or give it its own class (`ul.found`, or `.results`).
- A "Found" note has the same size, padding and shadow as a "teach" note, with the green edge.
- Two classes in `src/ui/style.css` no longer mean different things in different places. [CHORE-13](../chores/chore-13-checks-for-design.md) asks for a check.
- `npm run play:menus` still passes, and the planner's result list looks as it did.

## Not tested

Whether other kinds are hit by the same clash. `info`, `teach` and `watch` were looked at and are not.
