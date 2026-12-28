# FRQ-55: Photographs that stay packed on the graphics card

Status: requested, 2026-12-28, from measurements in cycle 9. Requirement: RIDE-2. Size: medium.

## Why

Photographs are sent small and unpacked in full on the card. The people's alone could give back about 100 MB and the vehicles' most of 84 MB. Formats that stay packed there (BC7, ASTC) need a quarter.

## What stands in the way

- A step in `pipeline/stock` that writes KTX2, and its transcoder in the page: about 200 KB more to load, to be measured.
- Layers of one picture list must share a format; WebGL 2 needs a fallback.

## Done when

`readout.memoryMB` falls by 150 MB or more at `high` in New York, and nobody can tell the pictures apart side by side.
