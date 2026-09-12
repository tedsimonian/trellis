# A weather deadline that reads inclusively

**A record of what was asked on 22 August 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Staged for hand-back to the design project.
Nothing here was written into the design system: firstmate owns every write to it.

Raised and answered 22 August 2026, out of the review of the pass that corrected the frost window.
It is the other half of `2026-08-22-a-word-for-a-weather-job-past-its-window.md`, and it should be read after it.

## The gap

`component-status-line.html` publishes `{Weather} before {weekday}` for a weather job with a day or more of slack left.

The weekday the app has to put in that slot is `lastUsableDate`, which is the last day the job can still be done.
`before` reads exclusively, so the line says the gardener has until the day before the one the product means.

That was harmless while the shape was unreachable.
`pushFrostProtect` asked for an eighteen-hour window measured from the pass, so a frost card never had a day of slack and the weekday branch was never taken; the same document records why.
Closing the frost window on the night of the frost made the shape reachable for the first time, and it immediately drew this over the card it belongs to:

| Where     | What it said                                   |
| --------- | ---------------------------------------------- |
| Kicker    | `Frost before Saturday`                        |
| Headline  | `Cover the tomato on Saturday night`           |
| Card body | `Cover the two pots on the bench before dusk.` |

One card, one glance, two different Saturdays.

The headline and the body have since stopped saying either, so read that table as the card on the day the gap was found.
The captain reversed the naming of the night on 23 August 2026 and `2026-08-22-a-word-for-a-weather-job-past-its-window.md` records why: a card's words are frozen at promotion and read on whatever later day the card is still standing, so nothing stored may name a night.
That narrows the fault to this line and does not close it.
The kicker is now one of the two things on the card that say when the job has to be done, the window bar being the other, and it is the only one of them that says it in words, so `before` over a day the gardener can still act on is the whole of what a reader has to go on.

## Why the fact was not moved instead

Because the fact is right and the words are wrong.

Naming the day after the last usable one would make the line true by making it point at a day the frost has already been and gone on.
Telling a gardener a later day than the frost is the worse of the two errors by a long way: fleece put on a night late is fleece that saved nothing.

## What the app writes now

`{Weather}, up to {weekday}`, which is `Frost, up to Saturday` and `Heat, up to Saturday`.

Two things about it are deliberate.

**It is the `{Weather}, {when}` family and not a new construction.**
`Frost, last day for it` was settled the same day for a weather job at nought slack, and `{Weather}, past the time for it` is staged for one past its window.
Three lines about one job over its own life read as one family rather than as three shapes that happen to share a hue.

**`up to` is the design system's own inclusive wording.**
The span one row down already reads `Any day up to {weekday}` for a job with no weather on it, so the sense a gardener has to take from the line is one they are already reading elsewhere on the same surface.

It is inside the derived cap in `apps/app/src/day/kicker-cap.test-helper.ts`, which is 27 characters rather than the 31 `renderRule.kickerMaxChars` publishes.
`Frost, up to Wednesday` is the widest of them at 22 characters, and it measures 178.77dp in a replica of the card's own 235.00dp box on the pinned Roboto, against the 218.28dp the widest sentence in the whole set takes.
It was read off the rendered app as well as counted: `day-frost` and `day-heat` are keyed to it in `tools/visual-harness/src/surfaces.ts` and their pictures were re-taken.

## What the design system is asked to settle

**Replace `{Weather} before {weekday}` on `component-status-line.html` with a shape that reads inclusively.**
`{Weather}, up to {weekday}` is what the app writes and what it has been measured and photographed at, so adopting it costs nothing.
Any other inclusive wording is fine and the app follows the card; what cannot stand is `before` over a day that is itself usable.

**Say whether the non-weather span moves with it.**
`Any day up to {weekday}` is already inclusive and already correct, so nothing forces it to change.
It is raised only because the two shapes sit one row apart on the same card and a reader will compare them.

## What the app changes once the card is pushed

Nothing, where the card adopts the shape above.

Where it settles on different words, the whole of the change is the weather branch of `deadlineKicker` in `apps/app/src/day/copy.ts`, the two entries in `STATUS_KICKERS` in `apps/app/src/garden/harness-garden.ts`, the two `drawnWhen` strings in `tools/visual-harness/src/surfaces.ts`, the named sweep in `apps/app/src/day/kicker-length.test.ts`, and a re-baseline of `day-frost` and `day-heat`.
