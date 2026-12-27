# FRQ-51: Buildings as tall, and as shaped, as the real ones

Status: built in [cycle 3, downtown](../cycles/cycle-3-downtown.md), waiting for the player to ride it. Requested by Matt, 2026-12-27, as part of [FRQ-50](frq-50-downtown-and-the-embarcadero.md). Requirements: CITY-1, CITY-2.

## Request

Larger buildings are not in the game, or planned. Downtown needs them.

## Today

Every building is one outline pulled up to one height, from the city's 2010 survey. That is right for a house and wrong for a tower. Counted on 2026-12-27 between Van Ness and the bay, 13,430 buildings:

- **The height is the middle one** of all roof points. A tower on a wide base gets the height of its base: one record reaches 164 m and has a middle height of 28 m ([BUG-30](../bugs/bug-30-tower-heights-are-the-median.md)).
- **Nothing after 2010 exists**: not Salesforce Tower (326 m), 181 Fremont, Millennium Tower's neighbours or Chase Center.
- **Fronts are those of houses.** Large buildings get one kind of window in one pattern, and no glass.
- **Buildings are drawn within 950 m.** From Dolores Park or Twin Peaks there would be no skyline.

## Scope

1. **Heights and shapes** from the 2023 laser survey, which the game already reads for park trees: a base with towers and set-backs on it, not a box.
2. **Outlines as they stand today**, for downtown, from OpenStreetMap. The choice of source is [CHORE-28](../chores/chore-28-a-source-for-tall-buildings.md).
3. **Fronts for large buildings**: glass, stone grid and bands, at an office's storey height. Invented, and said to be.
4. **A skyline**: the tall ones stay in view from across the city, as simple shapes.
5. **Landmarks**: the Transamerica Pyramid, the Ferry Building's clock tower, Coit Tower and Salesforce Tower can be told at a glance.

**Not asked for here:** inside of buildings, the real front of each one, lit signs, cranes.

## Watch out

- A roof height is measured and a front is invented. The game says which is which.
- Towers cost triangles and shadows. An allowance comes first, and the skyline must cost almost nothing.
- Height above ground is wanted at the street, and downtown's streets slope.

## Done when

- For the ten tallest buildings in OpenStreetMap inside the area, the game's height is within 5% or 5 m of OpenStreetMap's own figure, or the difference is explained. A test holds it.
- No building over 60 m in the survey is missing, or it is listed.
- The skyline can be seen from Dolores Park and Twin Peaks, and does not jump when the rider comes near.
- The player looks at Market and Montgomery and knows where it is.
