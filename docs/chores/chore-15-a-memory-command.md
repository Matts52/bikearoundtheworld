# CHORE-15: A memory command

Status: open, 2026-12-27. Wave 0 of [FRQ-17](../frq/frq-17-world-class-speed.md), world-class speed. Owner: the `performance-engineer` agent. Size: small. Needed before: BUG-8, BUG-10, BUG-12.

## Why

The budget says "no growth trend after 30 minutes". Nothing measures it; the `perf-check` skill says to ride for 30 minutes by hand. `npm run perf:tiles` reads `usedJSHeapSize`, which leaves out the memory behind number arrays. That is where [BUG-8](../bugs/bug-8-memory-grows-as-you-ride.md) hid: 830 MB in six minutes while the number that was watched stayed level.

## Scope

Promote `scripts/probes/memory.ts` to a command. Every 15 s, after a forced collection, read script memory, the memory behind number arrays, and the renderer's own count of textures and shapes. Add megabytes of memory made per second while riding, from `scripts/probes/profile.ts`. Fit a line to each and print the slope per km and per minute. Fix `perf:tiles` to print the same three memory numbers, not one.

## Done when

One command, ten minutes or less, prints the slopes and fails when any is above an agreed limit. A 30-minute run exists as a flag and has been done once and recorded. The probe is deleted.

## Watch out

Riding at 45 m/s loads the city five times faster than play. Good for finding a leak; say so beside every number.
