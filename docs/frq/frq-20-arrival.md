# FRQ-20: Arrival as the reason for the ride

Status: withdrawn 2026-12-28: the player took route planning out. Before: requested 2026-12-27. From the player's ask for "a better designed experience"; the parts below are a playtest's reading, to be confirmed ([critique](../critiques/cycle-3-design-and-feel.md), [direction](../design/experience-direction.md)). Requirements: ROUTE-2 (compare), ROUTE-4 (say what the lower-stress way costs), ROUTE-3 (GPX), EXPL-1. Size: medium. Continues backlog item 19, "arrival's many buttons". Owners: `game-designer` agent to design, `gameplay-engineer` agent to build, `cycling-safety-expert` agent for every word about how the ride went.

## Request

The product's promise is to "leave with a route you trust". The arrival screen is where that is kept or lost. It should show the route, say in one sentence what the choice cost and saved, and make the next step obvious.

## Today

Commit `de14df6`. Picture 3 in [the sheet](../critiques/pictures/cycle-3-design-hills-arrival.jpg). The ride stops the moment the rider is within 9 m of the end, and a panel opens:

- "You made it: The Wiggle", and four numbers: 1.1 mi ridden, 268 ft climbed, 7 min riding, 94% "calm or easy, by what is known".
- "Hardest part: Duboce Avenue", with its reason.
- A table, this way against the lower-stress way: distance 1.1 and 1.2 mi, climb 267 and 108 ft, steepest 27% and 9%, time by e-bike 5 and 5 min, on busy streets 360 ft and 0 ft.
- "What the street taught": the teaching notes met, as a list.
- "You have now ridden 1.0 mi of streets", in small print.
- The warning about riding it for real, in small print.
- Four buttons: "Change this route" (the main one), "Ride it again", "Try the lower-stress way", "Done".

The facts are right and honest. But the finding that the way round costs a tenth of a mile and saves 160 ft of climbing and every foot of busy street is four cells of a table. There is no picture of the route, no profile of the hill, nothing to show that streets ridden add up, and the main button leads back to the planner.

## Scope

1. **A moment before the panel.** The rider rolls to a stop and puts a foot down, and the place is named. With reduced motion: a still.
2. **The route drawn.** A small map of the line ridden, in the stress colours and patterns of the big map, with the hardest part marked. Under it the height profile. When there is another way to compare, both are drawn, the other one thin.
3. **One sentence.** Worked out from the numbers, for example: "The way round is 0.1 mi longer. It saves 160 ft of climbing and all 360 ft of busy street." When the ways are the same, it says so.
4. **What the ride was like, without a score.** Repeated notes are gathered: "Stop signs: 2 of 5 ridden through". A ride with no touches and every stop made is told so in plain words. No stars, no points, no time to beat.
5. **What adds up.** Streets ridden in this city, as a bar and a number, and places found. One press shows them on the map.
6. **One next step.** The main button is the most useful thing left: "Try the lower-stress way" after a first ride by another way; "Take it outside: save the GPX" once both have been ridden; "Change this route" when the player made the route. The others are quieter, and there are three at most.
7. **Keep it.** A route the player made can be saved here by name.

## Watch out

- Say "lower stress", with the reason and the data's date. Never "safe". The warning before riding it for real stays, at a size people read ([FRQ-23](frq-23-text-and-contrast.md)).
- **Never reward dangerous riding.** Nothing here is better for being faster. Part 4 needs the safety expert's agreement that naming a careful ride is not a score in disguise.
- "By what is known" and "at least" carry real meaning: unknown facts are not calm. Keep them, in plainer words (backlog item 19).
- No meaning by colour alone on the small map and the profile.
- The panel fits at 1280 by 720 with larger text, and scrolls rather than hiding a button.
- Rides and routes already saved still open.

## Done when

- A person shown the arrival screen for ten seconds can say which way had less climbing and less busy street. **Only a person can show this.**
- The screen has a map of the ride, a profile, the sentence, and one main button that changes with what has been ridden.
- `npm run play:menus` passes at all six sizes, by keys and by a simulated gamepad.
- The safety expert has read every new line.
- Matt says he would ride the other way after seeing it, or says why not.

## Questions for the player

- After a ride, what do you want first: the comparison, the map, or just "again"?
- Is being told "every stop made" welcome, or does it feel like being marked?
- Should the streets you have ridden be something to complete?
