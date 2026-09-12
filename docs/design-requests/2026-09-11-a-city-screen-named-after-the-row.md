# A city screen named after the row, at the gap every other screen spends

**A record of what was asked on 11 September 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Staged for hand-back to the design project.
Nothing here was written into the design project: firstmate owns every write to it.

Raised 11 September 2026, out of the captain's playtest of the city view.
It records the two places where that screen now differs from a published card, so that each departure is on the record rather than silent.
It is not an argument for reversing either of them: the captain's instruction overrules a card, and the app follows the captain.

The captain's own words are the whole of the brief:

> When you click on 'City' and are brought to the 'Your city' view, change the header to just 'City'.
> Also the spacing of the 'Where do you live?' component is incorrect, it does not have the correct padding between the navigation bar and the component.
> Make sure that it matches with everything else.

No token moved, no colour was invented and no spacing step was added.
The header is a word this repository already held, and both spacing figures are the ones two existing frames already spend.

## What moved

**The screen is titled `City`, from the constant the row that opens it is named from.**
It read `Your city`, which `screens-your-city.html` publishes as the screen's name.
Two things were wrong with it and the second is the one worth carrying.
It speaks in the gardener's voice, which is the rule `apps/app/src/you/copy.test.ts` already holds every row name and every group heading to, and the captain settled that rule on 5 September 2026 when four headings lost their first person.
And it was a second constant holding a word `garden/copy.ts` already owns, so the header and the row it came from were two strings kept in step by hand.
`PLACE_TITLE` is therefore deleted rather than reworded, and the screen is titled from `CITY`, which makes the header naming the thing the row named a property rather than a coincidence.

**The question spends the gutter and the gap every other centred answer in the product spends.**
It sat 8dp from the edge with nothing at all between it and the bar.
The figures were not chosen here and were not judged by eye: two frames already state them and they already agree with each other.
`PushedScreen`'s own `body`, which is what the eleven screens pushed over a tab are drawn in, and `OnboardingFrame`'s `stage`, which is what draws this very question inside setting up, both spend `layout.screenGutter` at the sides and `space.lg` above.
This screen hand-rolls its frame rather than taking either, which is why it could disagree with both at once, and it was the only surface in the product doing so.
`ContentBlock` and `BackBar` add nothing under the bar, so the gap really was zero rather than being paid somewhere else.

**The give-back beside it takes the listed gap, which is the same two frames read one line further down.**
`PushedScreen`'s `bodyListed` and `OnboardingFrame`'s `stageList` both put a list 16dp under the bar where they put a centred answer 24dp under it, so the give-back takes `space.md` and the question takes `space.lg`.
Its leading edge did not move and did not need to: its scroll already sets 12 and its column already sets 8, which is the screen gutter reached in two steps.
So the two screens of one flow stand the same distance from the edge and each takes the gap its own shape is given.

**Nothing was restructured.**
The screen still hand-rolls its frame, still draws the same component tree, and still pins its foot where it did.
Converting it to `PushedScreen` would move the foot's own inset and its top padding as well, which is a change to the screen rather than to its spacing, and the captain asked for a language and spacing pass.
That duplication is real and is named here rather than acted on: this screen and `AccountScreen` are the two that hand-roll what `PushedScreen` already states, and folding either into that frame is its own piece of work.

## Design system catch-up

Every entry below now states something the app does not do, and this list is the running record of that.
Neither is a defect in either half: the captain's instruction of 11 September 2026 is what moved the app, and the card was drawn before it.

**`screens-your-city.html` publishes the screen as `Your city`.**
The app titles it `City`.
The question for the system is whether a screen opened from a named row should be titled after the row or after the gardener, and the captain has answered it for this product.
The wider question behind it is whether the voice rule the settings names are held to reaches screen titles as well, because until this change nothing in the app or in the system said that it did.

**No card states the gap between a pushed screen's bar and the first thing under it.**
The two figures the app now spends are read off its own frames rather than off a published rule, so the system has never had to agree with them.
It would be worth the system stating them, because a screen that hand-rolls its frame has nothing to check itself against, which is exactly how this one came to spend neither.

## Baselines this invalidates

`pnpm shots baseline` refreezes every surface or none, so this branch names what it makes stale rather than refreezing.

`city` is stale in both palettes: its bar title changed and the question under it moved 12dp right and 24dp down.
