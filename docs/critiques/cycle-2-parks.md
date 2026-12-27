# Critique, cycle 2, parks

Build judged: branch `frq8-park-graphics-791c9118` before it was committed, pack `f1f076f89536`, seed 1, Apple M1 Pro, Chrome, WebGPU. 2026-12-26. No human played.

Three critics who had not built it, working apart: `playtester` (pictures only, names hidden), `code-reviewer`, `fidelity-auditor`. Skipped: `cycling-safety-expert`, as routes, scores and advice did not change; `qa-engineer`, `rendering-engineer` and `release-critic`, to keep the cycle small. So speed was measured by the builder, there are no scores and no independent gate.

## The blind test

Eleven pictures of seven parks, without labels, map or answers. The critic chose from twelve named parks, five of them not shown. **All eleven were right.** The confidence is less even:

| Park | Confidence | What gave it away |
|---|---|---|
| Panhandle, Buena Vista, Corona Heights, Dolores Park | high in at least one picture | the park itself |
| Alamo Square | medium | cypresses and rising lawn; one picture also had a street sign we failed to hide |
| Duboce Park | low to medium from the park alone | streetcar tracks, and houses that stand on the grass |
| Patricia's Green | medium to high | benches and paths, but mostly the streets round it |

## Findings

| Severity | Finding | Found by | Outcome |
|---|---|---|---|
| Major | Six trees on service roads in Buena Vista and one on a footway. The test could not see it: it used the same code that had placed them | code | fixed; a new test uses the raw map |
| Major | Seven lamp poles at the Dolores courts planted as trees | fidelity | fixed |
| Major | A garden on a building, and flagpoles on roofs, put at street level | fidelity | fixed |
| Major | The 15 columns of the Pink Triangle Memorial missing | fidelity | fixed, tested |
| Major | Sources did not support several mixes of trees, and Corona Heights had none | both | fixed: each mix now says what its source supports, and that the rest is our guess |
| Major | Walls and benches on sidewalks; slides reaching over walks | code | fixed |
| Major | Walks with no known surface drawn as paved | both | fixed: `unknown`, with a look of its own |
| Major | Trees the map calls broadleaved drawn as palms; no tall broadleaf in the Panhandle | fidelity | fixed |
| Major | Corona Heights: loose round boulders where the hill has a layered crag | playtester, fidelity | improved; the critic has not looked again |
| Minor | The match with mapped trees could be luck | code | fixed: one to one, and compared with chance |
| Minor | Squares the survey missed counted as bare ground; far trees too close | code | fixed |
| Minor | Heights of fences and walls are assumed, and the player was not told | both | fixed: said on the start screen |
| Minor | Street trees with one pink lump | playtester | fixed by FRQ-5 |
| Minor | Blank walls round Duboce Park; hard bends in the Panhandle path; clean ground in Buena Vista; no dome or artwork on Patricia's Green; McKinley too small, on square steps; earth steps drawn as stone; hill edges taken for bushes | playtester, fidelity | backlog |

## How often it was wrong

Before the fixes, against the raw map and public aerial pictures of May 2024: **5 of 22 trees and bushes wrong, 1 unsettled**; 2 of 10 pieces of furniture; none of 6 courts, 6 fences and walls, or 8 walks in the wrong place; 3 of 8 walk surfaces wrong. The samples are small. Three of the five wrong trees were single poles or bumps. The sample was not drawn again after the fixes.

**Decision:** the builder's, not a gate's: no blocker was found and the major findings were acted on, so it goes to Matt as a pull request.
