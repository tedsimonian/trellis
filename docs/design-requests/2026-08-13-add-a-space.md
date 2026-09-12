# Adding a space: what the design system does not yet cover

**A record of what was asked on 13 August 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Staged for hand-back to the design project.
Nothing here was written into the design system: firstmate owns every write to it.
Each item names the card it belongs beside, what the app does today, and why.

Raised 13 August 2026, building the add-a-space flow.

## 1. A garden of one space has no way into the flow

**Blocking. This is a decision, not a gap in the vocabulary.**

`garden-plot.html` puts the way in on the carousel and says so twice.
"'Add a space' is the last card in the carousel, and it opens the same flow onboarding runs."
"The carousel is where this starts, so it is where the count is set."

`garden-scale.html`'s ladder then gives a garden of one space no carousel at all.
"Nothing. There is no switcher."

Both are right about what they are about.
The ladder's column is about switching between spaces, and at one space there is nothing to switch between.
Adding one is a different job that happens to live on the same row.
The result is that a gardener who has just finished setting up, and therefore has exactly one space, can never reach the flow at all.

Four ways it can go.

1. Draw the add card on its own under the plot at one space, with no space card beside it, and let the carousel take over at two.
   The system's own card in the system's own slot, and no new component.
   **Recommended.**
2. Run the carousel from one space upward, which draws a card for the space already filling the screen.
   The ladder rules that furniture out in as many words.
3. Point the You screen's "Add, rename or archive a space" row at the flow rather than at the Garden tab.
   It contradicts the sentence about where the count is set.
4. Leave it, and accept that the flow is unreachable at one space.

The app held the answer behind one constant, `ADD_CARD_AT_ONE_SPACE` in `apps/app/src/garden/add-entry.ts`.
**Settled: the captain took option 1 on 13 August 2026**, both cards said so in the same words, and the constant was on.
It stayed a named constant because it was the one figure either card could move, and wiring a different answer in was one change to that file.

**The question that constant answered is gone as of 11 September 2026, and the constant and its module went with it.**
The captain's playtest of that day made the garden overview the shape every garden of two or more opens on, and asked for the card that adds a space to stand among the cards that open one.
So the row under a space is drawn at one space alone, the add control is the whole of it, and the switcher the ladder's second rung drew is gone.
There is no count at which either shape of the tab lacks a way in, which is the property the constant was holding, and `apps/app/src/garden/screen.test.ts` asserts it at every count rather than a constant declaring it.
`docs/design-requests/2026-09-11-a-garden-overview-of-cards.md` is what stages that change for the system.

## 2. Three strings the system does not write

Each is built out of vocabulary the system already publishes rather than written fresh.
They sit in `apps/app/src/onboarding/copy.ts`, each marked as an extension.

| String              | Where it is                               | What it is built from                                                                                                                                                      |
| ------------------- | ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Add this space`    | The control on the last step of the flow. | The card that opens the flow is `Add a space`, and no card writes the control that closes it. `this` is the word `garden-plot.html` keeps for one particular space.        |
| `Adding it...`      | The same control while it works.          | The label is the state, which is the rule `FINDING_YOU` and `LOOKING` already follow. The states card gives this product no spinner to reach for.                          |
| The plan-moved line | The quiet strip on the day of a rebuild.  | `voice-rules.html`: the agent's own _I_, the action first and the reason behind it, a number rather than an adjective. `voice-confirmation.html` on a visible consequence. |

The plan-moved line reads:

> I have moved three jobs to fit your new space in. Your week is shared across the whole garden.

It exists because of the captain's decision of 12 August 2026.
Adding a space re-plans from today across every space under the one shared weekly budget, work already promised can move, and the gardener has to be told rather than have their plan quietly rewritten.
No card writes that sentence because no card had that decision in front of it.

## 3. One deliberate departure from a card

`component-inputs.html` draws the name field with a 14/600 label above it reading "What do you call this space?".

The app draws that sentence as the step's own question, in the display step every other step of the flow uses, and gives the field no visible label.
The card is a component card and shows the field in isolation, so the sentence has to sit on it as a label.
On the screen it is the only thing being asked, and the flow gives a question its own step of the type scale.
Drawing it twice, or writing a noun phrase to label the field beneath it, would be inventing a string the system has not written.
It is still the field's own name for a screen reader.

The field itself is the card's own: measured off the capture at 56 dp tall with a 2 dp outline, pre-filled with a real name rather than empty.

## 4. Two screens of the flow have no drawn card

`garden-plot.html` states the six steps in a table and draws none of them.
Five reuse the first flow's own screens with a different number under them, which needs no card.
The sixth, the name step, is assembled from the onboarding frame, the question heading and the input card's field.

Both palettes are photographed by the visual harness, as `add-space-grow` and `add-space-name`:

```
pnpm shots:app --surface add-space-grow,add-space-name --out <a fresh directory>
```

## 5. The way in disappears again from four spaces

**Settled: option 1, in two steps.**
The garden index drew a way in of its own from 22 August 2026, and the captain's playtest of 11 September 2026 made the overview the shape every garden of two or more spaces opens on, with the card that adds a space among the cards that open one.
So there is no count the way in ends at any more, and the card the overview draws is staged in `docs/design-requests/2026-09-11-a-garden-overview-of-cards.md`.
What follows is the record of the gap while it stood.

**Blocking for a gardener with four spaces, from 18 August 2026.**

Raised 18 August 2026, taking every plan out of force for the MVP.

`garden-scale.html`'s ladder opens the Garden tab on the garden index from four spaces up, and the index carries no add control at all.
The row under the plot is where the add card lives, and the ladder stops drawing that row at the same count.
So a gardener with four spaces has no way to describe a fifth, which is item 1 again one rung higher: the flow is finished work they cannot reach.

It was hidden until now because a plan was standing in front of it.
The free plan held three spaces, and three was chosen for exactly this reason: it is the last count at which the add card is drawn, so the refusal a gardener met at the cap was reachable by pressing a real control.
The captain's direction of 18 August 2026 takes every plan out of force while the MVP is being tested, so there is no longer a ceiling under the rung and the gap is what a gardener meets instead.

Four ways it can go, in the shape item 1 took.

1. Draw the add control on the garden index, wherever the system decides it sits.
   The index is a screen of its own and the system has drawn it, so this is a slot on a card that exists rather than a new component.
   **Recommended**, because it is item 1's own answer read at the next rung.
2. Keep the row under the plot at every rung, so the carousel and the index both carry the way in.
   The ladder is explicit that the index replaces the row, so this contradicts it.
3. Point the You screen's "Add, rename or archive a space" row at the flow.
   Item 1 already recorded why this loses: `garden-plot.html` says the carousel is where the count is set.
4. Leave it, and accept that a garden stops growing at four spaces.

`apps/app/src/garden/screen.test.ts` is what holds the answer now: at every space count the tab draws one of its two shapes, and each shape carries its own way in.
