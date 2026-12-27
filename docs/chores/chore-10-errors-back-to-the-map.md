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

## Done when

- The list exists after stage B's fidelity check.
- Matt has said how, or that nothing is sent.
- What was sent has a date, and the next refresh ([CHORE-8](chore-8-map-date-and-refresh.md)) looks whether it arrived.

## Watch out

An agent does not edit the map or post to it. That is someone else's database, and Matt's name.
