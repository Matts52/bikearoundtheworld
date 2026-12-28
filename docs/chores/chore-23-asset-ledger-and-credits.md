# CHORE-23: A ledger of borrowed things, and a credits page

Status: done in [cycle 9](../cycles/cycle-9-photoreal.md): `pipeline/stock/ledger`, and Credits in the game. Before: open. For [FRQ-34](../frq/frq-34-photoreal-city.md), wave 0: **before the first borrowed file.** Owners: `architect` agent for the ledger, `gameplay-engineer` agent for the page. Size: small. Shares the credits line with [CHORE-9](chore-9-credits-and-documents.md).

## Why

[ADR 0005](../adr/0005-photographed-materials-and-models.md) lets files in under CC BY, which asks for the author's name, the licence, a link and what was changed. It also needs proof: a farmer's work suit credited as CC BY by the reference game shows no licence and no download on its page today. If we had it, we could not show that we were allowed to.

## Scope

1. **One file in the repository**, a row for each borrowed thing: our name for it, what it is, author, source page, licence and its link, the day we read it, the raw file's hash, what we changed, where it is used.
2. **Proof kept with it:** the page's own licence words, or its public record as data, saved on that day.
3. **A check** in the harness: no row without all of it; only licences on the allowed list; no game file without a row.
4. **A Credits page** in the menu, made from the ledger, grouped by kind, with the city data's credits first. By keys and gamepad, readable at large text.
5. **A way out:** one place to write if something is ours by mistake, and how to take a file out and rebuild.

## Resources

- [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) and what a good credit holds. [OFL](https://openfontlicense.org/): the licence text ships with the typeface.
- A thorough example of such a page: [the reference's](https://bikenyc.netlify.app/files/credits__index-b68c093139.html). Look at what it covers; write our own.
- First rows to fill in: [research 13](../research/13-realism-resource-library.md).

## Done when

- A made-up row with a non-commercial licence fails `npm run check`, and so does a file without a row.
- The Credits page shows every row, and the credits line on screen still names the map.
- The licences of the first ten things in research 13 have been read by someone, on a date, with their words kept.

## Watch out

- CC0 asks for nothing. Credit it anyway.
- "Royalty free" and "free download" are not licences.
- An uploader may not own what they uploaded. Prefer makers who say how they made it.
