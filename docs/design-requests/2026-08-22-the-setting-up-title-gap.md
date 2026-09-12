# The setting-up title gap, and two figures that are settled

**A record of what was asked on 22 August 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Staged for hand-back to the design project.
Nothing here was written into the design system: firstmate owns every write to it.

Raised 22 August 2026, correcting three claims the setting-up cards had against them.
The measurements behind every figure are in `data/trellis-ds-onboarding-card-corrections/report.md` on the firstmate box.

## 1. Corrected: the step 7 title stood 8dp above its own line, and the app draws 12

`scenario-onboarding.html` draws the step 7 screen, **Four that suit this bed**, with the line under its title at `margin:8px 0 16px`.
Every other question screen on the same card draws 12 or 16 there, so 8 is the odd one out on the card as well as against the app.

The app draws 12, and it cannot draw anything else.
`Question` in `apps/app/src/ui/onboarding.tsx` sets the line under a title once, as `marginTop: tokens.space.sm`, and eleven call sites across `crops.tsx`, `place.tsx`, `plan.tsx` and `space.tsx` pass a body to it.
The two type steps are identical on both sides, at 28/34 for the title and 17/25 for the line, so the two figures compare directly.

The card is the side corrected, to 12.
No app change follows.

**The plant list's own card is not where this was.**
`scenario-plant-list.html` draws that screen inside a documentation card, so its title gap is `.card p`'s 4, and the app's `cardBody` is `tokens.space['2xs']`, which is also 4.
Those two already agree and neither moved.

## 2. Open, and left for the captain: two glyph-led screens draw 16 where the app draws 12

On the same card, **Where do you live?** and **Show me the space** set the line under the title at 16 rather than 12.
Both are screens with a 40dp glyph over the title.

16 is a real step, so this is a choice between two steps rather than a value off the scale, and it was left alone.
Two things say it may not be deliberate.
**How much time do you have?** is also glyph-led and draws 12, so the card does not hold the pattern itself.
And the app draws 12 on all three, so the difference is one a reviewer can name on **Where do you live?** today.

Either the card moves both to 12, or the design system states the glyph-led rhythm and `QuestionLeadIn` gains a third gap under the title as well as above it.
Nothing in the app was changed in anticipation of either answer.

`Show me the space` is the photo route, which the app does not build, so it costs nothing until it does.

## 3. Settled, and recorded so it is not rediscovered: the choice glyph is 24

The card draws 24 on all seven choice glyphs, being the three places a gardener can grow and the four things a bed can be for, and 20 on the chosen tick.
The app draws the same two, as `CHOICE_GLYPH_SIZE` and `CHOICE_TICK_SIZE` in `apps/app/src/ui/controls.tsx`, off `icon.size.md` and `icon.size.sm`.

Only the photographed prototype draws 26, which is not a step of the icon scale.
So a comparison that flags the choice glyphs is reading a stale prototype, not an app defect, and the app is already right.

## Two items were held back

The Found screen's app bar and the read-back's figures table are both with the captain and were not touched.
Neither `scenario-four-questions.html` nor the "Wrong city? You can change it any time" line was changed, and no product-side table component was added in anticipation of an answer.
