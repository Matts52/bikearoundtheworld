# BUG-5: Street signs write Azerbaijani names with the wrong capital I

Status: fixed in cycle 5, 2026-12-27, not yet reviewed. Tests: "BUG-5" in `tests/baku-picture.test.ts`, seen to fail without the fix. The other two cities' sheets are the same, pixel for pixel. Ə, İ, Ğ and Ş were looked at on one Mac, in Chrome; other machines are not tested. English names on Baku's map get a dot too: "Fashion Ave" becomes FASHİON AVE. Found by reading the code for [the Baku lifecycle](../cycles/baku-lifecycle.md), **run and confirmed 2026-12-27.** Not met in play. Severity: medium. It would be on nearly every street sign in Baku: 87 of 107 street names end in `küçəsi` ([research 7](../research/07-baku-data.md)). Owner: the `rendering-engineer` agent.

## What happens

`nameSheet` in `src/render/things.ts` writes every street name in capitals, then shortens English endings such as "STREET" to "ST".

| Name | The sign would say | Azerbaijani writes |
|---|---|---|
| Nizami küçəsi | NIZAMI KÜÇƏSI | NİZAMİ KÜÇƏSİ |
| İstiqlaliyyət küçəsi | İSTIQLALIYYƏT KÜÇƏSI | İSTİQLALİYYƏT KÜÇƏSİ |
| Bülbül prospekti | BÜLBÜL PROSPEKTI | BÜLBÜL PROSPEKTİ |
| Qız Qalası | QIZ QALASI | QIZ QALASI, correct |

## To reproduce

`'Nizami küçəsi'.toUpperCase()` in Node gives the first spelling. `toLocaleUpperCase('az')` gives the second.

## Why

Azerbaijani has two letters where English has one: i with a dot, whose capital is İ, and ı without, whose capital is I. Plain capitals turn every i into I, which reads as the other letter. The shortening rules know only English words, so `küçəsi` and `prospekti` stay long.

## Where to start

Whether Baku's signs should be in capitals at all is a look to decide, not a fault: its street plates are not San Francisco's. That belongs to [FRQ-14](../frq/frq-14-names-in-two-languages.md). The fault here is narrower: the city's language decides how its names are capitalised.

## Done when

- No Baku sign shows a capital I where the name has a dotted i. A test compares the text that goes on the sheet.
- San Francisco's and Saskatoon's sign sheets are the same picture as before.

## Not tested

Whether the sign font draws Ə, İ, Ğ and Ş on every machine. It asks for `sans-serif`, so the answer depends on the player's computer. Other capitals in the game (`src/ui`, `src/route/search.ts`) touch only our own English words.
