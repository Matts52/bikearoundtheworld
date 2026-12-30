# BUG-70: Southeast Saskatoon: lights, limits and zones that are missing or old

Status: open, 2026-12-30, found by the `fidelity-auditor` agent in [cycle 13](../cycles/cycle-13-southeast-saskatoon.md). Severity: medium; the first two say something false.

## What happens

1. **8th Street, east ramp of Circle Drive** (-106.6014, 52.1147): the city records a light, the game has none. The street runs through there without a junction, so the light has nowhere to stand. The other five ramp lights were mended in cycle 13. Two more recorded lights inside the area have no junction: (-106.6044, 52.0807) and (-106.5912, 52.1022).
2. **Taylor at Rosewood Gate** (-106.5514, 52.1000): "No sign or light". OpenStreetMap has had a light there since 2026-08; the city's list is of 2024-09. Newer lights are also missing on 8th at Brighton, Delainey and McOrmond, where the game mostly says it does not know.
3. **School and playground zones** show the plain 50 km/h. At least 13.7 km are 30 at some hours, such as Stonebridge Common. The panel does not mention it.
4. **The map says 60, the city 50:** Taylor east of Boychuk (3.1 km), Clarence near Circle Drive (1.5 km), McOrmond (0.8 km). The city's record counts; nobody has looked at a sign.

## Fixed when

A light in the record never disappears without a line in the build report; a light on the map that the city's list lacks reads "not known", as stop signs do (ADR 0002, point 15); a zone is named with its limit.
