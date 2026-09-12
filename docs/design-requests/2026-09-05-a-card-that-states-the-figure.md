# A card that states the figure and not where it came from

**A record of what was asked on 5 September 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Staged for hand-back to the design project.
Nothing here was written into the design system: firstmate owns every write to it.

Raised 5 September 2026, out of the captain's playtest of the same day.
It records what the container spec card stopped saying, and it asks the system one question this repository could not answer for itself.

It is not an argument for reversing anything: the captain's instruction overrules any card and the app follows the captain.

## What moved

The container spec card stopped naming a source.

The captain, in their own words: "when getting more details on a plant, the why is unnecessary, we do not need to show the user what our sources said or what universities said. All the user cares about is facts."

Behind the card's disclosure sat four blocks: `Material`, `Fill`, `Spacing` and `Why`.
The fourth printed each curated record's publishers and the pages the curator read, followed by every conflict note the curator had written about them, in the curator's own voice.
The whole block is gone, and `whyBlock` and `reasonLabelFor` in `apps/app/src/garden/spec.ts` went with it.

The disclosure went with it, in words rather than in shape.
It asked `Why a pot that size?`, which is a question the screen behind it no longer answers, so a gardener pressing it would have been answered something else.
It states what it opens instead: `What it needs` closed and `Hide` open.

One sentence changed for the same reason.
A block a record publishes no figure for said `No source consulted for this crop publishes it, so it is not stated.`, which is a fact about our curation rather than about the plant, and it now says `Not known for this crop.`

**The records keep every citation.**
`data/crops/<slug>.yaml` still carries three sources behind every field group, `validateCandidates` still refuses a candidate that cites a field marked low confidence, and the curation tool still shows the curator all of it.
What changed is that none of it is drawn to a gardener.

## How far it goes, measured

Measured on the committed seeded garden, through the real modules, in metric.
The garden holds four plantings, so the screen holds four cards.

|                                                           | Before | After |
| --------------------------------------------------------- | ------ | ----- |
| Blocks behind one card's disclosure                       | 4      | 3     |
| Words behind all four disclosures                         | 421    | 131   |
| Words of that which named a source or a curation decision | 290    | 0     |
| Presses to read what one plant needs                      | 1      | 1     |

The presses do not move, and that is the point of the row: the gardener was already pressing once, and 69 per cent of what the press opened was about us.

Per card, the block that went ran 116 words on the cherry tomato, 84 on the basil and 45 on each radish, against 32 and 33 words of actual specification on the same cards.

## What the app did not change

**The mark, which is the card's real job.**
Three states, two signals, `garden/mark-appearance.ts` still holding the tick, the empty box and the dashed box away from the drawing.

**The closed line and the three blocks that are left.**
Every figure on them is still read from a curated record and never chosen, and all three are still drawn even where a record publishes nothing for one, because a missing block reads as a card that failed to load.

**The heading over the list, the counted line under it and the sentence under that.**

## What the system needs to settle

**Whether any card draws this surface at all.**
This repository could not answer that.
The vendored copy in `tools/visual-harness/cards/` is derived from the surface catalogue, so it holds eleven files and none of them draws this card.
The list itself is photographed, as `garden-setup` in both palettes, and the catalogue already records it as a surface with no counterpart to be laid over, so the harness reports it against the frozen baseline alone and judges it against no card at all.
`garden-containers.html` is the nearest card and it is about a container's own settings rather than about what a plant needs to grow in, and it is not vendored here to check.
So this page is written on the assumption that the departure is real and unverified rather than on a comparison, and firstmate is asked to check it against the live project.

**What a disclosure over a block of facts is called.**
The app writes `What it needs` closed and `Hide` open, which is the list's own heading read one card down and the one word the controls card allows a disclosure in place of its label.
The system may want one wording for every disclosure of this shape, since the task detail's own is still a question, `Why now?`, which is a fact about tonight's weather rather than a reason the product wrote about itself.
What a screen reader is given in place of that label is the plant and then those same words, `Radish: What it needs`, which is the shape the mark on the same card already takes.
The list draws one of these per plant, so the label alone is one control repeated to anybody listening rather than reading down it; the label a gardener sees is unchanged, and whether the system wants the plant named in the spoken name too is part of the same question.

**What sits under the counted line.**
The foot of the list says `You can mark them off as you get hold of them.` under the count, which is instruction in how to work the control rather than anything about the garden, and helper text under a control is the shape this whole wave was asked to stop writing.
It is reported rather than removed: the captain's instruction on this card named the sources and the universities, and a second departure taken on taste alone from a card nobody here can read is the silent one-off a staged request exists to prevent.
The other half of that foot, `Everything these plants need is already here.`, says something about the garden and is not in question.

**What the counted line counts.**
It reads `Put the twelve I need on the list`, and the twelve carries no noun, so it is the one figure left on this surface that does not say what it counts.
The list is the gardener's own, since this product draws none, which is the second half of the same question.
It is reported rather than changed, for the reason above.

**What a block with no published figure says.**
The app writes `Not known for this crop.`
It is deliberately about the crop rather than about the catalogue, and it is deliberately not silence, because hiding the weakest figure on a screen makes it look like the strongest.

## What the app did not do

It did not delete a citation from any curated record, and it did not weaken a confidence gate.

It did not move the `Why now?` disclosure on the task detail screen, which is a different surface and a different question, and not this branch's.
