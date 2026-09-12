# A fitting crop a gardener can take: what the control says, and what the row does not

**A record of what was asked on 21 August 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Staged for hand-back to the design project.
Nothing here was written into the design system: firstmate owns every write to it.
Each item names the card it belongs beside, what the app does today, and why.

Raised 21 August 2026, on the captain's decision about the second open finding of MVP walkthrough 10.

## What happened

The plant list behind the escape route draws three groups: what the gardener has already ticked, what fits their season, and what will struggle here.
Only the struggling group carried a control.

So a gardener could press "Grow it anyway" through to a crop the app says will fail, and had no way at all to reach a cucumber the app says will thrive and left off only because the courgette covers the same kind of crop.
The harder the app judged a crop, the easier it was to insist on it.

Walkthrough 10 measured it on the real drawn screen: a bed deeper than two feet, both melons in the fitting group, and pressing either row moved nothing.

`apps/app/src/screens/onboarding/crops.tsx` had the counter-argument written into it, and it is a real one: a tick box drawn on all forty rows would make the shortlist's narrowing look like a suggestion.
The captain's decision is that this is a question about how the control is drawn and not about whether the crop can be reached, and that making the good crops unreachable to protect the shortlist's authority costs more than it buys while the failing ones stay reachable.

## 1. Both groups now carry a control, and the app wrote the plainest words it could

The app draws the same control the struggling group already had, on every row of the fitting group, with a different label.
"Grow it anyway" where there is something to overrule, and "Grow it" where there is not: the app has already said the crop suits the place, so the word "anyway" would put an argument in front of a press that has none.

Nothing else about the row changed.
The card, the reason under the name, the group heading and its count are all what they were, and a press does exactly what the struggling group's press does: it takes the crop, closes the list, and lands the gardener back on the shortlist with the crop under "Already ticked".

**What the system needs to settle:** the presentation.
A design audit is running beside this work and owns it.
The app deliberately did not argue the shape locally: it wrote the plainest thing that is true so that the audit has something real to restyle rather than an absence to fill.
Two things worth a decision in particular.

First, whether the two presses should look alike.
They are the same act and the app draws them the same way, but the shortlist is meant to stay the recommendation and taking a crop off the long list is meant to be a second act rather than an equal one, and today the only thing carrying that difference is which screen the gardener is on.

Second, what the fitting group's rows should carry once every one of them is a control.
The struggling group is short and the fitting group is most of the catalogue, so a control on every row of it is the change a gardener will notice most.

## 2. A ticked crop that was never offered carried a row that said nothing about when

The plant-list card asks that a ticked crop keep "the same sentence the shortlist gave. Never reworded, or it reads as a different crop".
The app keeps that rule by carrying the shortlist's own row across when a ticked crop was one the shortlist offered.

A crop taken off the fitting group was never offered, so there is no such row to carry, and what the gardener keeps is the fitting group's own sentence.
That sentence said how long the crop takes and why it was left off, and it said nothing about when it will be sown.

The sentence used to be there.
It was taken back off on 21 August 2026, on the argument that the row carried no tick and the shortlist had not offered the crop, so a date on it was a plan with no way for either party to take it up.
The first half of that argument stopped being true the same day.

**Settled: the captain answered yes on 24 August 2026.**
A row a crop can be taken from is a row a choice is made on, so it carries the same two days the shortlist row above it carries.
The app has put the sentence back on every row of the fitting group, in the shortlist's own words: `sowingWindowFor` in `apps/app/src/onboarding/shortlist.ts` is the one function that writes it, and both lists reach it, so a crop that appears on both reads alike on both.
Nothing else about the row moved, and no new component, colour, spacing step or piece of voice was added; `notSownUntilLine` is the sentence the shortlist has published since 20 August.
`apps/app/src/onboarding/narrow-window.test.ts` holds the acceptance.

A fitting row can never carry a day that has already gone, which is a property of the narrowing rather than a case anything checks for: a crop whose every sowing window has shut is moved onto the struggling group one step earlier, where the row says "Past its sowing window", names the day it shut, and keeps its "Grow it anyway".

## 3. The melon is what that costs, and it is not a new defect

Cantaloupe and watermelon fit a bed deeper than two feet, and neither was offered by the shortlist at any weekly band, at any bed depth, on any of the three days measured.
Both are very tender, so their one outdoor sowing window is held to the date nine years in ten have finished frosting, which is 3 May, and both records close it three days later on 5 May.
Neither states any way of starting the crop under cover, so there is no earlier route.

Walked over the committed 245 day recording, the sowing was held on all three of those days because the recorded soil temperature was below the 65°F minimum each record states for itself: 50°F on 3 May, 56°F on 4 May, 60°F on 5 May.
The window then shut and stayed shut for the rest of the season.
What the gardener is handed is two cards on the first morning, "Find seed for the cantaloupe" and "Find raised bed mix for the cantaloupe", and then nothing at all for 244 days.
The plant ends the season still marked as planned.

The same thing already happened before this change and by a shorter route: in a bed one to two feet deep both melons are in the struggling group, where "Grow it anyway" has taken them since that control existed, and the season is identical.
So this is a door that was already open, widened.

**What the system needs to settle:** what the product says to somebody who takes a crop it will almost certainly not be able to sow.
Today it says nothing at any point: not on the row, not when the window opens, not when it shuts.
The engine writes a true sentence for every one of those days and no surface draws it.

This is not the same question as item 2 and was not answered by it.
Item 2 is settled and the row now tells a gardener that the window is three days wide; it still does not tell them that the soil will probably be too cold on all three.
Saying that would need the day a Minneapolis cell reaches 18.3 C, and no curated figure anywhere states it, so this stays open.
