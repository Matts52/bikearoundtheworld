# CHORE-6: Checking a city that has no official records

Status: **done in [cycle 4](../cycles/cycle-4-baku-0.md) and [cycle 5](../cycles/cycle-5-baku-a.md)**. The answer is no: 55 of 56 exact rows at the hard places stay `unverified` ([evidence](../research/07-baku-photos.md)). The skills know Baku. Stages 0 and A of [the Baku lifecycle](../cycles/baku-lifecycle.md). The `fidelity-auditor` agent gathers the evidence; the main session writes the skills, because the auditor cannot edit files.

## Why

The `fidelity-check` skill compares the game with "an official record not used for that property, or dated, openly viewable photos". In San Francisco and Saskatoon the record does most of the work. **Baku has none.** If photos cannot carry the check, the gate of stage B cannot be passed honestly, and we should know that before building.

## Scope

1. **A dry run, in stage 0.** Take five of the hard places below. For each, find open photos with a date. Report how many rows of the skill's table could be settled, and how old the photos are.
2. **Baku's hard places**, added to the skill:
   - Azneft roundabout.
   - The two short road tunnels on Mirzəağa Əliyev Street and Füzuli Street ([BUG-6](../bugs/bug-6-tunnel-streets-on-the-surface.md)).
   - The two-way tracks on İstiqlaliyyət Street and Azərbaycan Avenue, and the two-way lane on Bülbül Avenue ([BUG-7](../bugs/bug-7-two-way-bikeway-one-direction.md)).
   - A lane on the left of a one-way street: Üzeyir Hacıbəyli Street.
   - Nizami Street where it becomes a street for walking.
   - A gate of the Old City, and a stone lane inside it.
   - A crossing from the city to the seafront over Neftçilər Avenue.
   - The square in front of 28 May station.
   - The climb of Mehdi Hüseyn Street to the Flame Towers.
3. **What counts as evidence** where there is no record: a dated open photo; the transport agency's own dated announcement with its pictures; for grades, a second height source ([FRQ-11](../frq/frq-11-hills-from-rough-heights.md) part C). Which photo services may be looked at is decided in [CHORE-1](chore-1-licences-for-baku.md).
4. **An index of evidence**: for each place, the photos found, their dates and what they show. Links, not copies.
5. **The `route-safety-review` skill**: three Baku routes "a local would judge" (28 May station to the Old City; the Old City up to the Flame Towers; along the seafront across Neftçilər Avenue), and the stress tables read in km/h.
6. **The `playtest` skill**: Baku's rides.

## Done when

- The dry run is in the stage 0 record, with a plain answer: can the fidelity gate be met in Baku, and with how much left `unverified`?
- The three skills name Baku's places and routes, and `npm run check` passes.
- The index exists for every hard place.

## Watch out

- `unverified` is not a pass. If most rows end there, say so on the gate, do not lower the bar.
- Photos show a day. A lane built last month is in no photo.
- Looking is allowed. Tracing or storing is not ([ADR 0002](../adr/0002-data-and-licences.md), point 7).
