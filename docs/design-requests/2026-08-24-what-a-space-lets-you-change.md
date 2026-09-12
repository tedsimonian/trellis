# What a garden space lets you change

**A record of what was asked on 24 August 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Recorded 24 August 2026, while building the settings view every garden space now has.

The captain settled the split on 24 August 2026, in section 1 of `data/trellis-captain-decisions/2026-08-24-mvp-scope-and-garden-spaces.md`, and it is one sentence: anything the task generator reads to decide what to grow and when is fixed for the life of the space.
Three facts answer to that, so the screen states them and changes none of them, and everything else about a bed is changed from there.

Four cards draw what was built: `garden-space-settings.html`, `garden-containers.html`, `garden-paused-space.html` and `scenario-what-is-fixed.html`, with `scenario-offer-to-pause.html` behind the band the day draws and `component-confirm-destructive.html` behind deleting a bed.
This file is what those cards left open.

Everything below is either an extension written locally and marked as one, or a question the app could not answer from any card.
None of it is settled copy.

## One question the cards ask for and the app does not

`garden-containers.html` draws the fifth question as two screens, and only the first of them is built.

The first is `Is there soil in it already?`, which writes `containers.already_filled` and which `fillVolume` in the engine already reads.
The second is `Is anything growing in it?`, and the card is explicit about what saying yes does: what follows is the plant list narrowed to this container, and what the gardener picks lands as already growing rather than as something to sow.

It is not built, and the reason is that the two flows the question belongs to want two different things from it.

Adding a container is tractable: the plant list already narrows to a space, and writing a planting as active rather than planned is a value the schema has carried since the first migration.

Setting up is not.
The container is described at step 3 and the plant list is step 7, and the shortlist that list is drawn from reads what the bed is for, which is step 5.
So a plant list opened from step 3 would either be drawn before the answer that narrows it, or would move the question to somewhere no card puts it.
That is a product decision rather than an implementation, and it is raised here rather than taken.

Until it is answered, a gardener who arrives in June with a planted bed is handed seed to buy and seed to sow for what is already in the ground, which is exactly the first morning the card describes and rejects.
What the card added that does help is the correction: the container's own settings screen now exists, so the bed can be corrected, which is the half of it that was impossible before.

The settings side of the same fact is built as the card draws it.
`What is growing in them` is a statement on the container's screen, not a control, and it says the plants are added and taken out on the bed itself.

## Three wordings the system does not publish

### 1. A space that is indoors, on its read-only cover row

`garden-space-settings.html` draws two of the three exposures the product supports.
`Under the open sky` and `Under glass` are the card's own; indoors is not drawn anywhere.

- Proposed: `Indoors, on a sill`

It is written in the shape the two the card does draw take, which is the roof the bed is under and nothing else.
It is in `COVER_WORD` in `apps/app/src/garden/copy.ts` and is marked as an extension there.

### 2. What a press on a greenhouse fitting row writes

The row has two answers, `Fitted` and `Not fitted`, and the two vocabularies behind it have four values each.
So a press has to name one of the four, and the app names the plainest: a min and max thermometer, and vents somebody opens.

Neither is a guess about the gardener's own equipment past the answer they gave, and each errs the safe way.
The thermometer answer is only ever read as fitted or not.
The venting rule treats manual vents as an instruction the gardener has to act on, so a house with automatic openers is told to do something it did not need rather than left unwarned.

Whether the row should offer the whole vocabulary instead of two answers is the system's to settle.
It is a different row if it does: four answers is a screen behind a chevron rather than a press that is the whole act.

### 3. The counted line on the settings screen, and the row punctuation

The card writes a settings row's second line as a comma-joined clause.
`spaceMeta` in `apps/app/src/garden/copy.ts` already joins the same kind of clause with a middle dot, and both are drawn on the Garden tab within one screen of each other.

The app follows the card on the settings rows and leaves `spaceMeta` alone, so the two forms stand side by side.
Which one the system means is worth an answer, because a reader will see them together.

## Two departures from a card, each with its reason

### The sun screen marks nothing

`garden-space-settings.html` says the sun row opens "questions three and four of the four questions, with the step counter taken off and the standing answers marked".
The app draws the two questions and marks neither.

It is a fact about what the product stores rather than a departure taken lightly.
`garden_spaces.shade_level` is the heavier of the two answers, so neither can be read back out of it: `open` and `not_sure` are both `none`, and a stored `partial` could have come from either screen.
Marking a representative answer would be the product telling the gardener what they said.

Two ways out, and neither is the app's to take.
The two answers could be stored beside the level they are folded into, which is a migration and a change to what `create_garden` writes.
Or the row could state the figure alone and the screen could open unmarked, which is what it does now, said out loud.

### The delete row is in the last group rather than the first

`component-confirm-destructive.html` draws the delete row as the last row of the block that names the bed, beside its name and its purpose.
`garden-space-settings.html` heads a group with resting and removing together.

The app follows the second, because the two acts in that group are one question asked at two strengths: stop planning for this bed, or take it out.
Standing them together is what lets a gardener who came looking for one read the other and choose, which is the whole reason resting exists as an answer to the same impulse.

The cost is that the naming block no longer ends with the act that ends the bed, which is the shape the account screen keeps for signing out.

## What the day says when it offers to rest a bed

`scenario-offer-to-pause.html` states the band and its argument and does not publish the sentence.
The app writes it from what it can see and nothing else, and it is gated by `apps/app/src/day/copy.test.ts` against the voice rules and the band's own cap.

The count is the product accounting for itself rather than a tally of what the gardener did not do, which is the card's own rule that the wording must not accuse.
The subject is the agent: what is counted is what I handed you, and the day the stretch opened is named so the sentence is a claim about a stretch with a start.

Whether four beds in that state should become one offer about the garden rather than four bands over four days is open on the card, and nothing here decides it.

## Two sentences `garden-paused-space.html` proposes for cards it does not own

The card names two surfaces that have to say something about a resting bed and are drawn elsewhere.

`scenario-quiet-day.html` draws the day with nothing on it, and a garden whose every bed is resting is quiet for a reason that card does not carry.

`scenario-add-space.html` draws the line the day says when a plan is rebuilt, and resting a bed rebuilds the plan for every other bed under the one weekly budget, which is a move the plan-moved line has no noun for.

Both are raised rather than written: a sentence invented here would be a second voice on a card this file does not own.
The app says nothing on either surface today, which is silence rather than a wrong sentence.

## What the fifth question did to the step count

`scenario-four-questions.html` and `garden-containers.html` both moved the count to five on 24 August 2026, and both put the new question last.

The app follows that order.
What it had to add is that the number a gardener reads is a rank among the questions really being asked rather than the question's own ordinal: a place under cover is never asked what is above it, so its four questions carry the ordinals one, two, three and five and the kicker still counts one through four.

The cards number by identity so their own prose can name a question, and neither draws the covered branch, so neither says what its kicker reads.
This is the reading that keeps both true, and it is stated here in case the system means the other one.
