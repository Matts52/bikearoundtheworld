# Cycle 4: Baku, stage 0, decide

Goal: on ten streets between 28 May station, the Old City and the Flame Towers, choose the ground a rider will climb, and settle the area, the licences, the law and the means of checking, before a Baku pack is built.

Stage 0 of [the Baku lifecycle](baku-lifecycle.md). Scoped 2026-12-27 by the `game-director` agent. Runs beside [cycle 5, stage A](cycle-5-baku-a.md).

## Gate G0: go, and what that does not mean

**Go, 2026-12-27.** Matt asked for the whole cycle to be run and Baku to be put in the game. The main session took that as "go: build hills from rough heights, every hill marked as an estimate".

**Matt has not ridden any of the ten streets.** Item 0-3 is not done. Nobody may write that he approved the hills.

The lifecycle asked for four things before "go". None was there when this was written:

| Asked for | On 2026-12-27 | What it still stops |
|---|---|---|
| Matt would ride these hills | **Not ridden, not asked on a real street** | Nothing in the build. His ride can still send Baku back: see 0-3 |
| Every source has a verdict | Summaries read, no licence | **No pack is built from a source whose row in CHORE-1 is open** |
| The dry run says Baku can be checked | Not run | If it cannot, that goes to Matt in plain words. The bar is not lowered |
| The law's main questions are answered | Not read | No rule goes into traffic or into the words for Baku without its article |

Also decided for Matt, open for him to change: names in Azerbaijani on signs with English beside them in panels; the centre widened to hold the Flame Towers and 28 May station; letters drafted and never sent.

## Items

| ID | P | Item | Accepted when |
|---|---|---|---|
| 0-1 | 0 | The area and the audit: [CHORE-4](../chores/chore-4-baku-in-the-data-audit.md) | `npm run data:audit -- --city baku --write` finishes in under a minute and saves its counts. A check in the script finds 28 May station, the Maiden Tower, "Tower 1" to "Tower 3" and both ends of the funicular inside the area, each at least 100 m from the edge. The reason for each edge is written down. `npm run data:build` still builds the other two cities, byte for byte |
| 0-2 | 0 | The ground spike: [FRQ-11](../frq/frq-11-hills-from-rough-heights.md) part 0 | One table for the ten named streets: the crude fit of [research 7](../research/07-baku-data.md) and at least two others. For each: share of points where a height source **kept out of the fit and out of the band** agrees on grade within 1 point, share steeper than 8%, changes between up and down per km, points below the sea, climb of Mehdi Hüseyn Street. One method is named for stage B, and it beats the crude fit on the first number with no point below the sea. If none does, the table says so and stage B uses the crude fit with a wider band |
| 0-3 | 0 | **Matt rides the hills. OPEN, for Matt** | In the first build of Baku he can open, he rides from 28 May station to the Old City, then up Mehdi Hüseyn Street to the Flame Towers. For each he says whether he would ride it again and whether the hill felt like a hill. His own words and the date are written here. Only he can close this |
| 0-4 | 0 | The licences: [CHORE-1](../chores/chore-1-licences-for-baku.md) | Every row says use, check only or out, with the clause quoted and linked. ADR 0004 is proposed, and says which height source gives the value, which sets the band and which only checks |
| 0-5 | 0 | The law: [CHORE-2](../chores/chore-2-read-the-law.md) | Questions 1, 2, 5, 6 and 7 each have an article, its Azerbaijani words and a translation, or "not found" with where we looked. The version read is named: a change takes effect on 1 January 2027 |
| 0-6 | 0 | Can it be checked: [CHORE-6](../chores/chore-6-checking-without-official-records.md), the dry run | Five hard places: Azneft roundabout, İstiqlaliyyət Street's track, Bülbül Avenue's lane, an Old City gate, Mehdi Hüseyn Street. For each: links to open photos with dates, and which rows of the `fidelity-check` table they settle. Then one number, rows settled out of rows tried, and a yes or no |
| 0-7 | 0 | The ruling on unknowns: [FRQ-13](../frq/frq-13-a-mostly-unknown-city.md) part A, then pictures for part B | The ruling says how an unknown limit is scored, how routes treat it and what an unsigned junction says, with sources and what was rejected. By its rule, a street that loses its limit never scores lower than before. Three pictures of a mostly unknown map, of different kinds, the long shot among them. One is named for stage B, the other two are kept for Matt |
| 0-8 | 0 | Allowances for a third city | Numbers for download, time to first pedal, median and 99th percentile frame, and memory, each with the measurement it was taken from, in this record before a Baku file is added to `src/render` |

