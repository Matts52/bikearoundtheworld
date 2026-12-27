# Critique, Baku, round 1 (unfinished)

Build: commit fbd39f4, Baku pack 97b1e923bdf6, 2026-12-27. Critics back: `cycling-safety-expert`, `code-reviewer`. Still out: `fidelity-auditor`. Not started: `playtester`, `qa-engineer`, `performance-engineer` (needs a quiet machine). No human verdict is recorded. **Decision so far: not ready.**

"Written" means an agent changed the code in the working tree. It is not committed, and the main session has not tested it.

## Safety

| Severity | Finding | Outcome |
|---|---|---|
| Blocker | Station to Old City, Fikrət Əmirov into 28 May: "Turn right" while the line sweeps over four lanes; the note to cross never shows (shared key) | written |
| High | Neftçilər from the sea, then left: three lanes said, six crossed | written |
| High | A path crossing one road alone: the rider must give way (Article 46, III), the game said priority to the right | written |
| High | Exported file leaves out "Not checked on the street" | written |
| High | 100 of 130 push steps have no waypoint in the file | written |
| Medium | Hard streets get a waypoint named "Busy", in every city | written |
| Medium | 7.7 notes per km, mostly repeats; 18% come after their place | written: none late, 161 words per km from 231, still 7.2 notes |
| Medium | The suggested ride's card sounds like a guarantee | written |
| Medium | U-turn on a main road with uncounted lanes lacks the push wording | written |
| Low | Living streets without a limit score up to Hard; "1 lanes"; three bikeways without a crossing score | last two written |

Cost of the first two: up to 5 pushes in a ride, from 3. The critic has not seen the result yet. To judge: 60 km/h is read in the 35 mph row; the 40 row would raise some scores.

## Code

| Severity | Finding | Outcome |
|---|---|---|
| High | `router.ts` 329: a track with no street near throws "Reduce of empty array", in every city. Return null when `chain` is empty | open |
| Medium | Baku's one mapped bridge (edge 535, way 702044119) follows the ground below: a 50% slope under the wheel. Straight deck, grade unknown | open |
| Medium | BUG-9 is only partly fixed: there-and-back rides and laps still come back short (15 of 64 in San Francisco, 14 of 72, 4 of 16). Report track against route length; test such a ride | open |
| Medium | Matching a long file freezes the page: 2 to 11 s for 50 km, was under 0.5 s | open |
| Low | No test where signs are drawn (BUG-5) or for the park card (BUG-8) | open |
| Low | Roundabouts found by shape and by the pack's field: keep one. Walls tied to outline piece numbers. ADR 0004 lines 98 to 100 out of date. `isSea` twice, `VEHICLE_KINDS` unused | open |

Also open: on one Baku trip "Shortest" is longer than "Lower stress"; at 390 px the credit covers the speed card; a note lost in Saskatoon to the same key.

Held up: 15 of 15 hand scores at the top of the range; San Francisco's and Saskatoon's packs, scores, routes and seeded runs identical; 450 Baku routes, none against the rules; packs rebuild byte for byte.
