---
name: playtest
description: Play the built game as several kinds of rider and report where it delights, confuses or loses them. Use in the critique cycle or after changes to riding, camera, HUD or goals.
---

# Playtest

Needs a build that runs. If there is none, report "blocked: nothing to play". Do not imagine a session.

1. Build it as a player gets it, start clean with no saved data, and record seed and commit.
2. For each rider in the `playtester` agent's list, play these with real inputs, capturing a screenshot every few seconds:
   - **First two minutes**, no instructions.
   - **The Wiggle**, Market St to the Panhandle, once by the direct hill and once by the bends. Is the difference felt?
   - **In Baku** (`?city=baku`): the suggested ride along the seafront, then 28 May station to the Old City, then up to the Flame Towers. Can the rider tell what is known from what is not?
   - **Go somewhere**: from the world map to a city, over it, down to a street, and to another place.
   - **Something goes wrong**: collision, dead end, the edge of the map.
3. Log: time to first pedal, stops, resets, longest stretch with nothing to decide, and text not understood.
4. Look at the screenshots in order. Could you tell where to go, and which city this is?
5. Report the best moment, the moment each rider would quit, and the top three changes.
6. Write a five-minute script for **Matt**, the first player and the human tester, covering what you cannot judge: fun, nausea, sense of speed, and "would you ride it again tomorrow?".

Human feedback outranks yours. Say in the report whether any human played.
