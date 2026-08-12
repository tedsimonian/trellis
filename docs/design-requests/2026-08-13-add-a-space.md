# Adding a space: what the design system does not yet cover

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

The app holds the answer behind one constant, `ADD_CARD_AT_ONE_SPACE` in `apps/app/src/garden/add-entry.ts`, currently off.
Off is what the system actually says today rather than a guess dressed as a default.
Wiring any of the four in is one change to that file.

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
