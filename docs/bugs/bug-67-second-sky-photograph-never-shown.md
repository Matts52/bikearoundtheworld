# BUG-67: The second photograph of the sky was never shown

Status: fixed, 2026-12-29, with [FRQ-70](../frq/frq-70-each-citys-own-weather.md). Found by the builder in pictures. Severity: medium.

## What happened

The sky lays two photographs over one another, by the hour. Only the first was drawn, so a blend, as before dusk, kept the clouds of the first photograph, and an overcast sky stayed blue.

## Why

Both start with the same plain picture. Three.js joins two texture nodes that hold the same picture when a shader is made, so both read the first from then on.

## Mended

The two nodes in `src/render/sky.ts` are marked as not to be joined. Seen in pictures: Saskatoon's snow has a grey sky. No test covers it, as it needs a graphics card.
