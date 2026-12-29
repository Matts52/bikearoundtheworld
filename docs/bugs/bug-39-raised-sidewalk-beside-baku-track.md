# BUG-39: On Azərbaycan Avenue a raised sidewalk is drawn between the cars and the cycle track

Status: fixed in cycle 11, 2026-12-28, not yet reviewed. Found 2026-12-28 by the `fidelity-auditor` agent in [round 2](../critiques/baku-round-2.md), beside a photo of 2026-06-06. Severity: medium. Owner: `src/render`.

## What happens

At 49.83344, 40.37142 the gap between the street and the track beside it is filled with a raised sidewalk. The photo shows a hatched strip at the level of the road. At the place in the photo the gap is 1.0 to 4.6 m wide. About 1,160 m of raised sidewalk in Baku lies in gaps under 5 m.

A plain limit of 5 m is not enough: on Neftçilər the gap runs from 3 to 8 m, and the sidewalk would come and go. The mend also needs paint in the gap, no lamps or bins there, and people who walk on the far side of the track.

## Done when

In Baku no raised sidewalk is drawn in a gap that is too narrow to walk in, by one rule, and the other cities do not change.

## What was done

`src/world/strips.ts` holds the rule, only for a city whose settings say `flushStrips`: Baku. A street's sides that run beside a bikeway of their own for at least half their length are measured every 2 m. Where the middle value of all gaps on streets of one name is under 5 m, all of them are strips, on the level of the road; else all keep a sidewalk. So it does not come and go along a street. Azərbaycan Avenue has strips, Neftçilər keeps its sidewalk. The strip is asphalt with slanting white stripes, no lamp or bin stands in it, and `Pavement.at` leaves it flat.

INVENTED: the stripes everywhere but at the one place a photo shows. The words about the city say so.

| | before | after |
|---|--:|--:|
| Raised sidewalk in gaps under 5 m, all Baku | 1,203 m | 578 m |
| of that, on Neftçilər, where the gap is mostly wider | 525 m | 525 m |
| elsewhere | 678 m | 53 m |

The 53 m left are on streets where a bikeway runs beside less than half of a block, and 23 m on Parlament Avenue, where the middle gap is wider than 5 m.

Other cities: heights and distances at 200,000 places each in San Francisco, Saskatoon and New York are the same to the millimetre before and after. Test: `tests/strips.test.ts`.

People: a probe at 10 streets saw 86% of them beyond the bikeway and 5% in a strip. At half of the length of the strips the map leaves no sidewalk on the far side; there was none before either.
