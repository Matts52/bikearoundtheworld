# CHORE-8: The map's date: pin it, say it, refresh it

Status: open, 2026-12-27. Stages B and D of [the Baku lifecycle](../cycles/baku-lifecycle.md). Owner: the `geospatial-engineer` agent; the `game-director` agent owns the dates to watch.

## Why

Almost everything in Baku comes from one map, and the city is changing under it. The transport agency reported 47 km of bikeways in December 2025 and 67.8 km in October 2026, extended Vaqif Avenue on 22 December, and is closing more central streets to cars ([research 7](../research/07-baku-data.md), [FRQ-10](../frq/frq-10-baku.md)). A pack is a photograph. It should say when it was taken, and be taken again.

## Scope

1. **Pin.** The download already records when each file was taken. Add the days not to take it: FRQ-10 warns of race weeks, when streets are closed and may be mapped as closed. The next Grand Prix is 24 to 26 September 2027.
2. **Say.** Wherever Baku shows a fact from the map, its date is there, as in the other cities. The title screen says how old the map is.
3. **Refresh.** A script that downloads again into a folder of its own and reports what changed against the pinned files: bikeway length by kind, signals, signs, streets closed to cars, names. It builds nothing.
4. **Decide.** A refresh that changes a bikeway or a direction is a small cycle of its own, with a fidelity check of the changed streets.

## To watch

| What | Why | Looked at |
|---|---|---|
| The draft law for 50 km/h in towns | One number colours the map ([FRQ-13](../frq/frq-13-a-mostly-unknown-city.md)) | 2026-12-26, in FRQ-10: a draft of 17 December. Not looked at again |
| The transport agency's bikeway announcements | New lanes the map may lack | 2026-12-27, in search results only |
| New releases of the Copernicus heights | The ground source | 2026-12-27: release 2023_1 is the one that opened Azerbaijan |
| The level of the Caspian | The shore moves | 2026-12-26, in FRQ-10: near -29 m, a record low |
| Grand Prix dates | Days not to download | 2026-12-26, in FRQ-10 |

## Done when

- A download inside a listed window stops with a message, unless forced.
- The difference report has been run once against a second download, and its output is in the cycle record.
- The table above has a next date, and the backlog has the item.

## Watch out

- The pack must stay repeatable: a refresh makes new pinned files, it never changes a build that already exists.
- The agency counts the whole city, we count an area. Compare the trend, not the number.
