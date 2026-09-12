# A crop taken anyway

**A record of what was asked on 25 August 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Raised 2026-08-25, against `scenario-plant-list.html` and `timeline-diary-entry.html`.

`scenario-plant-list.html` states the whole of what happens when a gardener presses `Grow it anyway`.
"**Grow it anyway is a real control.** Choosing it plants the crop and files the reason in the diary on the day it was chosen, so when the frost takes it in October the diary already says why. That is the product being honest twice rather than being right once."

The first half of that had been true since the plant list was built, and the second half was never built at all.
So the product warned a gardener once, on a screen they then left, and never mentioned it again.
The diary entry is built now, and this is what it needed that the design system does not publish.

The entry is drawn in the second voice, which is the voice the two entries no answer releases already use, and it reuses the four parts `timeline-diary-entry.html` already states.
Nothing new is drawn and no token moves.

## 1. The entry has no headline

`scenario-plant-list.html` publishes the reason, which is the note, and `timeline-diary-entry.html` states that an entry is a headline and a body together.
So the entry needs one and the system publishes none.

The app writes `Chose the cantaloupe anyway`, which is the gardener's own act in the past tense, in the shape every other headline in the book takes.
It is deliberately not a restatement of the reason, because the reason is the line under it and a headline that said the same thing twice would leave the entry saying one thing in two sizes.

**What is asked:** the headline for this entry, or confirmation of this one.

## 2. The note carries one clause the system does not publish

The published half is the reason, word for word off the row the gardener read, which is what the card asks for.
The app then adds one sentence: `It is in the plan all the same, and it may come to nothing.`

Two things are true of that plant and the reason states neither.
The crop really is in the plan, with a sowing card offered from the day it was chosen, so a note that stopped at the reason would read as the product filing a refusal.
And it may still come to nothing, which is what the gardener accepted when they pressed the control.

It is written as a statement of what the product did rather than as a caution, because the card is emphatic that this screen never refuses and never asks "are you sure?".
A note that warned a second time would be the confirmation dialog the card bans, arriving a day late.

**What is asked:** the sentence, or confirmation of this one.

## 3. The changed line reads `We planned it anyway.`

`timeline-diary-entry.html` gives an entry in the second voice a changed line, which is what the product did about it.
The system publishes one for a plant that came to nothing and one for a plant whose sowing time ran out, and none for this.

**What is asked:** the changed line, or confirmation of this one.

## 4. The entry speaks only for a plant that is still only chosen

This is a limit rather than a wording, and it is stated here because the card's own worked example is on the other side of it.
"When the frost takes it in October the diary already says why" describes a plant that was sown and then killed, and the entry goes quiet the moment that plant is sown.

The day a crop was chosen is `plantings.stage_entered_on`, and that column stops meaning the day it was chosen as soon as the plant starts moving up its own stage spine.
An entry dated from a moving column would walk through the book rather than standing on the day it belongs to, so the app files it only while the date is still true.

Carrying the day the control was pressed is a column and a migration rather than a wording, so it is not folded into this work.
The entry that is built covers the gardener who chose a crop and is looking at their diary in the days after, which is the more common reading of the two.

**What is asked:** nothing, unless the system wants the October case in this release, in which case the column is the cost.

## What is not asked

The three refusal sentences the row carries are the card's own and are unchanged.
The reason is copied rather than reworded, which is the same rule the card already keeps for the shortlist's own sentences: "Never reworded, or it reads as a different crop."
