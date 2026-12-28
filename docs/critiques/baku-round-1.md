# Critique, Baku, round 1 (unfinished)

Build: commit fbd39f4, Baku pack 97b1e923bdf6, 2026-12-27. Critics back: `cycling-safety-expert`, `code-reviewer`, `fidelity-auditor`, `playtester`, `qa-engineer`. Not started: `performance-engineer` (needs a quiet machine). No human verdict is recorded. **Decision so far: not ready.**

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
| High | İstiqlaliyyət, on the way down from the Flame Towers: 449 m on a Hard street, 6 m from a bikeway of 535 m with no point to join | closed in 161d016, judged again by the critic: 47 m are left |
| Medium | One U-turn on that way is told as three steps | closed in 161d016, judged again by the critic |
| Medium | 22 of 61 pushed turns say "push across" where the map shows no crossing near | closed in 161d016, judged again by the critic |
| Medium | Notes: about 7.5 per km can be 4.4 without hiding what matters | closed in 161d016, judged again by the critic: 4.4 per km |
| Low | "Away from a junction" where one is 20 m off; 20 of 1,035 crossings at the start never told; living streets | the first two closed in 161d016; living streets open |

**Third look, commit 161d016**, 160 rides, 40 of them new. No blocker. The "none late" of the second look was counted from 0 m, and a ride starts at 2 m: notes on the first street were never told. Fixed in 161d016. New:

| Severity | Finding | Outcome |
|---|---|---|
| High | Left forks off wide streets where cars go on to the rider's right, with no push: 50 on 160 rides, 14 of them told "Continue" | built by the critic's rule: 182 places on the present pack, 2 of them not told because the ride starts 3 m before; to be judged again |
| Medium | A level is not told again after more than 100 m of another: about 160 times | open |
| Medium | Never told: 9 notes on car doors, 4 on a bikeway on the left, 2 on a steep way down, 1 on which way a bikeway runs | open |
| Medium | Three Hard stretches of 214, 271 and 260 m beside a cycleway | 271 and 214 m solved in pack 0d81ebb2e4b6; 260 m waits for a push from one bikeway to another |

**A correction to 714d570.** Its message says the 26 joins were made only where the map shows a crossing or a lowered kerb. Checked again: 9 have a crossing over the street, 15 only one over a driveway (2 of these also a lowered kerb), and 2 had nothing on the way itself and are withdrawn. Pack 0d81ebb2e4b6 says for each of its 82 joins what the map shows.

Ruled after the third look: living streets keep their range (Easy would turn unknown into calm); pushes up to 200 m apart become one walk where that costs at most 30 seconds.

Ruled acceptable: 71 m and 147 m beside a bikeway, where the map shows no link.

## Code

| Severity | Finding | Outcome |
|---|---|---|
| High | `router.ts` 329: a track with no street near throws "Reduce of empty array", in every city. Return null when `chain` is empty | fixed in 714d570, to be judged again |
| Medium | Baku's one mapped bridge (edge 535, way 702044119) follows the ground below: a 50% slope under the wheel. Straight deck, grade unknown | fixed in 714d570, to be judged again |
| Medium | BUG-33 is only partly fixed: there-and-back rides and laps still come back short (15 of 64 in San Francisco, 14 of 72, 4 of 16). Report track against route length; test such a ride | fixed in 714d570: 0 of 291 off with the critic's scripts, was 69; no real recorded ride tried |
| Medium | Matching a long file freezes the page: 2 to 11 s for 50 km, was under 0.5 s | fixed in 714d570: 0.1 to 0.3 s for 50 km |
| Low | No test where signs are drawn (BUG-5) or for the park card (BUG-32) | fixed in 714d570, to be judged again |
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

## Playing it

Build c7a8874, by the `playtester` agent: a script pressed the keys and followed the blue line. **No human played.** How easy it is to steer, how smooth it is and whether it is fun cannot be told from this. One ride ran on unattended through a lost connection; its messages from then are not counted.

