---
name: route-safety-review
description: Review stress scoring, route suggestions and safety wording. Use after any change to src/route, bikeway data, hazard teaching or text about safety.
---

# Route safety review

1. **Score by hand** 15 segments and 5 crossings from the LTS tables in `docs/research/04-traffic-and-safety.md`, before seeing the game's answer. Include Class I, II, III and IV, a steep block and an unknown.
2. **Compare.** Any score lower than yours is a blocker until explained. Higher is a finding.
3. **Weakest link**: check that one LTS 4 crossing raises the whole route, and that the player is shown where.
4. **Unknowns**: remove a speed or lane count and confirm that the score becomes "at least N, unknown", not a calm guess.
5. **Three routes** a local would judge: Panhandle to Market St by the Wiggle; Market St to 19th St by Valencia; one across the hills. Ask of each: would you send a nervous friend this way?
6. **Words**: search all player text. "Safe", "safest" and "danger score" must not describe a route. Each suggestion shows why, its data date, and that conditions change.
7. **Export** the route as GPX, read it back, and check that it does not use a one-way street backwards, stairs or a pedestrian-only way.

Report: place, expected, shown, source, severity.
