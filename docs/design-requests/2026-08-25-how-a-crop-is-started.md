# How should I start it?

**A record of what was asked on 25 August 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Raised 2026-08-25, against `scenario-plant-list.html`, `scenario-add-planting.html` and `scenario-onboarding.html`.

The captain settled it on 25 August 2026, section 11 of `data/trellis-captain-decisions/2026-08-24-mvp-scope-and-garden-spaces.md`.

> "this app is supposed to help our user grow a dream garden from 0 to end. So we need to make sure that the whole process takes account. Everything that the user will come across during the garden life. This means that they may need to start from trays to sow seedlings and then transplant them into pots, or they'll sow directly from seeds, but this should be recommended based on what the user's preferences are or that the AI asks them, on top of that, based on their geolocation climate."

Until this landed the product decided it and never said so.
`sourceForPick` read how the crop was reached on the plant list, so a crop taken off the shortlist was a seed and a crop taken through "Grow it anyway" behind a closed window was a bought plant.
`raisedUnderCoverFor` then read the crop record, which settles it for nineteen of the thirty-five and cannot for the other sixteen.
Those sixteen were written with `plantings.raised_under_cover` absent, and whichever of the two sowing jobs the gardener answered first, months later, is what settled it.

So the gardener is asked, once per crop the product can genuinely plan more than one way, with the product's recommendation and its reason said first.
This is what that needed and the design system does not publish.

Nothing new is drawn and no token moves.
The question is the choice screen step 3 already draws, the refusals are the ruled statement `PlantCard` already draws for a crop nobody picked, and the line under the answers is the note every question in this flow already carries.

## Where it sits

**Setting up:** inside step 7, after the shortlist, once per crop with a choice behind it.
It is deliberately not a step of its own: adding one would renumber the kicker on all seven screens, and the number a gardener is promised at step one would then change with what they ticked.
So the counter still reads `7 of 7` while the questions are asked, and `totalSteps` is untouched.

**Adding a plant:** in place of the shortlist on the screen the control already opened, with the same absence of a counter that screen already has.

**Adding a bed:** the same as setting up, before the name it asks for.

## 1. The question

```
How should I start the basil?
```

Named per crop, because the screen is drawn once per crop and the crop is the whole of what tells one from the next.

**What is asked:** the wording, or confirmation of it.

## 2. The recommendation, said before the question

One or two sentences over the answers, in the agent's own voice, because `component-inputs.html`'s prime directive is that the agent supplies the judgement and the gardener supplies the answer.

```
I would start it in a tray. That gets it going on 22 Mar rather than 3 May.
I would sow it where it will grow. It is the only sowing this crop takes here.
I would buy it as a young plant. There is no sowing of it left here this year; the last one closed on 7 June.
I would sow it where it will grow. Both start on the same day, and this way is one job rather than three.
```

Four reasons and no fifth, because the engine publishes four.
Every figure in them is read: the two days come off the crop's own curated windows against the guarded climate cell, and the day a sowing closed is the same day the shortlist and the held reasons already name.

The third of those four has a dateless twin, for a crop whose every sowing was out of reach for a reason with no day on it:

```
I would buy it as a young plant. There is no sowing of it left here this year.
```

A fifth sentence is added, after the reason, wherever the crop could be sown where it will grow and today's forecast says the ground is under what its record asks for:

```
The ground is not warm enough for it today, so I would hold the seed until it is.
```

It is a fact about that route rather than about the recommendation, so it is drawn whichever route is recommended: a gardener choosing the bed has to hear it before they choose rather than finding a card that never arrives.
Nothing is said where nothing has measured the ground, which is the whole of setting up, because there is no forecast until the garden exists.

**What is asked:** the four reasons, the soil sentence, and whether the recommendation belongs above the answers or beside the marked one.

## 3. The answers

```
Start it in a tray
Sow it where it will grow
Buy it as a young plant
```

Three at most and never fewer than two, because a crop the product can plan exactly one way is settled without being asked about.
The recommendation is marked, in the shape the compass at step 4 already lands on south: the body names one route in words, and a list with nothing marked under it would be one screen stating two answers.

The words are deliberately not the enumeration's.
`sow_indoor_transplant` and `direct_sow` are what a curator writes; a tray and the bed itself are what a gardener sees.
_Where it will grow_ rather than _the bed_, because the container may be a pot or a grow bag and the phrase has to be true of all three.

**What is asked:** the three labels, or confirmation of them.

## 4. A route the product could not plan

