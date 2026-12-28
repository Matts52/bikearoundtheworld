# BUG-34: A stop in mid-block, or an imported ride, tells of the next crossing far too early

Status: closed: no route directions since [cycle 9](../cycles/cycle-9-photoreal.md). Before: fixed 2026-12-27 in every city, not yet ridden by the player. Found 2026-12-27 in a check of the game in the [Baku lifecycle](../cycles/baku-lifecycle.md) (`artifacts/qa1/t13.ts` and `t14.ts`), and present on `main` as well. Severity: medium. The words are true, but of a place that can be more than 100 m further on, and they come twice. Owner: the `geospatial-engineer` agent, who has `src/route` in this lifecycle.

## What happened

Put a stop in the middle of a block, or open a ride from a file. At the stop, the note names the crossing at the end of the block: "Crossing Clarence Avenue North, 4 lanes at 50 km/h, where a signal works by button." The rider has nothing to cross there. The same note comes again at the junction.

A ride read from a file is cut every 200 m or so and wherever the rider turned round, so it had many such notes. Each cut was also counted as a wait at the junction ahead, so the time shown was too long.

Forty rides a city, `artifacts/route/s5/count34.ts`, before and after:

| City | False notes at one stop a ride | False notes in rides read from files | Seconds too many, for each file |
|---|--:|--:|--:|
| San Francisco | 1 | 10 | 74 |
| Saskatoon | 2 | 9 | 7 |
| New York | 0 | 8 | 92 |
| Baku | 12 | 98 | 27 |
| All four, after | 0 | 0 | 0 |

Baku has the most because nobody knows who must stop at most of its junctions, and each of those has a note.

## Why

In `src/route/router.ts`, a route is a list of pieces of street. A stop cuts one street into two pieces, both on the same street. The code took the end of every piece but the last for the end of the street, and so for a junction.

## What changed

A piece now passes a junction only if it reaches the end of its street and the next piece is another street. Notes, counts of junctions and waits all ask that one question.

Planned rides without stops between their ends are the same as before in San Francisco, Saskatoon and New York: words, line, length and time, on 59 random trips a city, each planned as lower stress, direct and shortest. A ride with stops between can be shorter in time. The suggested ride in San Francisco and the one in New York are 10 s shorter each, with the same words.

## What checks it

`tests/stops.test.ts`, in every city: a stop put in mid-block on 25 rides, and the same rides read back from their files, tell of the same crossings at the same places as without. It fails in all four cities with the old code.
