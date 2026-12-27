# CHORE-1: Read the licences of Baku's sources, and write ADR 0004

Status: open, 2026-12-27. Stage 0 of [the Baku lifecycle](../cycles/baku-lifecycle.md). Owners: the `geospatial-engineer` agent reads, the `architect` agent writes the ADR.

## Why

[ADR 0002](../adr/0002-data-and-licences.md) lets in only data we may store, change and ship. The `data-audit` skill says: licence first, and read the licence itself, not a summary. For Baku only summaries have been read ([research 7](../research/07-baku-data.md)).

## What to read

| Source | Wanted for | Read so far | To settle |
|---|---|---|---|
| Copernicus 30 m heights | The ground | Free, with a notice, another for changed data, and a line on liability. The notice ends "all rights reserved" | **May a ground fitted to OpenStreetMap streets be shipped under ODbL, as ADR 0002 point 3 does today?** Which notice goes in the game |
| SRTM, in NASA's reworked version | Checking the ground | "Shared without restriction" on NASA's catalogue | Confirm at the source. How to cite |
| AW3D30 | Checking the ground | Free under JAXA's terms | We would compare, not ship. Do the terms allow publishing the comparison |
| ICESat-2, GEDI | Checking the ground | NASA | Confirm. Can they be fetched without an account |
| Canopy height map, Meta and WRI | Trees, or checking trees | CC BY 4.0 on Amazon's registry | Read it. The second version's licence. The credit line |
| Wikimedia Commons, Mapillary, KartaView | Looking, to check our work | ADR 0002 point 7 allows looking | How we cite a photo as evidence without storing it |
| Panoramas by Yandex | Nothing | ADR 0002 names Google, Apple and Bing | Rule on it. Suggested: the same as Google |
| opendata.az | Nothing yet | Its terms claim all rights (FRQ-10) | Out, unless [CHORE-3](chore-3-letters-from-the-player.md) brings written permission |
| Building outlines by Microsoft or Google | Nothing | Made from Bing and Google pictures | Out by ADR 0002 point 1. Say so, so nobody tries again |

## What ADR 0004 must decide

"Cities without official records", proposed by the `architect` agent:

1. Each source's role: gives a value, or only checks one.
2. Ground from one coarse model, with an error band, and the others used only to set the band ([FRQ-11](../frq/frq-11-hills-from-rough-heights.md)).
3. A source for each kind of fact, and what silence means ([FRQ-12](../frq/frq-12-a-source-for-each-fact.md)).
4. Which pack files are under which licence, and the credit lines.
5. The changed ground gate: what replaces "within 1 point of real grade" where no real grade exists.

## Done when

- Every row says use, check only, or out, with the clause quoted and its link.
- ADR 0004 exists and names what was rejected.
- No pack is built from a source whose row is open.

## Watch out

This is an engineering reading, not legal advice, as ADR 0002 says of itself.
