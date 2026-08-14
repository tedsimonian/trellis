# Where the visual comparison's thresholds come from

`pnpm shots compare` turns two pictures into two scores and one verdict.
This is the measurement the verdict's three thresholds were read off, taken on 2026-08-14 against the pictures `pnpm shots proto` and `pnpm shots app` had already written.
It has been taken twice more the same day, once after the capture was corrected to reserve the 34 and 24 the design system's own frame reserves at the two edges, and once after the prototype's own phone chrome was emptied out of those two strips.
Both floors came out the same on all three runs.
The figures below are the third.
`tools/visual-harness/src/thresholds.ts` cites this file, and every figure below is reproducible from the harness itself.

Read `tools/visual-harness/README.md` for what the measure is and what it is blind to.
This file is only the evidence.

## What was measured

Two sets, chosen so that the answer is known before the measure runs.

**Set A is 132 pairs of genuinely different screens of one product.**
Twelve app surfaces, every unordered pair of them, in both palettes.
Every one of these is two different screens, so a measure worth having puts all of them below the floor.

**Set B is 24 pairs that are one screen drawn twice with different content.**
Thirteen pairs the two catalogues themselves declare to be one screen in two states, in both palettes: a disclosure opened, an entry filed, a control mid-act, a failure card added, a folded panel unfolded.
Every one of these is the same screen, so a measure worth having does not put all of them below the floor.

Neither set is the thing being judged.
Both are one product against itself, so nothing here depends on the prototype and the app agreeing about anything.

## Set A: two different screens

| Shape | Colour | Pair                           |
| ----- | ------ | ------------------------------ |
| 0.855 | 0.968  | sign-in against Account, light |
| 0.847 | 0.855  | Diary against Account, light   |
| 0.844 | 0.949  | Diary against Account, dark    |
| 0.833 | 1.000  | sign-in against Account, dark  |
| 0.818 | 0.906  | You against Account, light     |
| 0.816 | 0.991  | You against Account, dark      |
| 0.815 | 0.943  | You against Diary, light       |
| 0.807 | 0.956  | You against Diary, dark        |
| 0.796 | 0.812  | Diary against sign-in, light   |
| 0.776 | 0.879  | You against sign-in, light     |
| 0.771 | 0.935  | Diary against sign-in, dark    |
| 0.753 | 0.991  | You against sign-in, dark      |

The twelve highest of 132.
The whole set runs 0.459 to 0.855, with a median of 0.671.
Eight pairs are above 0.80 and none reaches 0.86.

Every one of the top twelve is the same shape of thing: two sparse screens, each holding one block of content on a plain ground, with the same header and the same tab bar.
That is where this measure is weakest, and it is worth saying plainly rather than burying: on a busy screen it separates cleanly, and on two nearly empty ones it does not have much to go on.

## Set B: one screen, two contents

| Shape | Colour | Pair                                                                 |
| ----- | ------ | -------------------------------------------------------------------- |
| 0.674 | 0.799  | app, allotment against the same allotment with its quiets open, dark |
| 0.721 | 0.801  | app, the same two, light                                             |
| 0.748 | 0.995  | app, onboarding looking for the town against having found it, dark   |
| 0.749 | 0.951  | app, the same two, light                                             |
| 0.769 | 1.000  | app, task detail closed against open, dark                           |
| 0.772 | 1.000  | app, the same two, light                                             |
| 0.805 | 0.810  | prototype, the day's first task against its second, light            |
| 0.806 | 0.950  | prototype, the same two, dark                                        |
| 0.838 | 0.895  | app, sign-in against sign-in that did not happen, light              |
| 0.838 | 0.986  | app, first run against a returning phone, dark                       |
| 0.841 | 0.990  | app, sign-in against sign-in that did not happen, dark               |
| 0.843 | 0.999  | prototype, task detail closed against open, dark                     |
| 0.848 | 0.999  | prototype, the same two, light                                       |
| 0.854 | 0.967  | app, first run against a returning phone, light                      |
| 0.931 | 0.905  | app, Account against Account carrying a failure card, light          |
| 0.933 | 0.991  | app, the same two, dark                                              |
| 0.938 | 1.000  | app, Diary against Diary with an entry filed, dark                   |
| 0.939 | 1.000  | app, the same two, light                                             |
| 0.961 | 0.977  | app, sign-in against sign-in mid-act, light                          |
| 0.964 | 0.981  | app, the same two, dark                                              |
| 0.967 | 0.977  | app, Account against Account mid-act, dark                           |
| 0.968 | 0.983  | app, the same two, light                                             |
| 0.995 | 1.000  | prototype, allotment against the same with its quiets open, dark     |
| 0.997 | 1.000  | prototype, the same two, light                                       |

## The shape floor: 0.86

The two sets overlap.
Set A stops at 0.855 and set B starts at 0.674, so fourteen of set B's 24 pairs sit inside set A's range.
No number separates them, because "different screen" and "same screen, different content" are a continuum rather than two populations: a screen whose whole body has been replaced is, structurally, a different screen.

