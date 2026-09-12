# A counted field on the garden: what the design system does not yet cover

**A record of what was asked on 13 August 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Staged for hand-back to the design project.
Nothing here was written into the design system: firstmate owns every write to it.
Each item names the card it belongs beside, what the app does today, and why.

Raised 13 August 2026, making every counted field interactive with the group as the unit.

**The way in was answered on 3 September 2026, by the captain's playtest rather than by the system.**
The drawn garden went that day, and with it the chip row under the picture and the sheet the chip opened: a plant is a row in a plain list now, and pressing it opens the plant's own pushed screen with the counting panel one block of it.
So items 1, 3 and 4 below describe a surface the app no longer draws, and they are kept as they were raised because each records why the app drew what it did.
What the count itself is, and that it acts on one planting, is unchanged.
`docs/design-requests/2026-09-03-a-space-a-gardener-can-read.md` is what the Garden tab draws now and is the request the design system answers on.

## 1. No card draws a counted field on a garden surface

`component-inputs.html` draws the counting panel once, in a panel of its own, and states the whole of it.
"A stepper, not a number pad. Two 56dp targets with the value between them, which works with gloves on."
It does not say where in the product that panel appears.

`garden-plot.html` and `garden-density.html` both draw counts on the garden and neither draws a control on one.
So a gardener could read how many tomatoes they have and never change it, which is the failure the captain's decision of 9 August 2026 rules out: "Make groups interactive, so if you have 12 tomatoes, then the whole tomato group is interactive, and same with other groups."

The app puts the panel on a sheet over the space, reached by pressing the group's own chip under the picture.
Everything about that is assembled from published vocabulary rather than invented.

| Piece              | What it is, and where it is published                                                                                                                                                  |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The surface        | A sheet. `component-surfaces.html` gives the sheet to "a detail that should not lose its place", and says of this tab that a sheet "keeps the space you are in named above the sheet". |
| No close control   | The scrim, which is how every sheet in this product goes away.                                                                                                                         |
| No confirm control | Each press is the change, which is the choice screens' own rule: one press is the whole act, and there is no Next.                                                                     |
| The heading        | `How many of them?`, which is onboarding step 3's own question about a count. A second wording of a settled question would be two questions.                                           |
| The heading's step | `displayHeader`, whose stated use names a sheet's title.                                                                                                                               |
| The way in         | The plant chip under the picture, because it is the only per-group surface on the tab that can carry the touch floor. See item 3.                                                      |

If the system would rather the count were reached another way, this is the item to answer.

## 2. The icon set publishes no minus, so the decrement draws `close`

**Answered 21 August 2026, and the answer was route 1: the icon set gains a `minus`.**
`foundations-iconography.html` publishes the glyph and the counting panel on `component-inputs.html` draws it on the decrement target.
`MinusIcon` in `apps/app/src/ui/icons.tsx` is that glyph and `apps/app/src/ui/counted-field.tsx` draws it, so the two targets are a pair again.
It is the plus's own horizontal bar and nothing else: the same view box, the same round ends and the same `icon.strokeHeavy`, because a minus drawn to any other length would be a second glyph pretending to be one half of a pair.
`CloseIcon` went with the answer, on the captain's call of 21 August 2026.
`apps/app/src/ui/icons.tsx` holds the glyphs this app draws rather than a mirror of the whole published set, and nothing in it asserts otherwise, so a glyph the app no longer draws does not sit there waiting for a caller.
The decrement was its only one, because every dismissal the app has is a scrim or a back control.
The set still publishes `close`, so the first surface that shuts itself with a control brings the component back from the card in one line.
What holds the answer instead is `apps/app/src/ui/icons.test.tsx`, which states the pair as one upright and one bar and keeps the cross's own path as the path the stepper must never return to.
What follows is the request as it was raised, kept because it records what the app drew before the glyph existed and why.

The counting panel's own markup is `<use href="#i-close"/>` on the left target and `<use href="#i-plus"/>` on the right.
There is no `i-minus` anywhere in the set.

A close glyph on a stepper reads as remove rather than as one fewer, and at the floor the app has to draw it shut for exactly that reason: a gardener pressing it at one plant would otherwise expect the group to go.
The app draws the card as it is drawn, because the card is what the screenshot is judged against, and it labels the target `One fewer` so a screen reader is not told the group is being closed.

Two ways it can go.

1. Add a `minus` glyph to the set and draw it on the decrement.
   One symbol, the same 2.4 stroke and round cap as `plus`, and the ambiguity is gone.
   **Recommended.**
2. Keep `close`, and write the card's caption to say the reuse is deliberate.

## 3. Two cards disagree about a chip that is a control, and a third settles it

`component-inputs.html` says a chip has two sizes and which one it takes depends on what it is.
"A chip you tick is a control: 48dp tall with 8dp between them, which is the touch floor and not a smaller number dressed up as one. A chip that only states a fact, as under a garden plot, is a label at `layout.labelChipHeight`, 32dp."

The chips under a garden plot are named there as the example of the statement, and the captain's decision makes them the way into the count.
Read on its own, that card says the chip has to grow from 32 to 48, and the picture of a space would then disagree with `garden-plot.html`, which draws it at 32.

`foundations-space-shape.html` settles it, and settles it for the whole product.
"48 is the pressable area, not the drawn control."
"A drawing cannot show an area with no ink in it, so every size in a screen drawing is the drawn size and the target is 48 regardless."
It then names four controls in this app already drawn under the floor and pressed at it: the season ring at 36, the up control on a space at 40, the season link and a container row at 44.

