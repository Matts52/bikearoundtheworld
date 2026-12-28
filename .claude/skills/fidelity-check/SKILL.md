---
name: fidelity-check
description: Compare the game world with the real city at sampled places and report an error rate. Use after pipeline, map or rendering changes, and in every critique cycle.
---

# Fidelity check

1. **Sample** before looking: 10 random junctions and 10 random blocks in the area (write down the seed), plus these known hard places:
   - Duboce Ave at Church St: streetcar tracks, a car-free path and a tunnel portal together.
   - The Wiggle's turns: Steiner, Waller, Pierce, Haight, Scott, Fell.
   - Fell and Oak at the Panhandle: one-way arterials beside a path.
   - Market St at Octavia: freeway ramp traffic.
   - Valencia St, 15th to 19th: rebuilt in May 2025. Old data shows a centre lane.

   In Saskatoon: both ends of University, Broadway and Traffic Bridge; Five Corners; 19th Street under the freeway; the roundabout at 3rd Avenue and Spadina; 14th Street, a bike street; the towers downtown, which the 2021 survey leaves out.

   In New York: both ends of the Manhattan, Brooklyn and Williamsburg Bridge paths; Chrystie at Canal; Delancey at Allen; Jay at Sands; 1st and 2nd Avenues; Kent Avenue; Park Row, closed to cars; Broadway over the BQE; East Houston at the FDR.

   In Baku: Azneft roundabout; the street tunnels on Mirzəağa Əliyev and Füzuli, which are left out; the two-way tracks on İstiqlaliyyət and Azərbaycan Avenue; Bülbül Avenue's two-way lane and the path beside it; Üzeyir Hacıbəyli's lane on the left; both ends of the walking part of Nizami; Qoşa Qala, a gate of the Old City, and Böyük Qala Street inside; the crossing of Neftçilər Avenue to the seafront; the square at 28 May station; Mehdi Hüseyn Street up to the Flame Towers. Coordinates, photos and dates: `docs/research/07-baku-photos.md`.
2. **Evidence** at each: an official record not used for that property, or dated, openly viewable photos. Write the date.
3. **Compare**, in this order:

   | Check | Right means |
   |---|---|
   | Allowed directions and access | exact |
   | Bikeway type on each side | exact |
   | Signal, stop or nothing; which approaches | exact |
   | Number of travel lanes | exact |
   | Grade over the block | within 1 percentage point |
   | Kerb-to-kerb width | within 1 m |
   | Building height at the street | within 2 m, or one storey if undated |
   | Tracks, trees, parking | present on the right side |

   No local rider is available to check in person. Use two independent kinds of evidence for each "exact" row, prefer photos under two years old, and mark a place `unverified` if you have only one. Unverified is not a pass.
   **Where a city has no records (Baku)**, evidence is a dated open photo (Wikimedia Commons, KartaView) or the transport agency's own dated news with its pictures; ask its site one page at a time. For grade, a height source kept out of the ground and its band. Look and link, never store or trace. Not Google, Bing, Apple or Yandex, looking included. The dry run settled 1 of 56 exact rows: expect most to stay `unverified`, and say so.
4. **Classify**: source / pipeline / rendering / out of date / unknown shown as known.
5. **Report** wrong, unverified and checked counts for each row, with a table of places. Fix the cause in the pipeline, never in the built pack. Report source errors to the source.

The tolerances are starting targets. Change them with a reason, not to pass.
