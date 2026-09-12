# How much sun does it get?

**A record of what was asked on 25 August 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Raised 2026-08-25, against `scenario-onboarding.html`, `scenario-four-questions.html` and `garden-space-settings.html`.

The captain settled the shape of every onboarding answer on 25 August 2026.

> "These options that they answer with should be deterministic. For example, if you ask them how much sun do they get add multiple choice? Where they can select 0 to a few hours or a few hours to multiple hours or 8 hours plus. the reason being is that I want it to be as approximate as possible. The user won't be able to be specific, but they should be able to choose between some ranges. This holds true for any other onboarding questions. If you're not able to get specifics, they should be able to choose a vague option that we can then use to help build out their tasks."

Every question in setting up already worked that way but one, and the one is the sun.
`scenario-onboarding.html` draws "I will assume six hours of sun and correct it as things grow" against the south bearing, and says the same thing again in its own table against `I am not sure`.
Nothing in the product ever corrected it.
`sun_hours_estimate` was written as a constant on every space on every route, no surface read it back, and the shortlist narrowed a north-facing yard and a roof terrace against the same six hours.

So the gardener is asked, as question three of step 3, and the plan is built on their answer.
This is what that needed and the design system does not publish.

Nothing new is drawn and no token moves: the question is the choice screen step 3 already draws for `what is beside it` and `what is above it`, and the answer is said back as a row of the read-back's own figures table.

## 1. The question, and the line under it

The app asks `How much sun does it get?` with `Near enough on a bright day. If you have not watched it, say so and I will plan for the middle.` under it.

The line is the same reassurance the two size questions already carry, in the same voice: a gardener cannot time the sun with a watch and is not being asked to.
It says outright that the last answer is a real one, because a vague band offered without that reads as the answer for somebody who is giving up.

**What is asked:** the question and its line, or confirmation of these.

## 2. The five answers

```
Less than 4 hours
4 to 6 hours
6 to 8 hours
8 hours or more
I have not watched it
```

**The boundaries are not round numbers.**
They are the three figures the curated catalogue actually decides something at, read off `suitability.sun_hours_min` across all thirty-five records: four, on lettuce and spinach; six, on thirty-two of them; and eight, on celosia.
That is the same derivation the depth bands already use, which take their boundaries from the depths the catalogue turns on rather than from figures anybody liked.
A boundary the catalogue does not turn on would sit inside a band, and a gardener answering that band would be planned either side of a decision the records really make.

**The vague answer is last**, where every other closed question in this flow puts `I am not sure`, and it says what it will do rather than only what it does not know.

**What is asked:** the five labels, or confirmation of these.

## 3. What a band plans against, which the gardener is shown

A closed band plans at its own middle and the open one plans at its own boundary.
The vague answer plans at six hours, which is the figure the design system already published for it and the figure thirty-two of the thirty-five records ask for.

Understating is the safe direction and that is what settles both.
A crop planned short of its sun goes onto the struggling list, where `Grow it anyway` stands on every row; a crop planned over it is offered as one that thrives and then fails in the ground.

The read-back states the figure, because `scenario-four-questions.html`'s rule for the size bands is that "the band is what the gardener can answer honestly, the figure is what the agent computes with. Showing the figure is what lets them catch a band they misjudged."
The row reads:

```
Sun a day        7 hours
Sun a day        Over 8 hours
Sun a day        6 hours, my guess
```

The first is a closed band, stating its middle bare, exactly as the depth row does.
The second keeps the word from the control it was pressed on, exactly as a depth band open at one end does; it is `Over` rather than `Longer than`, because `Longer than 8 hours` would be about how long the day is rather than how much of it is sunny.
The third is the vague answer, and it is the one departure: nobody watched the bed, so a bare figure would be the product telling the gardener something they never said.
It is marked as the product's own guess instead, with the figure still shown, which is what makes it correctable afterwards.

Hours are not a unit setting, so nothing here goes through the conversion layer: the word is the same in both systems and the row reads alike for every gardener.

**What is asked:** the row's name, `Sun a day`; the word `Over`; and the wording `6 hours, my guess`. Or confirmation of these.

## 4. The count of step 3's questions is six