Best moments: round the Old City wall to the gate, and the Flame Towers filling the sky. A city of its own at the wall, towers, arcades and signs; not among the repeated beige blocks.

| Severity | Finding | Outcome |
|---|---|---|
| High | "Get off and push" cannot be done: no control, the rider stays seated, riding the turn goes unnoticed | open |
| High | A rider can go over 100 m out on the Caspian without a word | open |
| High | 28 May to the Old City, first crossing: the line cuts a sidewalk corner into a parked van, about 90 words on screen; with larger text the notes cover the rider | the line goes straight over since; the words on screen open |
| High | The lower-stress route ends with 370 m on six-lane Neftçilər (Hard) beside a Calm path, and nothing says why | the route is right: the Calm path is across six lanes and the map shows no crossing at its end. The sentence that says so waits for the merge |
| Medium | Əziz Əliyev: "Calm, painted bikeway" on the card, "street for walking" in a note | open |
| Medium | An imported route loses its warnings and names | open |
| Medium | Some places have no English; "old city" and "maiden tower" find hotels first; "train station" finds nothing | open |
| Medium | The seafront hardly shows the sea: looked at again after the quay was drawn, the water is 157 m from the path of the suggested ride | decided, to build after the merge: start by the ferry terminal (49.85797, 40.37290), 2,230 m, all Calm, the first 186 m within 40 m of the water, which is a harbour basin and not the open sea. "Bike path along the sea", "Start by the Caspian" and "The sea and the Old City" claim too much and change with it |
| Medium | A grey veil at a red light near the towers. Every city, on main too: the camera ends up inside a van that waits behind and fades to half only | a fix is staged, for after the merge |
| Medium | The place to find is behind you | open |
| **Blocker**, by the safety critic; medium at first | Bülbül crossing: hit by a car on green, once in five. The cause is the light and not the driver: a bikeway beside a street takes that street's green, and the line crosses in front of cars with the same green | open. Ruling: go only while the crossed cars are held, say so, and draw no bicycle light the map does not have. Counted: 30 such ways in Baku, on 50 of 160 rides. The rule covers 17; at the other 13 the cars are never all held at once, so the line has to move. **San Francisco has 59 and Saskatoon 38**, not changed here |
| Low | "You have arrived" from 280 m; Escape closes the whole map | open |

## Hunting for bugs

Code of 714d570, Baku pack 61583c564a01, by the `qa-engineer` agent, in the running game.

| Severity | Finding | Outcome |
|---|---|---|
| High | Both arches of Qoşa Qala and the single north gate look open and stop the rider, where the suggested ride says to push through | open |
| Medium | The Old City's west and south walls, the pillars of three gates and the quay's railing let a rider through, into the sea too | open |
| Medium | Every city, on main too: a stop in mid-block or an imported ride announces the next crossing far too early: 107 false notes in 40 imported Baku rides | open |
| Low | Vehicles overlap near 49.8600, 40.3746; file messages: a file cut off says "Matched"; notes that begin in lower case | open |

Not met then: gradients shown at 10 blocks and not 20 (FRQ-10; 20 are in [the heights record](../research/07-baku-heights.md) since); where Lower stress and Direct are the same, nothing says why (FRQ-13); Matt has not ridden (FRQ-11). Many criteria could not be told: its table is in the agent's report, not here.

Held up: no trace of Baku in the other cities, broken and foreign files and saves, reloading and changing city in mid-ride, the park bridge, the map's edge on three sides, no "safe", "undefined" or "NaN" on screen.

Not tested: 30 minutes of riding (memory rose from 37 to 63 MB in 46 simulated minutes, cause unknown), the east edge, piers, other browsers, a real gamepad.

**Round 1 is complete but for the speed test.** Main has moved by 34 commits, so what is open here is built after the merge.
