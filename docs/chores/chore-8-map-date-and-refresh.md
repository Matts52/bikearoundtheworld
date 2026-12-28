# CHORE-8: The map's date: pin it, say it, refresh it

Status: **done** but for the next look, whose dates are below, 2026-12-28. Opened 2026-12-27. Stages B and D of [the Baku lifecycle](../cycles/baku-lifecycle.md). Owner: the `geospatial-engineer` agent; the `game-director` agent owns the dates to watch.

## Why

Almost everything in Baku comes from one map, and the city is changing under it. The transport agency reported 47 km of bikeways in December 2025 and 67.8 km in October 2026, extended Vaqif Avenue on 22 December, and is closing more central streets to cars ([research 7](../research/07-baku-data.md), [FRQ-10](../frq/frq-10-baku.md)). A pack is a photograph. It should say when it was taken, and be taken again.

## Scope

1. **Pin.** The download already records when each file was taken. Add the days not to take it: FRQ-10 warns of race weeks, when streets are closed and may be mapped as closed. The next Grand Prix is 24 to 26 September 2027.
2. **Say.** Wherever Baku shows a fact from the map, its date is there, as in the other cities. The title screen says how old the map is.
3. **Refresh.** A script that downloads again into a folder of its own and reports what changed against the pinned files: bikeway length by kind, signals, signs, streets closed to cars, names. It builds nothing.
4. **Decide.** A refresh that changes a bikeway or a direction is a small cycle of its own, with a fidelity check of the changed streets.

## To watch

The next dates are a proposal by the `geospatial-engineer` agent, 2026-12-27. The `game-director` agent decides.

| What | Why | Looked at | Next look | Why then |
|---|---|---|---|---|
| The map itself: `npm run data:changes` | Streets, bikeways, signals and signs all come from it | 2026-12-27: nothing changed in the nine hours since the pinned download | 2027-03-31, then every three months, and before a release | The agency's count grew by about 2 km a month in 2026. ASSUMED: three months is enough for the map to follow |
| The draft law for 50 km/h in towns | One number colours the map ([FRQ-13](../frq/frq-13-a-mostly-unknown-city.md)) | 2026-12-27: on the proposed agenda for 28 December, first reading; not passed ([research 7](../research/07-baku-data.md)) | 2026-12-30, then 2027-06-15 | After the first reading, then two weeks before the draft would start, on 1 July 2027 |
| The transport agency's bikeway announcements | New lanes the map may lack | 2026-12-27, in search results only | 2027-03-31 | With the map, so that the two can be compared |
| New releases of the Copernicus heights | The ground source | 2026-12-27: release 2023_1 is the one that opened Azerbaijan | 2027-12-27 | Once a year. ASSUMED: no date for a next release was looked for. The build stops by itself if the file changes |
| The level of the Caspian | The shore moves | 2026-12-26, in FRQ-10: near -29 m, a record low | 2027-12-27 | Once a year. Our shore line comes from the map, so a new shore shows in the map first |
| Grand Prix dates | Days not to download | 2026-12-26, in FRQ-10 | 2027-09-01, then 2027-10-01 | Before the window of 17 to 27 September 2027, in case the race moved. Then to add the 2028 dates to `CLOSED` in `pipeline/baku.ts`: without them nothing stops a download in that race week |

`data:changes` does not compare places, parks, the shore or the heights.

## Done when

- A download inside a listed window stops with a message, unless forced.
- The difference report has been run once against a second download, and its output is in the cycle record.
- The table above has a next date, and the backlog has the item.

## Watch out

- The pack must stay repeatable: a refresh makes new pinned files, it never changes a build that already exists.
- The agency counts the whole city, we count an area. Compare the trend, not the number.
