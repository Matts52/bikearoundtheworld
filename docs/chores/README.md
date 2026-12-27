# Chores

Work nobody plays: reading a licence or a law, a tool, a test fixture, a document, a letter. A chore has an owner and an end, and leaves something behind that the next person can check. What the player would notice is a [feature request](../frq/README.md). What the game does wrong is a [bug](../bugs/README.md).

Started 2026-12-27 for [the Baku lifecycle](../cycles/baku-lifecycle.md), which CHORE-1 to CHORE-12 belong to. CHORE-13 comes from the [design and feel critique](../critiques/cycle-3-design-and-feel.md). CHORE-20 and CHORE-21 are for [downtown San Francisco](../cycles/cycle-3-downtown.md).

| ID | Chore | Stage | Owner | Status |
|---|---|---|---|---|
| [CHORE-1](chore-1-licences-for-baku.md) | Read the licences of Baku's sources, and write ADR 0004 | 0 | `geospatial-engineer` agent, `architect` agent | open |
| [CHORE-2](chore-2-read-the-law.md) | Read the road traffic law itself | 0 | The researcher of CHORE-11 | open |
| [CHORE-3](chore-3-letters-from-the-player.md) | Letters only the player can send | 0 | Drafted for Matt | open |
| [CHORE-4](chore-4-baku-in-the-data-audit.md) | Baku in the data audit, and its area | 0 | `geospatial-engineer` agent | open |
| [CHORE-5](chore-5-commands-for-any-city.md) | Every checking command takes any city | A | `performance-engineer` agent, `qa-engineer` agent | open |
| [CHORE-6](chore-6-checking-without-official-records.md) | Checking a city that has no official records | 0, A | `fidelity-auditor` agent gathers, the main session writes | open |
| [CHORE-7](chore-7-baku-test-fixture.md) | A test fixture from Baku | A | `qa-engineer` agent | open |
| [CHORE-8](chore-8-map-date-and-refresh.md) | The map's date: pin it, say it, refresh it | B, D | `geospatial-engineer` agent | open |
| [CHORE-9](chore-9-credits-and-documents.md) | Credits and documents for a third city | D | The main session | open |
| [CHORE-10](chore-10-errors-back-to-the-map.md) | Send map errors back to OpenStreetMap | D | Listed by the `fidelity-auditor` agent, sent by Matt | open |
| [CHORE-11](chore-11-city-researcher-agent.md) | A researcher for a city's own sources | 0 | The main session | open, a suggestion |
| [CHORE-12](chore-12-release-checklist.md) | The release checklist for a new city | D | `release-critic` agent | open |
| [CHORE-13](chore-13-checks-for-design.md) | Checks for what the design audit found by eye | Not Baku | `qa-engineer` agent | open |
| [CHORE-20](chore-20-areas-of-several-boxes.md) | A map area made of several boxes | Downtown | `geospatial-engineer` agent | in [cycle 3, downtown](../cycles/cycle-3-downtown.md) |
| [CHORE-21](chore-21-a-source-for-tall-buildings.md) | Choose and check a source for tall buildings | Downtown | `geospatial-engineer` agent | in [cycle 3, downtown](../cycles/cycle-3-downtown.md) |

## Life of a chore

`open` > `in cycle N` > `done`, with what it left behind, or `dropped` with the reason. The `game-director` agent moves a chore into a cycle like any other item.

To add one: copy the headings of an existing file, take the next number and add a row above. Numbers are never reused.
