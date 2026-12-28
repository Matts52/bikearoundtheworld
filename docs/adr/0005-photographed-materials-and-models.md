# ADR 0005: Photographed materials and borrowed models

Status: **accepted**, 2026-12-28: Matt asked for the game to be photorealistic, in his own words, and for this work to be built ([CHORE-26](../chores/chore-26-agree-direction-and-budgets.md)). The memory and download budgets in [the quality PRD](../prd/02-quality.md) are our reading of that, not his numbers. MIT is allowed beside the licences in point 3. This is an engineering reading of licences, not legal advice. Number 0004 is promised to Baku ([CHORE-1](../chores/chore-1-licences-for-baku.md)).

## Why now

Everything on screen today is made by our own code: no picture files, no model files. That kept the download small and the licences simple. It also set a ceiling on how real the game can look. The player has asked for photorealism ([FRQ-34](../frq/frq-34-photoreal-city.md)), and the game they pointed to gets there with photographs and scans, not with better code ([research 12](../research/12-how-the-reference-does-it.md)).

This reverses two written decisions: "photoreal facades" are out of scope in the product PRD, and [FRQ-5](../frq/frq-5-better-graphics.md) chose "clear and handsome, not photoreal".

## Decisions

| # | Decision | Why | Rejected |
|---|---|---|---|
| 1 | **Look real, claim only what is known.** Materials and models may be photographic. What a record does not say stays marked as invented, in the street panel and on the title screen | A photographic picture is believed more easily than a drawn one, so a wrong detail misleads more | Stylised for ever: refused by the player |
| 2 | **Road paint, signs, signals and kerbs come from records only.** Wear, dirt and leaves may never hide them, or look like them | They are what a rider learns from the game | |
| 3 | **Licences: CC0 first. CC BY 3.0 and 4.0 allowed**, with a credit in the game. Typefaces under OFL 1.1 or Apache 2.0 | ADR 0002 point 9 already refuses non-commercial and no-derivatives terms. CC BY passes it | Share-alike art: it could reach our own models. Store licences that forbid passing on the source file: the repository is public |
| 4 | **Every file from outside has a row in a ledger**: source page, author, licence, the day it was read, a hash, what we changed. No row, no build ([CHORE-23](../chores/chore-23-asset-ledger-and-credits.md)) | Pages change. One model in the reference's credits as CC BY shows no licence and no download today | A credits page kept by hand |
| 5 | **No recognisable private person.** Faces and bodies come from MakeHuman or tools built on its CC0 data | Someone who shared a scan of themselves under CC BY did not ask to be a stranger in a traffic game | Self-scans, even where the licence allows |
| 6 | **No makers' marks**: badges, number plates, brand names and shop logos are taken off. Shop names stay OpenStreetMap's, in open typefaces | A copyright licence from a modeller does not cover a car maker's trade mark | |
| 7 | **From the first source, never from the reference game.** We take nothing from its files: no code, models, textures or pictures. We learn from what it says and what can be measured from outside | Its own work is not licensed to us | |
| 8 | **Raw files stay out of git**, fetched by a pinned address and hash like the city data, and turned into small game files by an offline step ([CHORE-22](../chores/chore-22-asset-pipeline.md)) | A single 1K material is 2 to 11 MB raw. The game still calls no live service | Files in the repository; loading from the makers' sites |
| 9 | **Looks belong to a city.** Materials, building styles, plants and street things are chosen by a style sheet for each city, not by the renderer | "Every city looks the exact same" is the complaint | One shared palette |
| 10 | **Detail is bought by level.** `low` keeps today's weight; the photographic picture lives in `high` and above | The proposed speed budgets and this look cannot both hold on one level: see [FRQ-34](../frq/frq-34-photoreal-city.md#two-goals-that-pull-apart) | One picture for every machine |

## What it changes

- Layers stay as they are. Files made by the asset step are read by `render` and `audio` only; the style sheet's plain facts live in `src/world/cities.ts` or beside it.
- The pack gains facts about buildings (use, year, storeys, construction), each with its source: [CHORE-24](../chores/chore-24-what-records-say-about-buildings.md), and [FRQ-12](../frq/frq-12-a-source-for-each-fact.md) for how a fact names its source.
- The fallback must work without any of it: WebGL 2 at `low` never waits for a photograph.

## What would make us turn back

- The one-street trial (gate G1 in FRQ-34) does not look clearly better to Matt.
- `high` cannot hold 60 frames a second on the named machine with the trial street in view.
- Lanes, signals or people become harder to read. A critic who did not build it decides.