`scenario-four-questions.html` states "Four questions, and never a fifth" as a contract.
It has now been overruled twice, and both answers turned on the same test the card's own sentence sets: "anything a fifth question would gather is either computable, or belongs to a later step, or is not needed to plan a first season."
What is in the container was neither computable nor deferrable, which the captain settled on 24 August 2026.
How much sun the bed gets was being computed, by assuming it, and the assumption was never corrected.

The sun is question three, ahead of the two about what stands around the bed, so the ordinals now run:

```
1  what and how many
2  how big
3  how much sun          <- new
4  what is beside it
5  what is above it
6  what is in it
```

A place under cover is still never asked what is above it, so it carries the ordinals one, two, three, four and six and reads them as a rank of one through five.

**What is asked:** confirmation that the card's count moves to six, and that the sun leads the three questions about the light rather than following them.

## 5. The sun and the two shade answers are not two readings of one fact

`data/enums/shade_level.yaml` already defines `shade_level` as "how much the space is shaded by things the sun-hours estimate does not already capture".
That was aspirational while the hours were a constant and is true now that they are an answer: the hours are the gardener's own observation of the bed, and what is beside and above it describes the surroundings that observation was made in.
Neither replaces the other and both are stored.

**What is asked:** nothing, unless the system reads the division differently.

## 6. Two bearing sentences had to be rewritten

`scenario-onboarding.html`'s "What each bearing says" gives south `I will assume six hours of sun and correct it as things grow`, and its `I am not sure` row repeats the same promise.
Neither can stand once the gardener has answered the sun two questions earlier: the first promises a correction that has already happened, and the second says the product is guessing at an answer it now holds.

The app writes:

```
south      The best one there is. It gets whatever sun the day has, from morning to evening.
not sure   That is fine. I plan this bed against the hours you gave me rather than the bearing.
```

South now says what the bearing means, which is what east and west already say and what `component-inputs.html` asks this control for: "the user supplies the observation, the agent supplies the judgement".
`not_sure` says which answer the plan really rests on, so a gardener who does not know their bearing knows the plan is not resting on it.

**What is asked:** both sentences, or confirmation of these. `not_sure` was already an extension before this, because it is not a bearing and no card writes a sentence for it.

## 7. The settings run behind the sun row is three screens, and the first one marks its answer

`garden-space-settings.html` says of the sun row that "the screen behind it asks no new question: it is questions three and four of the four questions, with the step counter taken off and the standing answers marked".
Those were its ordinals for what is beside and above the bed, which is everything the figure could be corrected through while it was assumed.

The run now opens on the sun question itself and the other two follow it, so the row that says how much sun the bed gets lands on the question that says so rather than on a question about fences.

The card asks for the standing answers to be marked, and one of the three can be:
`sun_hours_estimate` is a figure one band was turned into, so the band is read back out of it and marked.
The other two still cannot, and the reason is unchanged from `docs/design-requests/2026-08-24-what-a-space-lets-you-change.md`: `shade_level` is the heavier of the two answers, `open` and `not_sure` both store `none`, and a stored `partial` could have come from either screen.

**What is asked:** confirmation that the run leads with the sun question, and that two of its three screens still mark nothing.

## 8. Two settings captions moved with it

The caption under the sun row read `How much sun I think it gets`, which was true while nobody had been asked.
It reads `How much sun you told me it gets`.

The caption under the bearing row read `Which way it faces. I read it once to guess the sun, and you correct that guess on the row above.`
The product no longer guesses the sun from the bearing, so it reads `Which way it faces. It tells me when the light arrives, and how much of it there is is the row above.`

**What is asked:** both captions, or confirmation of these.

## What is not asked

**A vague answer for what is above the bed.** `open_sky`, `tree`, `roof` and `one_end` are exhaustive over what can be above a bed and the gardener is looking straight at it, so an `I am not sure` there would be a fifth answer nobody needs. It is named here because every other closed question in the flow carries one.

**A figure a gardener could type.** The captain's rule forbids it and the product has nowhere honest to put one.

**Anything about a bed under four hours of sun.** The least any curated record asks for is four, so such a bed is offered nothing that thrives and the shortlist says so in its own published sentence. Every crop is still reachable through the escape route behind it, where `Grow it anyway` stands on every row. That is the honest answer rather than a hole, and no new wording was needed for it.
