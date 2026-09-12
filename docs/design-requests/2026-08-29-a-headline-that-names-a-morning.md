# A headline that names a morning

**A record of what was asked on 29 August 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Raised 2026-08-29, against `timeline-task-card.html` and `scenario-notifications.html`.

`greenhouse.vent.excursion_likely` heads itself `Open the greenhouse this morning`.
Every other headline in the catalogue of forty-eight names the job and the plant and nothing about the clock.
This one names a morning, and it is the only headline that does.

It was found by the sweep the captain asked for on 29 August 2026, while unwinding stored copy off `tasks`.
That work makes a card's six sentences a function of the task's own figures rather than of the morning it was promoted on, so a template corrected today reaches every card already released.
It does not reach this, and the difference is worth stating plainly: a stored sentence going stale is a bug in how the product remembers, and a relative word inside a template is a claim the template makes on every day it is ever read.
Rewriting the sentence is the only thing that answers it, and the sentence is the design system's.

## What is wrong

The card is drawn on its own day and it is not the only surface that says it.
The daily message sends the job's own headline as its title, and it names an overdue job in the same message rather than a nag of its own, which `scenario-notifications.html` is explicit about.

A venting job carries a window of six to twelve hours, it sits at urgency 3, and the digest floor is urgency 3.
So a card raised yesterday morning and never answered is still `released` this morning, because the expiry sweep waits for the confirmation question before it gives up.
The digest names the job with the nearest window end, which is yesterday's rather than today's.
On the second morning of a hot spell the gardener is therefore told `Open the greenhouse this morning` about a morning that has gone.

Two more lines on the same template carry the same shape, and both are read the same way.
The card body opens `It should reach {outdoor_max} outside today with a lot of sun`.
The success criterion says the house is `still` inside its band, which is a claim about a day.

## Why the app cannot answer it

A relative word is only safe where every surface that can read the sentence is bounded to the day it was written on.
That is true of the hardening-off family, which is the only other family whose copy names a day: its window is exactly twenty-four hours, so no surface can carry it into a second one, and it sits at urgency 2, one below the floor, so the daily message never names it at all.
It is not true here.

Changing the window or the urgency to make the word true would be tuning two figures that were each chosen for their own reason.
Six to twelve hours is how long a house is worth opening for, and urgency 3 is where a job the gardener has to act on today sits.
Neither was chosen to make a sentence safe, and moving either to protect a phrase is the kind of coupling nobody would find later.

## What is asked

**1. A headline for this job that does not name a morning.**
The app writes nothing of its own here and is not proposing one.
Something in the shape the other forty-seven take, naming the act and the place, would read the same on any morning it is drawn.

**2. Whether the card body may keep `today`.**
The body is drawn on the day screen alone, where the card only appears while its window still touches the day being drawn, so `today` is true wherever a gardener reads it.
It is asked because the headline and the body are one card, and a body that names a day under a headline that does not may read as an inconsistency rather than as a rule.

**3. Whether the success criterion may keep `still`.**
It is read in the task detail view, on the same day, and it describes a state rather than a time.
Confirmation is what is wanted rather than a change.

## What has been done meanwhile

Nothing.
The template is unchanged, because the words a gardener reads are the design system's and this is a wording question rather than a defect the app can route around.
`packages/task-engine/src/a-quoted-headline-carries-no-figure.test.ts` records the neighbouring property that a headline carries no measurement, which is what lets the engine's diary lines quote a stored headline rather than write it again.
