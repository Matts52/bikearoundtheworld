# Research 8: Design and feel

Read 2026-12-27, beside a playtest of commit `de14df6` ([critique](../critiques/cycle-3-design-and-feel.md)). **Recommendation: keep the game's honesty and its one-press start, and spend the next cycles on five things the published guidance agrees on and the game does not yet do: say that it is working, teach one thing at a time, show less while riding, let the hill and the speed be felt, and end the ride on the reason for it.** The plan that follows from this is in [the experience direction](../design/experience-direction.md).

## What was read, and how well

"Page" means the page itself was fetched and read. "Summary" means only a search result's summary was seen, so the claim is weaker and nobody should quote it.

| Source | What it says that matters here | Read |
|---|---|---|
| [Nielsen, response time limits](https://www.nngroup.com/articles/response-times-3-important-limits/) | 0.1 s feels instant. Up to 1 s the user's train of thought holds, and past it the system must show it is working. 10 s is the limit of attention, and longer waits need a percent-done sign | Page |
| [Xbox Accessibility Guideline 101, text](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/101) | Smallest default text on a PC: 18 px at 1080p, 36 px at 4K. Let the player scale text up to 200%. Lines of 80 characters at most, line spacing of 1.5 | Page |
| [Xbox Accessibility Guideline 102, contrast](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/102) | 4.5 to 1 for text and important interface parts, 3 to 1 for large text, 7 to 1 in a high-contrast mode. Over a moving picture, measure against the worst background, or put a solid panel behind the text | Page |
| [Xbox Accessibility Guideline 117, motion](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/117) | Let players turn off camera shake, bob and blur, change the field of view, and stop the camera moving by itself | Page |
| [Game Accessibility Guidelines, full list](https://gameaccessibilityguidelines.com/full-list/) | Basic: start without several menu levels; readable default text; no essential information by colour or by sound alone; interactive tutorials. Intermediate: reminders of controls and of the current goal during play; help in context; no essential temporary information outside the eye-line; an interface that can be resized | Page |
| [Tilford, "Perceiving without looking"](https://www.gamedeveloper.com/design/perceiving-without-looking-designing-huds-for-peripheral-vision), Game Developer, 2016 | The corner of the eye reads brightness, movement and one big shape. It cannot read a line of words or small colour codes. So: few, large, plain elements; bars, not sentences; movement only to call attention | Page |
| [Peacocke and others, 2018](https://www.yorku.ca/mack/ec2018.html), Entertainment Computing 26 | In a controlled comparison of ways to show where to go, a line drawn in the world did best, a corner map came close, and a compass did worst | Page, cut short: only the paper's own summary is relied on |
| [Furth, Level of Traffic Stress](https://peterfurth.sites.northeastern.edu/level-of-traffic-stress/) and its [criteria tables](https://peterfurth.sites.northeastern.edu/files/2014/05/LTS-Tables1.pdf) | The source of the game's stress levels. For a one-way street "number of lanes should be doubled, and the street treated as though it has a median". Table 4, mixed traffic: up to 25 mph is level 1 or 2 with 2 or 3 lanes, 3 with 4 or 5, 4 with 6 or more | Page and tables |
| [Apple, onboarding for games](https://developer.apple.com/app-store/onboarding-for-games/); [Unity, first-time experience tips](https://unity.com/how-to/10-first-time-user-experience-tips-games); [Roblox, onboarding techniques](https://create.roblox.com/docs/production/game-design/onboarding-techniques) | Teach by doing, one thing at a time, at the moment it is first needed. Let the player skip, and find the lesson again later | Summary |
| Swink, *Game Feel* (2009); Jonasson and Purho, "Juice it or lose it" (2012) | Feel comes from input, response, context and polish together. Every action should get an answer the player can see and hear at once | Summary; the book and the talk were not read |
| Hodent, *The Gamer's Brain* (2017) | Players act on what they notice. Signs tell them what is so, and feedback tells them what their action did. Both must be clear before anything can be engaging | Summary; the book was not read |
| [A study of perceived speed in third-person racing](https://rd.springer.com/chapter/10.1007/978-3-319-55834-9_14) | A wider field of view and a camera that rises with speed make it feel faster. Strong blur makes it feel slower | Summary |
| [Gutwin and others, CHI 2016](https://dx.doi.org/10.1145/2858036.2858419), on the peak-end rule in games | How a short game ends changes how players remember it, most clearly how hard it felt. The results for fun were mixed | Summary |
| [A University of Zurich master's thesis on showing steepness](https://lean-gate.geo.uzh.ch/typo3conf/ext/qfq/Classes/Api/download.php/mastersThesis/276) | Colouring the route line by steepness was read fastest and best. The height profile was the best known and the most liked | Summary |
| [Zwift's HUD refresh](https://zwiftinsider.com/hud-refresh-closer-look), 2024 | A cycling game added a close-up profile of the next 800 m whenever a climb is coming, after years of riders asking for it | Summary |
| [Shedworks on the art of Sable](https://www.gamedeveloper.com/marketing/how-shedworks-refined-the-art-of-sable-in-pursuit-of-readability) | In a flat-shaded world, light, shadow and haze are what tell the player where the ground is and how far things are | Summary |

Not found: any study of what makes a cycling game feel like cycling without a trainer, or of how to teach traffic rules inside a game without rewarding risk. Those parts of the direction are our own reasoning.

## What it means for this game

Each line ends with what the playtest saw. Details and pictures are in the critique.

1. **Say that it is working.** A press that takes more than a second must show that it was heard. The game takes 2.3 s after "Ride the Wiggle" with a bare scene and no word, and its loading bar stands still for 1.9 s. [BUG-10](../bugs/bug-10-start-shows-nothing.md), on top of [BUG-1](../bugs/bug-1-slow-first-load.md).
2. **Teach one thing when it is needed.** Every source on first minutes says so. The game shows 13 keys at once for about 12 seconds of riding and then removes them all. [FRQ-17](../frq/frq-17-first-two-minutes.md).
3. **Show less, larger, where the eye is.** A rider looks at the road. Words in a corner are not read while moving, and a card that appears for six seconds at the bottom is outside the eye-line. The game has up to seven cards at once, the reason for a street's stress in 13.6 px in the top corner, and four ways of showing the next turn at the same time. One world line plus one card is what the evidence supports. [FRQ-18](../frq/frq-18-lighter-hud.md).
4. **Let the slope and the speed be felt.** Feel is response to input: what the camera, the rider, the sound and the numbers do together. A 27% block, one of the steepest in the city, is ridden at 7 mph with a full effort bar on a street that looks level, and 35 mph downhill differs from 15 only in the number. The Wiggle's whole point is this difference. [FRQ-19](../frq/frq-19-hills-you-can-feel.md), [FRQ-22](../frq/frq-22-sound.md).
5. **End on the reason.** The end of a short session shapes how it is remembered, and the product's promise is "leave with a route you trust". The arrival screen holds the right facts in a table with small print. [FRQ-20](../frq/frq-20-arrival.md).
6. **Colour the route by what it is like.** Route planners that riders already use colour the line and show a profile. The planner draws the chosen way in one blue, which hides the stress colours it was chosen by. [FRQ-21](../frq/frq-21-route-on-the-map.md).
7. **Text and contrast to the published minimums.** Text comes in seven sizes under 16 px, the smallest 11.5, and "Larger text" stops at 125%. [FRQ-23](../frq/frq-23-text-and-contrast.md).

## Numbers to hold the game to

Proposals for [the quality PRD](../prd/02-quality.md). **Matt has not agreed them.**

| What | Number | From |
|---|---|---|
| A press shows a change | within 0.1 s | Nielsen |
| A wait says it is working | from 1 s | Nielsen |
| A wait shows how far along it is, and the bar never stands still | from 2 s here; Nielsen says 10 s at the latest | Nielsen, and BUG-1's "no block over 200 ms" |
| Smallest text at the default size | 18 px at 1080p | Xbox 101 |
| Text can grow to | 200% | Xbox 101 |
| Text and important parts against their background | 4.5 to 1; large text 3 to 1 | Xbox 102 |
| Words the rider must read while moving | one card at a time, in the middle third of the screen's width | Tilford; Game Accessibility Guidelines |
| New things taught at once | one | The onboarding sources |

## Doubts

- The text sizes come from console and PC guidance for a screen at arm's length or further. A laptop is closer, so 16 px may be acceptable there. The game's small print is 11.5 to 13.6 px, which is under either number.
- The navigation study used a shooting game on foot. A bike on streets with names and signs may differ. The corner map came close to the line in that study, so "line only" is not proven best.
- Nothing here says the game is fun. Only a person who rides it can.