So the app draws the chip at `layout.labelChipHeight` whether it opens the counted field or not, and a chip that does opens reaches eight dp past its own ink above and below.
The picture is the card's picture, and the finger gets 48.
Reach at the sides is deliberately nought, because a chip is already far past the floor across and reach there would put two chips' targets closer than the eight dp the same card puts between any two independent targets.
Two rows of chips therefore stand `space.lg` apart rather than `touch.gap`, which is the 8 plus two reaches of 8.

**Two things worth doing in the system.**

1. `component-inputs.html`'s "not a smaller number dressed up as one" reads as a rebuttal of the foundations rule, and it was written about a tick chip in a row of equals rather than about a chip on a garden.
   A sentence naming which of the two it means would stop the next reader having to reconcile them.
2. Nothing else on the tab could carry the target instead, and each alternative was measured rather than guessed.
   A plant inside the drawing cannot: a shape inside an SVG takes no touch prop in this product, because it cannot carry the focus ring, and a glyph cell in a bed of twelve measures about 26dp on a 412dp screen.
   The plot's caption lines cannot: they stack 4dp apart, and two 48dp targets 4dp apart break the same card's rule about the space between targets.
   Worth stating on the garden cards, so the chip is understood as the only place this can go.

## 4. The count label's unit changed, and the two garden cards do not agree on it

`garden-density.html` labels the drawing "a texture of small glyphs with a count label per planting".
`garden-plot.html` draws its specimen per crop in its container: lettuce in the raised beds on the leaf, the two potted tomatoes on the pot.

The app used to merge them per crop across the whole space, and capped the row at two chips, on the argument that "a chip per planting would say 40 radish and 40 radish, which reads as a fault rather than as a fact".
That argument is correct about a statement and wrong about a control.
A count lives on a planting, so a control that acted on two plantings at once would have to decide which of them lost a plant, and no source says which.
The cap was worse: a group past the second had no way to be reached at all, which is precisely the "no group left as a special case" the decision rules out.

So the chips are now one per planting, uncapped, and the seeded garden really does hold two radish sowings in one bed.
The drawing already tells the two apart by how far along they are, and the chip does not.

**Groups of one crop at the same stage and the same count therefore draw identical chips, and the magnitude is worse than a pair.**
The seeded garden draws two.
The visual harness's own allotment fixture, which is the garden `garden-scale.html` describes, holds fourteen plantings across fourteen containers at four plants each: six of them read `Radish 4`, four read `Basil 4` and four read `Tomato 4`.
Fourteen chips under one picture, ten of them repeats, is not a row a gardener can read.

The app cannot solve it from published vocabulary, because nothing in the system distinguishes one sowing from another in words.
Four ways it could go, and this is the item most worth an answer after item 1.

1. Name the container on the chip, so a chip reads the bed it is in as well as the crop.
   The container's own label is already user-owned text and already drawn under the picture.
2. Put the sowing date on the chip, which is what actually separates two successions.
3. Merge the label and split the target, so one chip states the crop and opens a list of its groups.
   That is a second surface the system does not draw.
4. Leave the repeats, and accept the row as a list rather than a summary.

## 5. Three strings the system does not write

Each is built out of vocabulary the system already publishes rather than written fresh.
They sit in `apps/app/src/garden/copy.ts`, each marked as an extension.

| String                      | Where it is                                | What it is built from                                                                                                                                                                 |
| --------------------------- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Change how many there are` | What a screen reader says of a group chip. | The same shape as the purpose row's own hint, which is the only other chevron-less control on this tab that opens something: the verb, then the answer being changed.                 |
| `One fewer`                 | The decrement target.                      | `component-controls.html` requires a label on every icon-only control, and the counting panel writes no words for its two glyphs. `One` is the first answer step 3 offers to a count. |
| `One more`                  | The increment target.                      | The same.                                                                                                                                                                             |

## 6. The counting panel's noun is drawn at a size the type scale does not publish

The panel writes the word under the number as `font-size:14px` with the weight left inherited.
There is no 14 in the type scale.
`bodyMedium` at 15 over 22 at weight 400 is the step the figure was reaching for, and the app takes the step, because where a card's literal and the scale disagree the scale wins.
Worth correcting in the card so the two stop disagreeing.

## 7. A usage string moved in the live token file without the version moving

The repository's committed `tokens.json` and the live project's are both version 3.3.0 and differ in exactly one place.

| Where                          | Repository                                                                                                                   | Live                                                                                                                                                                   |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `type.scale.titleMedium.usage` | "A heading inside something else, and control labels: a task card in a list, a section within a card, a row name, a button." | "A heading inside something else, and the primary and choice controls' labels: a task card in a list, a section within a card, a row name, a filled or choice button." |

Nothing else differs, and no value changed, so nothing the app draws is wrong because of it.

It is raised because of what it says about the version rule.
The version moves when a key is added, removed or renamed, which a docstring edit is not, so a `usage` string can move on both sides without the number ever changing.
`usage` is not decoration here: it is what decides which step a heading takes, so a repository reading a stale one is reading a stale rule.
Either the version should move for a `usage` edit as well, or the drift check needs to compare content rather than the version.

Not acted on: only firstmate pulls from the live project.
