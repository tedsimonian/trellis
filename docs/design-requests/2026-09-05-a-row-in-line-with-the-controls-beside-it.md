# A row in line with the controls beside it

**A record of what was asked on 5 September 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Staged for hand-back to the design project.
Nothing here was written into the design system: firstmate owns every write to it.

Raised 5 September 2026, out of the captain's playtest of the same day.
It records a departure from a published figure so that the departure is on the record rather than silent.
It is not an argument for reversing it: the captain's instruction overrules the card and the app follows the captain.

**Amended 6 September 2026.**
Two of the screens named below went with the settings work of that day, which are the daily-message screen the measurement was taken off and the city screen.
The measurement stands exactly as it was taken, because it is evidence about two figures rather than about either screen, and the row's own inset is unchanged by any of it.
What moved is where a row of this kind now stands, which is the You tab and the Account screen, and the two claims below that name a screen that is gone are corrected where they are made.

## What the captain read

"Some of the selects looked off-line from the buttons, and that is probably because the buttons themselves have padding inside them and they have a background, whereas some selectors don't have a background, so it looks like the text is not aligned with the buttons."

## What was measured

Taken off `daily-message@369.light.app.png`, which is the screen that stands a row of this kind in one column with choice controls:

- the prose above the controls inks at 20, which is the screen gutter
- an unselected choice control's boundary runs 20 to 21 and its label inks at 39
- a selected choice control's boundary runs 20 to 23, its tick runs 42 to 57 and its label inks at 69
- the row stating the hour inks its `7:00` at 32, with its chevron at 324 to 327

So one column shows text starting at three different places: 20 for the prose, 32 for the row, and 38 nominal for the choice.
The captain's reading is exactly right about the mechanism and about which pair is wrong.

## The card and the stylesheet already say why

`ds-shared.css` is the design system's own stylesheet and it publishes both rules.

    .pickrow { … min-height:56px; padding: 8px 12px; … }
    .btn-choice { … min-height:56px; border: 2px solid var(--action-outline); … padding: 12px 16px; background: var(--bg-raised); }

A choice pays a 2dp boundary and then insets 16, so its label starts 18 from the edge of the column.
A row pays no boundary and insets 12, so its name starts 12 from the same edge.
The app drew both of those figures faithfully, so **the two rules disagree with each other and the app inherited the disagreement**.

That is the one thing worth saying plainly: neither component was wrong on its own, and no screen had drifted.

## What exposed it

Standing a `PickRow` in the same column as choice controls.
That composition is itself an app departure, already staged in `docs/design-requests/2026-09-04-where-the-list-of-hours-belongs.md`, where the fourteen hours moved off the screen and behind a row on the captain's instruction of 3 September 2026.
So this is the second finding out of that move, and it would have been invisible while the hours were a list.

## What the app draws now

`PICK_ROW_INSET` in `apps/app/src/ui/pick-row-inset.ts`, which is `space.md` plus `border.meaningful`, so 18.

It is derived from the two figures the cards already publish rather than chosen to match a picture: `space.md` is the inset a bounded control keeps, and `border.meaningful` is the boundary a row does not have.
That is the captain's own reading of the cause said as arithmetic.
Every row of every list in the product moves by six, and every column that holds a row and a control now agrees on where its text starts.

The heading over a group moved with it, and the step between the two is unchanged.
The card draws the heading a little left of the names it labels, so it reads as a division of the list rather than as the first row of it, and that step is four dp.
The heading pays the same boundary the row pays and then four less across, so the two move together and the card's own relation is kept.

`apps/app/src/screens/account-screen.tsx` moves the same six for the same reason: it states three facts under quiet legends in the shape a heading over a list takes, and it reads its inset off `PICK_ROW_HEADING_INSET` rather than restating one, so the address on that screen cannot come to stand ten dp left of the row under it where it stood four.

The heading moving with its rows is a second departure from a second card, and it falls on the You tab and the Account screen rather than on the screen this was raised from.
`ds-shared.css` declares `--gutter: 20px` and draws `.appbar` at `padding: 4px var(--gutter) 8px`, so a screen title inks at 20.
`component-surfaces.html` draws the You tab's list at `padding: 0 12px 16px` and every group heading on it at a margin whose horizontal figure is 8, `margin: 8px 8px 4px` on the first and `16px 8px 4px` on the rest, and `ds-shared.css` draws `.pickrow` at `padding: 8px 12px`.
So on that card the heading sits at 12 plus 8, which is 20 and level with the screen title, and the rows sit at 12 plus 12, which is 24 and just inside it.
`apps/app/src/screens/you-screen.tsx` draws its list at `space.sm`, which is that same 12, so the app matched the card exactly at a heading of 20 and rows of 24, and it now draws a heading of 26 and rows of 30.
The heading has therefore lost the screen gutter and stands six dp right of the title it used to ink level with, which is the same six dp the captain read as off-line on the daily-message screen.
Both of those screens hold their list in a column with no control beside it, so neither of them gains anything from the relation the row's own six buys.

