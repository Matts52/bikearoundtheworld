# BUG-4: Search cannot find names with ə or ı

Status: **fixed 2026-12-27**, in `src/world/places.ts` and `src/route/search.ts`, with tests in `tests/baku-words.test.ts` that fail without it. No Baku pack exists yet, so it was tested on names from the fixture; İçərişəhər itself is typed in by hand, because the downloaded map has nothing of that name. Found by reading the code for [FRQ-10](../frq/frq-10-baku.md), 2026-12-26; **run and confirmed 2026-12-27.** Not met in play: no name in San Francisco or Saskatoon is known to hold these letters. Severity: blocks Baku, where 102 of 107 street names hold ə, ı or İ ([research 7](../research/07-baku-data.md)). Owner: the `geospatial-engineer` agent, who owns `src/world`.

## What happens

Typed on an English keyboard, Baku's names find nothing.

| Typed | Should find | Finds |
|---|---|---|
| `icerisheher`, `icherisheher`, `iceriseher` | İçərişəhər | nothing |
| `nizami kucesi` | Nizami küçəsi | nothing |
| `qiz qalasi`, `giz galasi` | Qız Qalası | nothing |
| `baki` | Bakı Dövlət Universiteti | nothing |
| `sehidler xiyabani` | Şəhidlər Xiyabanı | nothing |
| `içərişəhər`, `nizami küçəsi`, `28 may` | themselves | found |

## To reproduce

Call `findPlaces` from `src/world/places.ts` with a list of places of these names and each line of the table. Node runs the file as it is.

## Why

`plain` in `src/world/places.ts` splits a letter from its accent and drops the accent. That works for ç, ş, ö, ü, ğ and İ. **ə and ı are letters of their own, with no accent to drop**, so they stay: `İçərişəhər` becomes `icərisəhər`, and `icerisheher` does not match it.

Two more things stand in the way:

- People write ş as `sh`, ç as `ch` and x as `kh` when they write in English. `Icherisheher` is the usual English spelling.
- Streets have only one name in the pack. Places also carry the English one; streets do not ([FRQ-14](../frq/frq-14-names-in-two-languages.md)).

The same fault would hide ø, ł, ß and æ. Whether either pack holds such a name was not checked.

## Done when

- `icerisheher`, `nizami kucesi` and `28 may` each find the right place, as FRQ-10 asks. So do `icherisheher`, `qiz qalasi` and `baki`. A test proves it.
- Typing the name with its own letters still works.
- A list of searches in San Francisco and Saskatoon gives the same answers, in the same order, as before.
- The search for streets and crossings in `src/route/search.ts` uses the same rule.

## Not tested

Names in Cyrillic (one street in the box has one), and how people who read Russian would type a name.
