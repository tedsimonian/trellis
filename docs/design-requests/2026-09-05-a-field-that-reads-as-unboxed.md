# A field that reads as unboxed

**A record of what was asked on 5 September 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Staged for hand-back to the design project.
Nothing here was written into the design system: firstmate owns every write to it.

Raised 5 September 2026, out of the captain's playtest of the same day.
It records a departure from a published figure so that the departure is on the record rather than silent.
It is not an argument for reversing it: the captain's instruction overrules the card and the app follows the captain.

## What the captain read

"The input spacing is a little bit weird, the text is showing up very close to the left edge.
Add some padding within the text inputs to get more centred and easier to read."

## Which field that is

There is one.

`apps/app/src/ui/text-field.tsx` holds the only `TextInput` in the app, and every field a gardener types into is that component: the town at onboarding step 1, the name of a bed or a container, and the typed name on the account deletion.
So this is not a screen that missed the shared component, and there was nothing to bring back into line.

It already carried the card's own figure.
`component-inputs.html` publishes the field's inset at 16, and the field drew `space.md` from the day it was built, which is 16.

## What was measured

Taken off `garden-name@369.light.app.png`, which is the captain's own narrow panel:

- the field's own boundary starts at 20 and is 2 wide, so its glass starts at 22
- the first glyph of the answer inks at 39, which is the nominal 20 plus 2 plus 16
- the heading above it inks at 21, which is the nominal 20dp screen gutter

So the words inside the box start 17dp from its glass, which is the 39 they ink at less the 22 the glass begins at, and the words above it start 21dp from the panel's own edge.
The boxed answer is therefore drawn four dp further left of the reader than the unboxed prose above it, which is the card's own 16 falling four short of the 20dp gutter once both are read nominally.

That is the whole of the defect.
It is not that 16 is cramped in itself: 16 inside a 2dp boundary really is 15.5dp clear of the words above and below, so the answer is centred down the field exactly as the card intends.
It is that at 329dp of field on a narrow panel, an inset that does not exceed the page's own gutter reads as no inset at all, and a box whose contents start where the page's contents start does not read as a box.

## What the app draws now

`paddingHorizontal` is `space.lg`, which is the next step of the space scale and 24.

The next step rather than a figure invented between two, because the design system's own rule is that a value comes off the scale or is taken back to the system, and 20 is not a step.
Nothing else about the field moved: the same height, the same boundary, the same ink, the same focus ring, the same counter.
`apps/app/src/garden/naming.ts` is unaffected, because its 28-character cap is derived from the caption a name lands in rather than from the field it is typed in.

## What the system needs to settle

**What the field's inset is.**
The card publishes 16 and the app now draws 24, and only one of those can be the published figure.
If 16 is to stand, this is the item to say so on, and the app will need the captain's answer as well, since the change is theirs.

**Whether the figure is one figure or a relation to the gutter.**
The measurement says the reading turns on the field's inset against `layout.screenGutter`, which is 20, rather than on the inset alone: at 16 the box loses to the page and at 24 it wins.
A card that published the relation rather than the number would survive a change to the gutter, and would answer the same question for any other bounded surface drawn edge to edge in the container.

**Whether the vertical clearance should move with it.**
The field keeps 15.5dp above and below the words and now carries 24 at each end, so the answer sits in a box that is no longer evenly inset on the two axes.
That may be right, because a line of text is wider than it is tall and the eye reads the two gaps differently.
It is a decision either way and the card states only the one figure.
