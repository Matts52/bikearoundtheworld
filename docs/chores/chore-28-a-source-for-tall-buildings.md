# CHORE-28: Choose and check a source for tall buildings

Status: done in [cycle 3, downtown](../cycles/cycle-3-downtown.md), 2026-12-27. For [FRQ-51](../frq/frq-51-towers.md). Owner: the `geospatial-engineer` agent.

## Why

[ADR 0002](../adr/0002-data-and-licences.md) allows one source per property per city, and buildings come from the city's 2010 survey. That survey cannot give downtown as it is today.

| Source | Outlines | Heights | As of | Licence |
|---|---|---|---|---|
| DataSF building footprints | 13,430 in the new area | Middle, highest and more, one set for each outline | 2010 | PDDL |
| OpenStreetMap | 13,448 in the new area | 9,337 with a height, by many hands, some traced from the 2010 records | Mixed | ODbL |
| USGS laser survey CA_SanFrancisco_1_B23 | None | Every roof, about a point a square metre | April 2023 | Public domain |

## Scope

1. Decide and write it into ADR 0002. **Proposed:** in the downtown box, outlines from OpenStreetMap and heights from the laser survey; elsewhere, as before. One source per property *per part of the city*, with the line between them written down. OpenStreetMap's own heights are used only to check ours.
2. Say in the pack's licence file and in the game what comes from where.
3. Add the survey's counts to the data audit.
4. Compare the two sets of outlines on 200 random buildings.

## Done when

- The decision, its reason and the comparison are written down.
- The game's fact panel and credits name both sources with their dates.
- The audit has a line for the new area.
