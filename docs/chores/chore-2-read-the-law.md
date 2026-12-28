# CHORE-2: Read the road traffic law itself

Status: **done in [cycle 4](../cycles/cycle-4-baku-0.md)**. **The law is read and all eleven questions are answered, 2026-12-27**, in [research 7](../research/07-baku-data.md#the-law-read-at-the-source), from [e-qanun.az/framework/3423](https://e-qanun.az/framework/3423): the address below (3615) is another document. Still to do: the `cycling-safety-expert` agent reads it, and the words and numbers in `src/world/cities.ts` point to articles. A new law is in parliament. Stage 0 of [the Baku lifecycle](../cycles/baku-lifecycle.md). Owner: the researcher of [CHORE-11](chore-11-city-researcher-agent.md), or a session with a browser. The `cycling-safety-expert` agent reads the result.

## Why

[FRQ-10](../frq/frq-10-baku.md): "Riding law is only read in the news so far." Since then two official statements were found that disagree about sidewalks ([research 7](../research/07-baku-data.md)). The law decides three things in the game: the limit where nothing is posted, who gives way where no sign stands, and where a bicycle may go.

## Where

The Law on Road Traffic, No. 517-IQ of 3 July 1998, with its changes. The official text is at [e-qanun.az](https://e-qanun.az/framework/3423). **The page is drawn by a script: a plain download gets an empty shell. It needs a browser.** Tried on 2026-12-27; the traffic police's copy gave no text either.

Known changes: [1196-VIQD](https://meclis.gov.az/documents/1196-VIQD.pdf), which defines bikeways and small electric vehicles, and [a law signed on 15 December 2026](https://president.az/az/articles/view/75510), in force on 1 January 2027, which touches Article 35.

## Questions

Each answer: the article, the words in Azerbaijani, an English translation, and the date the text was in force.

1. **The limit where nothing is posted** in a town, in a residential zone and in a yard. Has the draft for 50 km/h passed, and from when?
2. **A junction of equal streets with no sign or light: who gives way?**
3. A roundabout with no sign.
4. Cyclists: from what age on the road, where on it, and how to turn left.
5. **Sidewalks, pedestrian streets and pedestrian zones:** may a bicycle be ridden there? Pushed?
6. **Must a cyclist use a bikeway where there is one?** If so, routes must not use the road beside it.
7. **Bus lanes:** may a bicycle use one? The central box has 9.7 km.
8. Against a one-way street: only where signed?
9. What the law calls a bicycle lane, path and road. Who else may use them, and how fast.
10. Road tunnels and underpasses: may a bicycle enter?
11. How much room a car must leave when passing. Lights, helmets.

Police are said to place cyclists' rules in Articles 38 and 46.

## Done when

- Each question has its article and quotation, or "the law does not say", read at the source.
- Where a statement by police or a ministry differs from the law, both are cited and the law is used.
- The answers are in research 7, replacing "so far only in the news".
- The words and numbers for Baku in `src/world/cities.ts` each point to an article.
- The `cycling-safety-expert` agent has read it and says what it changes in [FRQ-13](../frq/frq-13-a-mostly-unknown-city.md) and [FRQ-15](../frq/frq-15-streets-for-walking.md).

## Watch out

- A translation is ours. Keep the original beside it.
- The law is changing this month. Write down which version was read.
- What drivers do is not what the law says. The game teaches the law and says that streets differ.
