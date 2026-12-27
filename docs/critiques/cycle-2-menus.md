# Critique, cycle 2, menus

Build: commit `4869f21`, pack `3813cb75085b`, Chrome without a window. Critics: code review and playtest, neither of whom built it. Skipped: fidelity and performance (no change to the city or its drawing), safety and QA (**wording on the route cards did change, and only the code reviewer looked at it**). No release gate and no scores: this cycle changed menus only. No human played.

No blockers. "Fixed" means changed by the builder and covered by `npm run play:menus` or a test, unless it says otherwise. The critics have not looked again.

| Severity | Finding | Found by | Outcome |
|---|---|---|---|
| Major | Route cards no longer said that facts are missing: 24 of 117 lower-stress routes gave no hint | Code | Fixed: on the card itself |
| Major | Escape just after "End ride" opened Pause over the title, and "Keep riding" then began a ride that was not kept. Older than this cycle | Code | Fixed |
| Major | Typed text vanished on Tab or a click elsewhere | Playtest | Fixed: the best match is taken |
| Major | "Panhandle" could not be found, and nothing said the map is only part of the city | Playtest | Fixed |
| Minor | "Ride again: The Wiggle" could lead to another route after a change during the ride | Code | Fixed; not covered by a test |
| Minor | After a delete the next press started another route | Code | Fixed: Undo has the focus |
| Minor | A new ride opened the map on the last ride's edits; an old message stayed | Code | Fixed; not covered by a test |
| Minor | Escape with no match closed the planner; Enter in an empty box chose a place | Code | Fixed |
| Minor | New ends by name kept the old stops; clicking A or B lost its name | Code | Fixed; not covered by a test |
| Minor | Arrow keys did nothing between buttons; focus did not come back after Settings | Playtest | Fixed |
| Minor | Comfort settings were last, out of view | Playtest | Moved up |
| Minor | A changed key was taken from another action in silence | Playtest | Fixed: it says so; not covered by a test |
| Minor | At 600 by 800 the sheet scrolls past the chosen card, and a street's card can cover From | Playtest | Backlog |
| Minor | Arrival's buttons take several rows; "at least" and "by what is known" are hard to follow | Playtest | Backlog |

**Better than before?** The playtester: yes, for traffic at once, a clear pause screen, kept routes, typing places and narrow windows. Only a person can say whether it feels better.
