# FRQ-23: Text you can read: sizes and contrast

Status: built in [cycle 9](../cycles/cycle-9-photoreal.md) with the new screens. Measured since 2026-12-28 by `npm run play:looks`: no text under 16 px, and the floors for contrast hold wherever text has a ground. Still open: larger text is one step of 125%, not steps to 200% (scope 2), and the reason for 16 px and not 18 is not in the quality PRD. Before: requested 2026-12-27. From the player's ask for "a better designed experience"; the parts below are a playtest's reading, to be confirmed ([critique](../critiques/cycle-3-design-and-feel.md), [direction](../design/experience-direction.md)). Requirement: RIDE-2, comfort settings, and the accessibility line of [the quality PRD](../prd/02-quality.md). Size: small to medium. Continues backlog item 15, "larger small print", which the first playtest also found. Owner: `gameplay-engineer` agent, for `src/ui`.

## Request

Every word in the game should be readable at the size it comes in, and a player who needs larger text should get much larger text.

## Today

Sizes worked out from `src/ui/style.css` and `src/ui/map.ts` at commit `de14df6`. The published floor for a PC game is 18 px at 1080p, growing to 200% on request ([research 8](../research/08-design-and-feel.md)).

| Text | Default | With "Larger text" |
|---|--:|--:|
| Ordinary text, notes | 16 px | 20 px |
| Tables: arrival, "How do we know?" | 14.7 | 18.4 |
| Small print: the reason for a street's stress, the second line of every button, the notes on what is invented, the warning before riding for real, the legend | 13.6 | 17.0 |
| Key caps; the second line of a search result | 13.1 | 16.4 |
| "Recorded", "assumed", "unknown" beside each fact | 12.5 | 15.6 |
| Map credits | 11.5 | 14.4 |
| Names on the planner's map | 11.5 | 11.5: they are drawn in fixed pixels, in another typeface |

"Larger text" is one step of 125%.

Contrast, worked out from the colours in the style sheet. The floors are 4.5 to 1 for text, and 3 to 1 for large text and for the edges that show what a control is.

| Pair | Ratio | Floor |
|---|--:|--:|
| Ordinary text on a card | 15.8 | 4.5 |
| Small print on a card | 6.2 | 4.5 |
| White on the main button | 4.7 | 4.5 |
| The second line on the main button, 13.6 px at 85% strength | about 3.8 | 4.5 |
| Stress badges, white on each colour | 4.8 to 6.1 | 4.5 |
| The edge of a switch or a choice against the card | 2.8 | 3 |
| A switch that is off against the card | 1.2 | 3 |
| Level 2 and level 3 streets on the map's ground | 2.5 and 2.2 | 3 (in [FRQ-21](frq-21-route-on-the-map.md)) |

What is already right: every card over the 3D picture has a solid ground, so text never sits on a moving background. Levels differ by shape and pattern as well as colour.

## Scope

1. No text under 16 px at the default size. The reason for a street's stress and the warning before riding for real are not small print: they are the product.
2. "Larger text" becomes a size with steps, 100% to 200%, kept in the save. An older save with it on opens at 125%.
3. The map's names follow the size and use the game's typeface.
4. The pairs under their floor are fixed.
5. Every screen is looked at with the largest size at 1280 by 720: panels scroll and nothing is cut off.

## Watch out

- The ride's cards at 200% do not fit today's layout: at 125% and 1280 by 720 six cards already crowd the picture. They need the lighter layout of [FRQ-18](frq-18-lighter-hud.md). Until then 150% is enough for them, and the panels go to 200%.
- Names in Baku will be longer and in two languages ([FRQ-14](frq-14-names-in-two-languages.md)). Sizes chosen here should be tried with one such name.
- Colours carry the stress levels. A darker level 2 or 3 must stay distinct from its neighbours, and the patterns stay.
- Saved settings from before must still open.

## Done when

- A check reads the size of every visible piece of text on every screen and fails under 16 px ([CHORE-13](../chores/chore-13-checks-for-design.md)).
- The two tables above are measured again and every row meets its floor.
- `npm run play:menus` passes at its six sizes, with the size at 100% and at the largest.
- The 18 px floor of the guideline is either met, or the reason for 16 is written in the quality PRD.

## Not tested

A person with low vision reading it. A television across a room, where the guideline asks for 26 px. The ride's line on the road against asphalt, about 1.5 to 1 by a rough reading of one picture: that is in FRQ-18.

## Questions for the player

- On your screen, which words did you have to lean in to read?
- Is one "larger" step enough for you, or would you use a slider?