Named, said in one line, and given the reason it is not on offer.
It is a statement and never a control, because a control that does nothing is its own defect and the product suggests rather than gates: there is nothing here to overrule, because there is no plan behind it to take.

```
Buy it as a young plant
A young plant somebody else raised, brought home and planted out. I cannot work out when the plants would need to be home.
```

The first sentence is what the route means, and it is the same three lines whichever reason follows them:

| Route                     | What it means                                                                        |
| ------------------------- | ------------------------------------------------------------------------------------ |
| Start it in a tray        | Sown in a tray somewhere sheltered, hardened off over a fortnight, then planted out. |
| Sow it where it will grow | Sown straight into the bed, pot or bag it will grow in.                              |
| Buy it as a young plant   | A young plant somebody else raised, brought home and planted out.                    |

The second is why it is not on offer, and there are six:

| Why                                                      | What it says                                              |
| -------------------------------------------------------- | --------------------------------------------------------- |
| The record never names it                                | This is not how this crop is grown.                       |
| A figure it rests on is marked low confidence            | I do not know enough about this crop to plan it that way. |
| Its window has shut for the year                         | The last day for it here this year has gone.              |
| Nothing here is a final position                         | Nothing here is somewhere it could grow to full size.     |
| No curated way out of the tray                           | I have no way to get it from a tray into the ground here. |
| Neither figure a bought plant is dated from is published | I cannot work out when the plants would need to be home.  |

It is drawn as the ruled card with no rule down its edge, which is the system's own third case: `growth` is a fact about the season and `late` is a crop that runs past one, and a route simply not on offer is neither.

**What is asked:** the six sentences, and whether the card is right for this or whether the system would rather draw a row.

## 5. The line under the answers

```
This is my suggestion. Whichever you pick, I will plan the whole way through it.
```

Section 8 said in the gardener's own words.

**What is asked:** the wording, or confirmation of it.

## 6. The screen with no crop to ask about

```
I have lost track of that crop
I do not have a record for one of the crops on your list, so I cannot say how to start it.
```

Unreachable by anything a gardener can do, because the ticks come off the catalogue.
Written all the same, because a screen with nothing to draw states the absence rather than rendering nothing under a working progress bar and a working way forward, which is how a whole route stayed invisible through nine slices.

**What is asked:** confirmation, or the system's own words for it.

## 7. The one control that moves, and the one rule that bends

The shortlist's own control ends setting up.
Where routes are still to be asked it steps forward instead, reading `Next`, and the last route question carries the control that ends the flow.

That makes the last route question the one screen in the flow whose choices mark without moving on, which is the rule `QuestionFoot` already states about the counting panel, said about a different screen for the same reason: a choice cannot be the way forward on a screen whose way forward plants the garden.

**What is asked:** whether that is the right shape, or whether the system would rather the ending control stayed on the shortlist and the route questions came before it.

## What was not built, and why

**A preference.**
Section 11 says the recommendation reads "what the user's preferences are".
Nothing in the product stores a gardener's preference about starting crops, and inventing one would be a column, a screen and a decision about whether it is per garden or per account.
The recommendation reads the crop record, the climate cell and the forecast, and the gardener's answer is what stands.
A stored preference would sit in front of the recommendation rather than replacing it, and it is the captain's to ask for.

**A container size on the potting-on card.**
`pot_on` was a declared task family with no template at all, so no potting-on card could ever be generated and the step between a tray and the bed was the one part of the route the product did not carry.
It has a template now, dated from figures the curated records publish.
It states no pot size, because no curated field publishes the intermediate container: `suitability.container_volume_min_l` is the smallest container the crop grows to harvest in, which is the final position rather than the one it is potted on into.
Stating it would be the product inventing a figure.

**What is asked:** whether a potting-on card that names no size is worth drawing, or whether the curated schema should gain the field first.

**A photograph of the question.**
The visual harness has no surface for this screen, so the system is being asked to read it off this file rather than off a picture.
The reason is the fixture rather than the screen: the harness ticks whatever the shortlist offers on the day the shutter opens, and whether any of those crops carries a route question moves with the day.
Measured over the 2027 Minneapolis year, one of them does on 227 of the 242 days the shortlist offers anything, and on the fifteen days from 16 to 30 August none does, which is where today falls.
So a surface added now would photograph the screen stating it has nothing to ask.
Giving it a stable picture means pinning a crop the way the fixture gardens pin theirs, and that is a decision about the fixture rather than about this question.
