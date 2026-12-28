# CHORE-10: Send map errors back to OpenStreetMap

Status: open, 2026-12-27. Stage D of [the Baku lifecycle](../cycles/baku-lifecycle.md), fed from stage B on. Listed by the `fidelity-auditor` agent; **sent by Matt, or not at all.**

## Why

[ADR 0002](../adr/0002-data-and-licences.md): "Data errors found in play should go back to OpenStreetMap or the city, from observation on the ground or licensed evidence." The `fidelity-check` skill says the same. In Baku the map is nearly the only source, so every error we find and keep to ourselves stays in the next pack too.

## Scope

1. **A list**, kept from the first fidelity check on: the place, what the map says, what the evidence shows, the evidence and its date.
2. **Only evidence the map may take**: a dated open photo, or the agency's own announcement. Never a commercial map or its pictures.
3. **Matt decides how it goes**: a note on the map, an edit from his own account, a message to local mappers ([CHORE-3](chore-3-letters-from-the-player.md)), or nothing.
4. **Meanwhile the game shows the place as disputed or not known.** The pipeline never patches the download by hand; the hook on `data/raw` forbids it.

Seen so far, not errors until checked: one street named in Cyrillic; 321 crossings that do not say whether they have lights; 86 ways tagged with a shoulder for bicycles.

## The list

Nothing here is sent. In the pack: the four one-way ways carry `turned: 2019` and keep the map's direction, and the cycleways of the last row are marked as disputed. The barriers are not in it. Photos and their dates: `artifacts/photos/INDEX.md`, 2026-12-27, which is not in git.

| Place | The map says | The evidence shows | Before anything is sent |
|---|---|---|---|
| Qoşa Qala, the double gate of the Old City, node 4827120023 | No gate and no barrier | A boom barrier in each of the two arches and bollards, photos of 2025-04-24 and 2026-09-03 | Who may pass is unknown, bikes too |
| Səməd Vurğun Street, ways 439575238, 1574938348, 493137435 | One way | A drive of 2019 went the other way. For 493137435 a road alongside fits as well | The map's records are of April to November 2026: the street may have been turned round since. Look at a newer photo |
| Mehdi Hüseyn Street, way 399167862 | One way | The same, 2019, and the opposite road runs alongside | Probably the position slipped |
| Azneft roundabout, ways 167173312, 514757731, 514757734, 926192526, 1548441915, 1548441916 | No lane count | Counted roads of three lanes lead in and out. A drive of 2019 shows give-way marks across the lanes; how many lanes was not noted. The pack draws three, inferred and marked as not known | A photo of the ring |
| İstiqlaliyyət Street from Niyazi to Lermontov Street, ways 150675703 and 804908894, 260 m | No lane count, class `secondary`; the next piece is `primary` with four | Nothing: no photo seen. The pack assumes one lane each way | A photo |
| Bülbül Avenue, seven more streets and some pieces without a name, 3.2 km | A painted lane on the street, and a cycleway beside it | One bikeway each, probably; no photo shows which | A photo of each |
| Həzi Aslanov Street, ways 25451727, 25451738, 1508795807 | One way, no lane count, no width | Nothing: no photo seen. A 28 May Street of four lanes and a Bülbül Avenue of three lead into it. The pack draws one lane, a guess | A photo that shows the lanes and the parked cars |
| The link from İstiqlaliyyət Street to Azərbaycan Avenue, way 766787802, 13 m | One way, no name, no lane count | Nothing: no photo seen. It is the only way between a street of four lanes and one of three. The pack draws three, inferred and marked as not known | A photo of the junction |

## Done when

- The list exists after stage B's fidelity check.
- Matt has said how, or that nothing is sent.
- What was sent has a date, and the next refresh ([CHORE-8](chore-8-map-date-and-refresh.md)) looks whether it arrived.

## Watch out

An agent does not edit the map or post to it. That is someone else's database, and Matt's name.
