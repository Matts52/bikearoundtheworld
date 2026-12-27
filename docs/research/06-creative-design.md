# Research 6: How to find ideas that are new and feel good

Read December 2026. **Recommendation: a fixed order of steps that opens wide twice and narrows twice, with the variety dealt from a deck of cards, three rough versions side by side, and a person as the only judge of feel.** It is built as the `creative-design` skill, used by the `game-designer` agent.

Our designer is a language model, so two bodies of research count: how people design, and how models do. Where they disagree, the second wins.

How each source was read: **P** the paper or page itself, the parts used here; **A** its abstract; **S** what others say about it.

## How designers work

| Idea | What was found | In our process |
|---|---|---|
| Open, narrow, open, narrow | The [Double Diamond](https://www.designcouncil.org.uk/our-resources/the-double-diamond/history-of-the-double-diamond/) (2004) wrote down what design teams already did: first find the right question, then the right answer (S). A map, not a proof | Steps 1-2 for the question, 3-6 for the answer |
| Question and answer change together | Seen in a study of [nine experienced industrial designers](https://research.tue.nl/en/publications/creativity-in-the-design-process-co-evolution-of-problem-solution/) (A) | A late idea may rewrite the question |
| Framing | Dorst puts [framing, and making new frames](https://opus.lib.uts.edu.au/handle/10453/18751), at the core of design (A) | "What if this were a ...?", three times |
| The material talks back | [Schön](https://hci.stanford.edu/publications/bds/9-schon.html): you make a move, it surprises you, and you learn what the problem was (P, an interview) | Write down what surprised you in each try |

## Getting past the first idea

- **Examples trap people.** Over [43 design studies](https://eld.bl.uk/catalog/100081707150_0x000001), examples led to fewer kinds of ideas, though newer ones. One single, uncommon example helped most (A). So a hand holds one source, not a mood board.
- **Later ideas are more original.** This is an [old and steady finding](https://pure.psu.edu/en/publications/why-do-ideas-get-more-creative-across-time-an-executive-interpret/) (A). So the first ten are written down and left.
- **Some limits help.** A review of [145 studies](https://openaccess.city.ac.uk/id/eprint/20459/) suggests an upside-down U: too few limits make people complacent, too many discourage them (P). So one limit a hand.
- **Near or far inspiration? Unsettled.** On OpenIDEO, over 12 problems, ideas built on [nearer sources](https://www.hcii.cmu.edu/news/think-outside-box-not-so-fast) were shortlisted more often (P, a news page); other studies find that far ones bring more novelty (S). So half the sources are near and half far.
- **Groups talking lose ideas**, mostly because [people wait for each other](https://www.uni-muenster.de/imperia/md/content/psyifp/aeechterhoff/wintersemester2011-12/seminarthemenfelderdersozialpsychologie/08_diehl_stoebe_productivityloss-brainstorming_jpsp1987.pdf) (P). So hands are played apart and joined later.
- **SCAMPER** (swap, combine, adapt and so on) gave [60 service experts](https://web.mit.edu/~mcyang/www/papers/2014-morenoEtal.pdf) newer ideas, but was not shown to free them from their first ones (A). So "moves" are one card in four, not the method.

## When the designer is a language model

Models have good ideas, but the same ones each time. A [2026 study](https://arxiv.org/pdf/2607.27553) by Terwiesch and others measured how different the ideas in a set were, for student products under $50, with GPT-4o as the model (P):

| How the ideas were made | Spread |
|---|--:|
| People | 0.773 |
| Model, a random ordinary persona each session | 0.757 |
| Model, solving a problem that a person picked | 0.739 |
| Model, a random practical limit each session | 0.735 |
| Model, titles first, then revised to be bolder and different | 0.698 |
| Model, simply asked | 0.679 |
| Model, told twice to make each idea bolder | 0.575 |
| Model, one idea per session, same prompt | 0.452 |

- **Why it works.** [Deng, Brucks and Toubia](https://arxiv.org/pdf/2602.20408) find two causes: every session starts from the same place, and then sticks to its own first ideas. Personas cure the first and make the second worse; titles first, then one revision, cures the second. Together they beat people on spread. Ordinary personas did at least as well as famous creative ones (P).
- **Human methods do not carry over by themselves.** In [IDEAFix](https://arxiv.org/pdf/2606.00875), short prompts asking for wild, unconventional ideas outside the usual categories tended to beat prompts built on SCAMPER, C-K theory and Design Thinking (P). So step 4 is a short, blunt prompt, and the theory decides the order of the steps, not the wording.
- **A model cannot choose its own variety.** Our reading of the above, not a tested claim. So a script deals the cards, and the same topic gives the same hands.

## Choosing

People are poor at picking their own best ideas. In one [thesis study](https://dspace.library.uu.nl/bitstream/handle/1874/7404/full.pdf) the choice was "not really better than chance" (P). They lean to what is feasible, even though [new ideas need not be less feasible](https://par.nsf.gov/servlets/purl/10066180) (P, citing others). Asking outright for originality helps, but [people like their choice less](https://informahealthcare.com/doi/full/10.1080/10400419.2017.1303308) (S). So cost comes last, someone other than the author chooses, and one long shot always goes through.

## Feeling good

- **Start from the feeling.** [MDA](https://users.cs.northwestern.edu/~hunicke/MDA.pdf): designers build rules and players meet feelings, so design from the feeling back. It names eight kinds of fun to use in place of "fun" (P).
- **Choice, skill, connection.** Across [four studies](https://www.rochester.edu/warner/lida/wp-content/uploads/2022/11/02bfe513dd59366750000000.pdf), a sense of choice and of skill went with enjoyment, and both went with controls that feel natural. In online games, connection counted too (A).
- **Feel is made in three ways.** A [survey of over 200 sources](https://arxiv.org/pdf/2011.09201) sorts it into tuning how things move, amplifying what matters, and supporting what the player meant (A).
- **New, but still recognisable.** In three studies people preferred [new designs as long as they stayed typical](https://research.vu.nl/en/publications/most-advanced-yet-acceptable-typicality-and-novelty-as-joint-pred/) of their kind (A). So one of the three is a familiar thing with one change.
- **Make several, then ask.** In a test with [33 people making web adverts](https://hci.stanford.edu/publications/2010/parallel-prototyping/ParallelPrototyping2010-submitted.pdf), those who made several before hearing any criticism did better than those who went one by one, and took criticism better (P). [Physical prototypes](https://edrl.engr.wisc.edu/wp-content/uploads/sites/142/2022/02/Murphy2022_Article_ComparingParallelAndIterativeP.pdf) gave a similar result (A).
- **Fix and ride again.** [RITE](https://en.wikipedia.org/wiki/RITE_Method), from Microsoft's game studios, changes the design as soon as a problem is clear, then tests again (S).
- **A model cannot stand in for the player.** Over 12 real click tests, a model's clicks were spread [differently from people's in 53% of tasks](https://arxiv.org/pdf/2605.18302), and personas did not fix it (P). So agents never report that something is fun.

## Left out

- **C-K theory and TRIZ:** heavy, and no better for models than a blunt prompt in most measures; TRIZ came closest.
- **Breaks to let ideas settle:** they [help people](https://pubmed.ncbi.nlm.nih.gov/19210055/) (S). Nothing found for models.
- **Simulated users as judges:** see above.

## What we do not know

- Nobody has tested this process as a whole. Each step has a reason; the sum has none yet but our [first trial](../design/exploration-rewards.md).
- The model studies used mostly GPT models and one-line ideas for products and services, not Claude and not games. That it carries over is assumed.
- "Spread" is distance between texts. It says nothing about whether an idea is good.
