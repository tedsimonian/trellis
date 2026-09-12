# A crop whose sowing window shut and has no second one: what the design system does not yet cover

**A record of what was asked on 14 August 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

**Answered 16 August 2026.**
`scenario-plant-list.html` now draws this refusal, and it settled the words the app had coined.
The label is `Past its sowing window` and the sentence is `It shut 46 days ago and this crop has no second sowing`.
`Too late to sow this year` is refused by the card by name, for standing one verb away from `Too late to start this year` on a list a gardener meets both on.
`apps/app/src/onboarding/copy.ts` writes the card's words, and the rest of this file is kept as the record of what was asked.

Staged for hand-back to the design project.
Nothing here was written into the design system: firstmate owns every write to it.
Each item names the card it belongs beside, what the app does today, and why.

Raised 14 August 2026, bringing the late sowing window into the crop catalogue.

## 1. The plant list has two reasons for a crop the calendar ruled out, and needs a third

`scenario-plant-list.html` requires a reason on every row and gives one in full.

> Watermelon. Runs past your season. It needs 100 days of warmth and you have 74 before the first frost.

The app already writes a second in the same shape, raised on 13 August and recorded in `2026-08-13-a-first-season-out-of-season.md`.

> Lettuce. Too late to start this year. It needs 80 days from sowing and you have 62 before the first frost.

Both of those are arithmetic against the frost, and both read as a sum a gardener can check.
There is now a third fact and the sum does not work for it.

The crop catalogue publishes, per crop, whether there is a sowing left after the curated spring band shuts.
Where the answer is that there is none, the refusal comes off the record rather than off the calendar, and the season can still be long enough.
A cantaloupe in a Minneapolis raised bed on 20 June is the case: its sowing window shut on 5 May, and 97 days of season are left.
Writing the second sentence there would produce "It needs 85 days from sowing and you have 97 before the first frost", which argues against its own conclusion.

So the app writes a third reason, marked as an extension where it is written, in `apps/app/src/onboarding/copy.ts`.

> Cantaloupe. Too late to sow this year. Its sowing window shut 46 days ago and this crop has no second one.

| Part                                 | What it is built from                                                                                                                         |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `Too late to sow this year.`         | The shape the two sentences above already use: the constraint first, in the words a gardener would use for it.                                |
| `Its sowing window shut 46 days ago` | Voice rule 3, a number rather than an adjective. The number is days rather than a date, because every other figure on this screen is a count. |
| `and this crop has no second one`    | The part a gardener would otherwise wait for. Without it the sentence invites them to come back next week, and next week is the same answer.  |

The words _Too late to sow this year_ and _no second one_ are the parts with no source in the system.

## 2. The row itself is unchanged

Nothing else about the row moves.
It draws in the same box, with the same type, in the same list, and the crop is on the long list rather than the shortlist, which is where the two existing reasons put their crops as well.
This is a third sentence rather than a third treatment.

## 3. What is worth an answer

Whether the system wants these three to stay three sentences.
A gardener reads all three as "not this year", and the difference between them is which fact ran out: the place, the frost, or the record.
The product's own reason for keeping them apart is that only one of the three reads the same in March, which is the argument the 13 August entry already made for splitting the first two.
Three may be the right number, and it may be one more than a gardener can tell apart on a list.

---

**Landed 16 August 2026**, which is what the Answered block above records, and that block is the evidence: it names the card and quotes the label and the sentence it settled.
`scenario-plant-list.html` drew the refusal and settled those words, and `noSowingLeftLine` in `apps/app/src/onboarding/copy.ts` writes them, which is where they live now.
Item 3 asked whether the system wanted these three reasons to stay three, and drawing this one with a label of its own is that answer.
