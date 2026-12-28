# Cycle 8: Baku, stage D, release

Goal: the merged build is judged by people who did not make it, and Baku goes on the title screen with a way to keep it true.

Stage D of [the Baku lifecycle](baku-lifecycle.md). 2026-12-27 and 28.

## Changed from the plan

Matt, 2026-12-28: "it does not need to be perfect, a pr that is up with marked bugs, chores, frq's is better than perpetually looping". So there was no third critique round, and the `release-critic` agent did not score the build. What the second round found and was not mended is written down as bugs. Matt decides by merging or not.

## The critics on [round 2](../critiques/baku-round-2.md)

| Critic | Would ship Baku, marked as not checked on the street |
|---|---|
| Code | No, until recorded rides stop freezing the page. Mended and tested since, not looked at again by the critic |
| Safety | No, until three findings on crossings from a street are mended. The blocker was mended and tested, the other two in part ([BUG-36](../bugs/bug-36-crossing-from-a-street-in-baku.md)). The critic has not looked again |
| Fidelity | Yes, the mark must stay |
| Bug hunt | Yes, if somebody else has checked pushing across at lights, saves and the shipped cities |
| Playtest | Yes: two rides without a collision or a dead end. The climb to the Flame Towers was not reached |

## The checklist of [CHORE-12](../chores/chore-12-release-checklist.md)

| | Box | |
|---|---|---|
| yes | The same commands build every city | Baku was built twice with the same bytes, `86f7dfcef831`. Not tried from an empty folder for all four at once |
| yes | The other packs are byte for byte main's | 1,182 files of San Francisco, Saskatoon and New York |
| yes | All tests, types and layers | 475 tests, none failed |
| yes | Fidelity check by someone else | 1 of 80 facts wrong, 78 unverified, 1 right |
| **no** | The safety review passed scores and words | Scores yes, words not everywhere: [BUG-36](../bugs/bug-36-crossing-from-a-street-in-baku.md) |
| yes | No fact is called a city record; unknowns are counted; every grade is an estimate | Fidelity critic, on 535 blocks |
| yes | 28 May to the Old City, ridden end to end | By a program |
| part | Menus and pictures | `play:menus` in parts: hiding a city, changing city, old saves, San Francisco at 1280x720, Baku at 1280x720 and 390x780. The other sizes were looked at before the last changes. No `--tour` of all four cities |
| part | Speed | Measured against main on a busy machine; `perf:tiles` was not run ([round 2](../critiques/baku-round-2.md#speed)) |
| yes | The WebGL 2 fallback in Baku | One slow run of three |
| part | Saves | A test opens older saves. The bug hunt did not get to a save made on main |
| yes | Every critic was someone other than the builder | |
| **no** | **Matt rode Baku for ten minutes** | Not yet. The PR has a five-minute script |
| **no** | No blocker is open | The two blockers of round 2 were mended and have tests. No critic has confirmed it |
| yes | Credits and licences | Article 7 of the Copernicus licence is Matt's to accept, by merging ([ADR 0004](../adr/0004-cities-without-official-records.md)) |
| yes | The map's date on screen, and a date for the next look | [CHORE-8](../chores/chore-8-map-date-and-refresh.md) |
| yes | Baku is on the title screen, and one change hides it again | `hidden: true` in `src/world/cities.ts`; `tests/hidden-city.test.ts` tries it on another city |

## Left open

[BUG-35](../bugs/bug-35-bikeway-shares-green-with-crossed-cars.md) in the other three cities, [BUG-36 to BUG-41](../bugs/README.md) in Baku, [CHORE-3](../chores/chore-3-letters-from-the-player.md) (letters drafted, none sent), [CHORE-10](../chores/chore-10-errors-back-to-the-map.md) (errors to send to the map), and 56 to 78 of [the backlog](../backlog.md).

Not tested: anything on the street in Baku, a real gamepad, a phone, a screen reader, a real recorded ride, a slower laptop.
