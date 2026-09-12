# Months a gardener can open

**A record of what was asked on 11 September 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Staged for hand-back to the design project.
Nothing here was written into the design system: firstmate owns every write to it.

Raised 11 September 2026, out of the captain's own words: "You can see the next month, but it is not clickable, this is a frustrating experience. Show the next few months, and make them clickable to see if there is anything there."

It records what the app now draws that no published card draws, so the departure is on the record rather than silent.

## What moved

The diary's month strip reached one month past today and none of its chips did anything.

It reaches the end of the growing season now, up to a measured ceiling, and every chip is a control that carries the book to that month's own chapter.

Three things follow, and each is an extension to what the system publishes.

## A chip is a control

`component-navigation-rail.html` and the diary's own card draw the strip as an indicator, and it stays one: it filters nothing, and the book is still one lane filed by date.
What changed is that pressing a chip scrolls the lane to the chapter that month opens, which is the same book read from a different place rather than a book split into months.

The control is the app's own `Pressable`, so it carries the focus ring every other control carries, and it is named in words rather than in the three letters the chip draws.
`openMonthLabel` in `apps/app/src/diary/copy.ts` writes that name, as `Open September`, because `Sep` is not a name to read out.

The chip is drawn at the size it was always drawn at and reaches the touch floor with `hitSlop`, which is `foundations-space-shape.html`'s own rule that 48 is the pressable area and not the drawn control.
The reach is spent above and below alone, because the chips are adjacent in one row and reach spent at the sides would overlap the chip next door.

**What the system is asked for**: whether an indicator that is also a way through should carry any mark of it, and what such a chip is called.

## A month with nothing in it says so

Nothing is ever filed ahead of today, so a month the strip reaches forward to is empty by construction.

Refusing to open it would be the product declining to answer a question the gardener asked, so the chapter opens and its heading says `Nothing yet` where a month behind today says `3 entries` and the current month says `4 so far`.

`NOTHING_YET` in `apps/app/src/diary/copy.ts` is that wording, and it is an extension: the diary card publishes the count forms and no form for a month the book has not reached.

**What the system is asked for**: the wording for a chapter with nothing under it, and whether such a chapter is drawn differently from one that is merely quiet.

## How many months the strip reaches

The number is measured rather than chosen, and it is seven.

At the 360dp floor the strip's own track is `layout.containerMin` 300 less `layout.screenGutter` 20 at each side, which is 260dp, with a `space['2xs']` 4dp gap between chips.
Seven chips are 33.71dp each and the widest three-letter month, `Mar`, is 29.40dp.
An eighth takes each chip to 29.00dp, which both `Mar` and `May` at 29.21dp overflow.

So seven is the most the narrowest supported width can draw, and `STRIP_MONTHS` in `apps/app/src/diary/book.ts` carries that measurement.

A cap is genuinely needed rather than defensive: Seville's climate cell has a 325-day growing season, which spans twelve months, so a strip reaching the end of the season without one would draw twelve chips at the 360dp floor.

**What the system is asked for**: whether a strip that cannot show the whole season should say so, and what it would say.

## The cards this departs from

The diary card draws a strip of six chips, all of them indicators, and no chapter with nothing under it.

Neither the count form nor the control is published, so both are marked as extensions where they are written.
