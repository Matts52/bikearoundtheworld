# BUG-45: Trees, cars and the rider show as plain shapes until their files arrive

Status: open, found while building [cycle 9](../cycles/cycle-9-photoreal.md), 2026-12-28. Severity: medium. Owner: `rendering-engineer` agent.

## What happens

A ride starts before the photographs and models are all there. Until they come, plain stand-ins show. On a loaded laptop the rider took more than 12 s to arrive. On a quiet machine: not measured.

## Fixed when

What stands within 30 m at the start of a ride is the real thing on the first frame, at 50 Mbit/s, or the change cannot be seen in a recording.
