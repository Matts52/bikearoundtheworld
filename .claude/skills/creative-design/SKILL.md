---
name: creative-design
description: Find original ideas and turn them into something that feels good to ride, from a moment in play to three versions the player can compare. Use for open design questions, when a part of the game is dull, or when every idea so far is the usual one.
---

# Creative design

For questions with no known answer: what would make this worth doing, why is this dull, what should this be? Not for bugs, wording or a setting: write the spec.

Reasons and sources are in `docs/research/06-creative-design.md`. In short: first ideas are everybody's ideas, a model left alone keeps having the same ones, people choose the safe idea over the new one, and only a person can feel whether it is good. Each step answers one of these.

Run it from the main session, which can start other agents; the `game-designer` agent does the designing. Copy `docs/design/TEMPLATE.md` to `docs/design/TOPIC.md` and fill it in as you go.

## Find the question

1. **Start from a moment.** Something Matt said, or something seen in play with the `run-game` skill. If there is neither, ask him what last bored or annoyed him. Then write the goal as a feeling, not a feature: "When ..., the rider feels ..., because ...". Name one or two kinds of fun (sensation, fantasy, story, challenge, company, discovery, expression, unwinding) and the need behind it (choice, skill, connection).
2. **Frame it three ways.** Write the question as it was given, and the two things in it that pull against each other. Then three times: "What if this were a ...?" Keep two. If a later idea shows that the question was wrong, change the question and say so.

## Find ideas

3. **Empty the obvious.** Write the first ten ideas and name the kinds they fall into. These are the **usual kinds**. They are not banned from the end result, but every new idea must be of another kind.
4. **Widen.** `npm run design:deal -- "topic"` deals six hands: a rider, a limit, a move and a source. Start a separate `game-designer` agent for each hand. Give it the goal, the two frames, the usual kinds, its own hand and this, and nothing from the other hands:

   > Think as this rider, inside this limit, with this move, borrowing from this source. Write eight ideas as titles only. Be wild, unconventional, even absurd, and stay out of the usual kinds. Then revise the list once: bolder, and no two alike. Only then add a sentence to each: what the rider sees, does and feels.

   - Never repeat one prompt without different hands, and never ask for "bolder" twice. Both make ideas more alike.
   - Two hands that open with the same idea did not take: replace one from `--round 2`.
   - The riders are there for range. The game is still for its first player.
   - Without separate agents, play one hand at a time, all titles first, and record that the hands were not independent.
5. **Cross them.** Put the ideas in a grid: where it happens (before the ride, riding, stopped, afterwards, outside) by kind of fun. Fill two empty cells. Join pairs that are better together.

## Choose

6. **Choose three, cost last.** Go through all ideas once for each question, not idea by idea:
   1. Rules, yes or no: those in `CLAUDE.md` and `docs/prd/01-product.md`, plus comfort, keyboard and gamepad. Try to repair an idea before dropping it. Ask the `cycling-safety-expert` agent about anything near traffic.
   2. Feeling, 0-3: would it give the goal?
   3. New, 0-3: how far is it from the usual kinds?
   4. Cost: only to choose between equals.

   The `game-director` agent, not the author, then takes three of different kinds: the **best fit** (most feeling), the **familiar one with one new thing**, and the **long shot** (newest that passes the rules). The long shot stays even if it makes everyone uneasy. That is what the next step is for.

## Make it feel good

7. **Try all three before judging any.** The `gameplay-engineer` agent makes the roughest version of each that can be felt, on a branch, on the same street with the same seed, with a switch in the address bar. What cannot be ridden yet becomes a row of pictures. Polish none. Write down what surprised you: it may change the question.
8. **Matt rides all three**, with nothing explained first. Then ask: What did you notice? When did it feel good, and when not? Which one do you want in tomorrow's ride, if any? "None" sends you back to step 2, not to more polish.
9. **Shape the one he wants**, in three passes, each with numbers (ranges, curves, timings) marked as guesses. After each fix, he rides again.

   | Pass | Ask |
   |---|---|
   | Tune | Does it move and answer as the rider expects, every time? How long from key to answer? |
   | Amplify | Is what matters seen and heard, and nothing else? Still clear without sound, and with reduced motion? |
   | Support | Does the game help with what the rider meant? How early, late or near still counts? |

10. **Hand over**: the spec to the `sdlc-cycle` skill, the verdict in Matt's own words, and the ideas not used, kept in the record for next time.

An agent may say what it expects and whether something can be read or reached. It never says that something is fun or feels good.

Stop after two rounds of hands. If nothing beats the usual ideas, take the best usual one and say so.
