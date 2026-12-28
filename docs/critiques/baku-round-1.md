# Critique, Baku, round 1 (unfinished)

Build: commit fbd39f4, Baku pack 97b1e923bdf6, 2026-12-27. Critics back: `cycling-safety-expert`, `code-reviewer`, `fidelity-auditor`. Not started: `playtester`, `qa-engineer`, `performance-engineer` (needs a quiet machine). No human verdict is recorded. **Decision so far: not ready.**

"Fixed" means committed with a test, and not yet judged again by the critic who found it.

## Safety

| Severity | Finding | Outcome |
|---|---|---|
| Blocker | Station to Old City, Fikrət Əmirov into 28 May: "Turn right" while the line sweeps over four lanes; the note to cross never shows (shared key) | closed: judged again by the critic on 120 rides |
| High | Neftçilər from the sea, then left: three lanes said, six crossed | closed: judged again by the critic on 120 rides |
| High | A path crossing one road alone: the rider must give way (Article 46, III), the game said priority to the right | closed: judged again by the critic on 120 rides |
| High | Exported file leaves out "Not checked on the street" | closed: judged again by the critic on 120 rides |
| High | 100 of 130 push steps have no waypoint in the file | closed: judged again by the critic on 120 rides |
| Medium | Hard streets get a waypoint named "Busy", in every city | closed: judged again by the critic on 120 rides |
| Medium | 7.7 notes per km, mostly repeats; 18% come after their place | fixed: none late, 161 words per km from 231, still 7.2 notes |
| Medium | The suggested ride's card sounds like a guarantee | closed: judged again by the critic on 120 rides |
| Medium | U-turn on a main road with uncounted lanes lacks the push wording | closed: judged again by the critic on 120 rides |
| Low | Living streets without a limit score up to Hard; "1 lanes"; three bikeways without a crossing score | last two fixed |

Cost of the first two: up to 5 pushes in a ride, from 3. The critic has not seen the result yet. To judge: 60 km/h is read in the 35 mph row; the 40 row would raise some scores.

**Second look, commit c7a8874.** No blocker is left. The pushes are ruled the right trade (0.44 per km, at most 5 in a ride, about 13 s a ride): none is to be removed. New:

| Severity | Finding | Outcome |
|---|---|---|
| High | İstiqlaliyyət, on the way down from the Flame Towers: 449 m on a Hard street, 6 m from a bikeway of 535 m with no point to join | 26 joins added in 714d570, two of them here; whether routes use them is not checked |
| Medium | One U-turn on that way is told as three steps | open |
| Medium | 22 of 61 pushed turns say "push across" where the map shows no crossing near | open |
| Medium | Notes: about 7.5 per km can be 4.4 without hiding what matters | partly: 4.6 per km by the script; merged notes to come |
| Low | "Away from a junction" where one is 20 m off; 20 of 1,035 crossings at the start never told; living streets | open |

## Code

| Severity | Finding | Outcome |
|---|---|---|
| High | `router.ts` 329: a track with no street near throws "Reduce of empty array", in every city. Return null when `chain` is empty | fixed in 714d570, to be judged again |
| Medium | Baku's one mapped bridge (edge 535, way 702044119) follows the ground below: a 50% slope under the wheel. Straight deck, grade unknown | fixed in 714d570, to be judged again |
| Medium | BUG-9 is only partly fixed: there-and-back rides and laps still come back short (15 of 64 in San Francisco, 14 of 72, 4 of 16). Report track against route length; test such a ride | fixed in 714d570: 0 of 291 off with the critic's scripts, was 69; no real recorded ride tried |
| Medium | Matching a long file freezes the page: 2 to 11 s for 50 km, was under 0.5 s | fixed in 714d570: 0.1 to 0.3 s for 50 km |
| Low | No test where signs are drawn (BUG-5) or for the park card (BUG-8) | fixed in 714d570, to be judged again |
| Low | Roundabouts found by shape and by the pack's field: keep one. Walls tied to outline piece numbers. ADR 0004 lines 98 to 100 out of date. `isSea` twice, `VEHICLE_KINDS` unused | fixed in 714d570, to be judged again |

| Low | The message about a file that runs off the map has no test where it reaches the screen (`scout.ts` 292) | fixed in 714d570, to be judged again |

## The real city

34 places, 136 exact facts: **6 wrong (4%), 130 unverified (96%), none settled by two kinds of evidence.** Two of the six rest on photos of 2019, one on the map's own tag alone.

| Severity | Finding | Outcome |
|---|---|---|
| Critical | The park cycle bridge (edge 535) is laid through traffic at street level as "Calm, path away from traffic" | a deck above both streets since 714d570 (4.5 m of clearance is assumed), to be judged again |
| High | 5.9 km of streets say "No bike lane on the map" though a bikeway is drawn beside them: the words are wrong, the bikeway is there | fixed in 714d570, to be judged again (8.6 km by the pack) |
| High | 497 one-way pieces, 44 km: the words give more lanes than are drawn, not marked as assumed | fixed in 714d570, to be judged again |
| High | Bike tracks look like car lanes; a photo of Azərbaycan Avenue shows green, a buffer and blocks | fixed in 714d570, to be judged again; the width is judged by eye |
| Medium | The Füzuli and Mirzəağa Əliyev underpasses are left out and nothing says so | fixed in 714d570, to be judged again |
| Medium | No quay on the shore, a saw-toothed waterline, bare gardens and hill, gates as gaps | quay, railing, waterline and four gates drawn from dated photos in 714d570, one gate placed by likeness; one gap stays, no photo places it; trees wait for a source |
| Medium | Not marked as invented: building heights (31 of 1,653 mapped), walls' height and thickness, lane arrows, centre lines | fixed in 714d570, to be judged again |
| Low | 339 m of Old City paving drawn as asphalt | fixed in 714d570, to be judged again |
| To settle | Nərimanov Avenue (edge 271) 4% by us, about 15% by two sources kept out; the seafront path dips to sea level for 175 m | the block is "not known" since 714d570; the seafront is flat at -24.5 m, inferred, and the game says "about flat" there |

Hills, 10 blocks: within 1 point at 3 (AW3D30) and 6 (SRTM); inside our band at 7 and 6 of 8; none outside in both.

Held up: Flame Towers, Maiden Tower, Qoşa Qala, the photographed walls.

Also open: on one Baku trip "Shortest" is longer than "Lower stress"; at 390 px the credit covers the speed card; a note lost in Saskatoon to the same key.

Held up: 15 of 15 hand scores at the top of the range; San Francisco's and Saskatoon's packs, scores, routes and seeded runs identical; 450 Baku routes, none against the rules; packs rebuild byte for byte.