## What the app did not change

It did not touch `.btn-choice`, `.btn-primary` or the field.
The captain named the rows as the thing that looked off-line, the arithmetic agrees, and moving the controls instead would have moved every screen in the product to fix two.

It did not give the row a background.
The captain named the missing background as part of the cause and it is, but as an explanation of why the eye notices the six dp rather than as a thing to add: a row that grew a fill would stop being a row and would read as a shut control.

It did not change the row's vertical padding, its height, its chevron or its hairline.

It did not move the city screen, which sat one press behind the same You tab and stated its figures at the account screen's own edge until this change.
`apps/app/src/screens/place-screen.tsx` inset the whole of its content by 8, the city in the serif and the zone under it alike, and it held no row at all.
The heading inset is an alignment to a `PickRow`, so it belongs where rows stand: the account screen's facts were the quiet word over a list that holds one, and that screen's figures stood over nothing.
The screen went on 6 September 2026 with the press it cost and the city is a row on the You tab now, so what this paragraph decided not to move is no longer there to be moved.
Reading it there would use a constant outside the meaning its own name states, and would leave the next reader looking for the rows it lines up with.

It did not move the divider over the plant list on the opened space, because that one is already in line with the names under it.
`.index` draws a full-bleed list, where `.grouphd` is `margin: 16px 0 4px` and `.sp` is `padding: 12px 0`, so the heading and its rows are flush at the gutter and neither pays an inset across.
The app draws it the same way, and `GardenRow` beneath it carries no horizontal padding either, so giving that divider the row heading's fourteen would have pushed it fourteen dp to the right of the names it labels.
The block below it is `.pickrow` and its heading did move, which is why the opened space draws two headings at two insets: each is right about the rows under it, and the step between them is the step between the two cards.

## What the system needs to settle

**Whether `.pickrow` and `.btn-choice` are meant to line up.**
They do not today, and the app has now decided that they are.
If the six dp is deliberate, this is the item to say so on, and to say what it is for.

**Which figure moves if they are meant to line up.**
The app moved the row to the control, on the captain's own reading.
The other answer is that the control moves to the row, which would take `.btn-choice` to `padding: 12px 14px` inside its boundary and would move every control in the product.

**Whether the row's inset should be published as a relation rather than as a number.**
`space.md` plus `border.meaningful` is what the app now draws, and written that way it survives a change to either figure, where `18px` in a stylesheet would not.
The same question is open on the field, in `docs/design-requests/2026-09-05-a-field-that-reads-as-unboxed.md`.

**Where the group heading's four dp comes from.**
It is drawn as four and the app now keeps it as four by paying the row's own boundary and then one spacing step less across.
Four is `space.2xs`, the smallest step of the scale, so the app derives the heading's inset from the row's own rather than restating it.
What is open is whether the card means that step or a figure that happens to equal it, because only the first survives a change to the row.

**Whether the two screens behind the You tab should share one leading edge of their own.**
The account screen and the city screen stated their facts at one edge until this change and stated them at two after it, because one of them held a row and the other held none.
Both of those shapes went on 6 September 2026: the city screen went, and the account screen became a list of rows, so it holds one edge rather than two and the question is now about the tab and the one screen behind it rather than about two screens.
Neither is wrong about the list it draws, and the row's own relation cannot be said about a screen with no rows in it.
If a shared leading edge for that tab is wanted, the honest form of it is a layout token of its own rather than the row heading's inset borrowed, and which of the two the system means is the card work's to settle.

**Whether a group heading holds the screen gutter or holds four dp inside its own rows.**
On the card it did both at once: a list inset 12 from the panel, a heading inset 8 inside that list and rows inset 12 inside it, so the heading landed on the 20dp gutter and its rows sat four dp inside the heading.
Raising the row's inset to 18 cannot satisfy both, because the step is what carries the heading, so the heading moved with its rows and off the gutter.
Which of the two relations a group heading is really for is the system's to say, and it is the one this change could not answer for itself.