So the floor is set from set A: **0.86, the next hundredth above the highest score any pair of different screens reached.**
A pair at or above it is more like its counterpart than any two different screens of this product are like each other.

The cost of that choice is stated rather than hidden.
Fourteen of set B's 24 pairs fall below the floor, so a real prototype-and-app pair that differs as much as an open disclosure differs from a closed one will be called drifted.
That is the trade taken deliberately: a difference flagged and then dismissed off a contact sheet costs a minute, and a difference missed costs a release.

The floor is a measurement, so a later sample that reaches it is a reason to derive it again, not to nudge it.
Do not move it to make a run pass.

## The colour floor: 0.90

Colour cannot do the shape score's job.
Over all 132 pairs of set A it runs the whole way from 0.137 to 1.000, because it follows whatever the two pictures happen to draw in the same place.
It is a second question, asked only of the pairs the shape floor has already let through, and asked only over the pixels where the shape already agrees.

Of the ten set B pairs that clear 0.86, the lowest colour agreement is **0.905**: the Account screen against the same screen carrying a failure card, whose ruled panel is the one thing on it drawn in a colour the plain screen does not use.
The floor sits immediately under that.
Everything that is one screen twice stays above it, and a shape filled with a colour the other side does not use there falls through it.

That the scale is meaningful at all comes from the design system rather than from this run.
`CHROMA_LIMIT` is the smallest Oklab chroma distance between two statuses of the same tone in either palette, which on token version 3.3.0 is `status.due.surface` against `status.late.surface` in light, at 0.0158.
Those two differ in lightness by 0.0018, so a measure without a colour term cannot tell them apart at all.
That is why there is a colour term.

## The cell floor: 0.75

This one decides what the contact sheet paints and where the reported box is.
It does not decide on its own whether a pair passes.

It was swept at 0.5, 0.75 and 0.9 over five pairs whose difference is in a known place.
The box barely moves.

| Pair                                        | 0.5            | 0.75           | 0.9            |
| ------------------------------------------- | -------------- | -------------- | -------------- |
| Account against Account mid-act             | 3%, y 656-728  | 10%, y 652-732 | 10%, y 652-732 |
| Account against Account with a failure card | 16%, y 540-728 | 17%, y 540-732 | 18%, y 540-732 |
| task detail closed against open             | 26%, y 308-632 | 28%, y 308-632 | 29%, y 304-632 |
| Diary against Diary with an entry filed     | 7%, y 232-412  | 7%, y 232-412  | 9%, y 228-416  |
| allotment against the same with quiets open | 0%, y 652-672  | 0%, y 652-676  | 1%, y 572-676  |

Each box lands where the change is: the control at the foot, the failure card above it, the disclosure in the middle of the detail view, the new diary entry, the panel at the bottom of the allotment.
So the figure is not sensitive and 0.75 is taken as the middle of a wide plateau.

## Sanity checks

| Pictures                       | Shape | Colour |
| ------------------------------ | ----- | ------ |
| One picture against itself     | 1.000 | 1.000  |
| One screen in the two palettes | 0.252 | n/a    |

The second is the check that the measure is not accidentally palette-blind.
Its colour is not reported because too little of the two agrees structurally for a colour mean over them to say anything, which is `COLOUR_SAMPLE_SHARE` doing its job.

## What the two capture corrections moved

Both were measured in isolation on 2026-08-14, against the same 32 judged pairs, so neither is a change nobody checked.

**Reserving the two strips** is the first, and the captain settled it: a browser reports no safe-area inset, so an uncorrected app picture sat 34 pixels high with 58 more pixels of content than the drawing.
Correcting it improved 24 of the 32 pairs and made 8 worse, for a mean of +0.013.
The eight that fell are all onboarding steps or the purpose screen, and the contact sheets say why: the app's block already sat below the drawing's, so the 34-pixel shift up had been cancelling a real downward offset and flattering those pairs.
Removing it stopped the measure crediting the app for a defect.

**Emptying the prototype's phone chrome** is the second.
`.statusbar` holds a clock and three signal glyphs and `.homebar` a 134 by 5 pill; the app draws none of it and, since the captain had the app run full screen, never will.
It improved all 32 pairs by between +0.006 and +0.010, mean +0.009, and moved nothing across the floor: the best pair went 0.812 to 0.821 against 0.86.

That uniformity is the point rather than the size.
A constant that moves every pair by the same amount is an artefact of the instrument, and what it was really costing was the report: **all 32 reported boxes read `rows 8 to 756 across the full width` before the correction and none does now**, because the clock and the pill drift on every surface and dragged the box out to the whole screen.
The mean box fell from 748 rows of 760 to 661, and the sign-in pair went from the whole screen to `rows 192 to 720`.

## Reproducing this

The two sets are pairs of files in `shots/`, so any of it can be recomputed with `comparePair` and `measurePair` from `tools/visual-harness/src/measure.ts` over two `readRaster` calls.
Nothing here needs the network, a browser or a credential.
`tools/visual-harness/src/measure.test.ts` holds the parts that can be proved rather than measured, including the one blind spot this measure has that is worth writing down: a large flat area repainted another flat colour still clears the shape floor.
