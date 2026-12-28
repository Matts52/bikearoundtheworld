# BUG-47: The Flame Towers do not look like the ones in Baku

Status: fixed, 2026-12-28. Reported by Matt the same day. Severity: high, they are the sight one steers by in Baku.

![Before on the left, after on the right: from the sea by day, from the south-east at dusk](bug-47-before-after.jpg)

## What happened

- **From across the city each tower stood inside a plain block.** The city as seen from afar ([cycle 9](../cycles/cycle-9-photoreal.md)) draws every outline of the map straight up to its full height, also where a sight has a model of its own. The Maiden Tower had the same fault.
- **The shape was a rounded cone.** The real ones sweep out at the inner foot, keep a crisp edge between smooth faces, stay broad almost to the top and stand upright under the point.
- **The glass was patches of flat colour**, without panes, and the towers were dark at night.

## What was done

- `sights` (`src/render/monuments.ts`; `ownBoxes` until [BUG-50](bug-50-sights-as-plain-blocks.md)) and `filling` (`src/world/overview.ts`) leave out the block where a sight has its own model. A test holds it. The block still casts its shadow on the ground seen from above.
- `src/render/flames.ts` has the new shape, panes, the two dark lines at 0.79 of the height with hatches between them, and lines of red light after dark that move slowly, and stand still with calm motion on.

## Evidence

Compared by eye with photos on Wikimedia Commons, none stored: Flame Towers von der Uferpromenade (2025), Flame towers (2025), Baku Boulevard 2024, Architectural Detail, Old Town (2015), DS5 5639 (2014), Panorama of night Baku IMG 9682 (2015). Outlines and heights are still the map's.

| Seafront, 1920 by 1080, high, M1 Pro, one run each | Before | After |
|---|--:|--:|
| Mean frame, ms | 5.2 | 5.2 |
| 95 of 100 frames under, ms | 7 | 8 |
| Draw calls | 525 | 525 |
| Triangles | 2,075,858 | 2,078,072 |

The towers stay inside their allowance of 15,000 triangles. They now have a material of their own, one for all three.

## Assumed, and not tested

- INVENTED: the size and shade of the panes, which hatches stand open, how the light moves. The real lights change colour and show pictures; ours are always red.
- The low buildings between the towers are still the map's plain blocks.
- Nobody who did not model it has judged it yet, and nobody who knows Baku.