## Design

**The slice.** Ten streets, as FRQ-11 lists them: Neftçilər Avenue, Nizami, Rəşid Behbudov, İstiqlaliyyət, Azərbaycan Avenue, Niyazi, Lermontov, Mehdi Hüseyn, Böyük Qala, Bülbül Avenue. The part of the loop: **scout** (is this climb and this level honest?) and **ride** (is the hill worth pedalling?).

**Changed from the proposal**

| Item | Change | Why |
|---|---|---|
| 0-2 | One source is kept out of the band as well as out of the fit | FRQ-11 lets the second and third sources set the band, then passes a block if the second source lies inside it. That check would pass itself. Suggested: Copernicus gives the value, SRTM sets the band, AW3D30 only checks. ADR 0004 decides, after the licences |
| 0-3 | No throwaway ride with a switch between grounds (lanes 0i and 0k). Matt rides the first real build instead | The switch was to help him decide "go", and "go" is already taken. What is lost: he does not feel two fits side by side |
| 0-7, 0-8 | From P1 to P0 | Stage B draws unknowns on half the map, and no lane may start without an allowance |
| CHORE-3 | Out of the items. Drafts are written beside 0-5 | Nothing waits for them and no agent may send them |
| CHORE-11 | No new agent. A session with a browser reads the law | One city does not justify it yet. The chore allows this answer |

**Order.** 0-4 comes before any height enters a pack. 0-5 comes before the last words of 0-7. Everything else runs side by side.

**If a part fails**

- Copernicus may not be shipped: fit SRTM, and make the table of 0-2 again on it.
- The law cannot be read: "not known" on screen, cautious cars, no default limit called law.
- Matt does not like the hills: the flat city by the sea only, or Baku stays hidden. Either is one change ([A-7](cycle-5-baku-a.md)).

## Not this cycle

- A Baku pack, or any code of the spike kept.
- Sending letters, asking a local, editing the map.
- Laser points from orbit, if they need an account. The table then says they were not used.
- Any claim that Baku's grades are within 1 point. No true grade exists to compare with.

## Result

Written 2026-12-27 by the main session, from the pages linked here. No gate critic has read this record.

| Item | Result and evidence |
|---|---|
| 0-1 | Done, commit 49e3569. No speed limit on 58% of street length, nothing mapped at 79% of junctions ([research 7](../research/07-baku-data.md)) |
| 0-2 | Done. Copernicus, fitted to the streets: within 1 point of a source kept out at 51% of blocks, against 36% for the crude fit, and no point below the sea ([research 7, heights](../research/07-baku-heights.md)). The same method in San Francisco is within 1 point of the laser survey at 55% of blocks, 2 points at 79%. **An estimate, and shown as one** |
| 0-3 | **Open, for Matt.** There is no verdict on the hills yet |
| 0-4 | Done: every source has a verdict in [CHORE-1](../chores/chore-1-licences-for-baku.md). Matt chose Copernicus, knowing that whoever publishes takes on its liability. That its terms fit beside ODbL is our own reading, not a lawyer's |
| 0-5 | Done: the law itself was read and the eleven questions have an answer ([research 7](../research/07-baku-data.md#the-law-read-at-the-source)). A new law is before parliament |
| 0-6 | Done, and the answer is **no**: open photos settled 1 of 56 exact facts at five hard places ([research 7, photos](../research/07-baku-photos.md)). The bar was not lowered. The main session chose to go on with Baku marked "Not checked on the street"; Matt can still stop it |
| 0-7 | Done: [the ruling](../design/baku-safety-ruling.md) with three amendments, and [the picture of a mostly unknown map](../design/baku-unknown-and-estimated.md). One designer chose the picture |
| 0-8 | Done, below |

**Allowances for Baku**, set before a Baku file was in `src/render`, from San Francisco's and Saskatoon's last recorded numbers:

| What | At most |
|---|--:|
| Median frame, 99th percentile, WebGPU | 10.0 ms, 24 ms |
| Downloaded by the first pedal | 3 MB |
| First pedal at 50 Mbit/s | 4.6 s |
| Script memory at the first pedal | 92 MB |
| Simulation step, normal traffic | 1.0 ms |
| The other two cities | the same downloads but for 0.05 MB of code; median frame within 1 ms |

Speed: nothing of Baku was measured in this stage, as there was nothing to measure.

Not tested: any grade against a true one, as none exists. Any fact on the street.

Surprises: the law makes a bikeway beside the street compulsory, which changed every route. The first address we had for the law was another document. The main session first chose NASADEM for the heights; Matt chose Copernicus instead.
