# The day moving on from a job the detail view is open on

**A record of what was asked on 23 August 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Recorded 23 August 2026, after the design system settled the wording and the hue for a case the app was drawing nothing at all for.
Unlike most files in this directory, this is not a request waiting on an answer: firstmate landed the section on the card first, and this records what was settled, what the app built from it, and what it still leaves open.

The defect is finding 2 of the control sweep of 22 August 2026, in `data/trellis-every-control-does-something/report.md` on the firstmate box.

## What was wrong

A gardener opens a job from the day, puts the phone down, and picks it up the next morning.

The task detail view is a screen pushed over the Tasks tab, so the tab bar is not drawn while it is up.
The app holds one clock, and `apps/app/src/use-clock.ts` reads it again on two events by design: the app returning to the gardener's hand, and the phone's own calendar turning over.
Either one rebuilds the day underneath this screen.
When the rebuilt day is no longer on the job the screen was opened on, and no answer has been filed, nothing calls the way back.

`onTheStage` in `apps/app/src/screens/task-detail-screen.tsx` answered null in that case, and the screen drew a bare canvas: no bar, no heading, no words, and no drawn way off it.
Android's own back gesture still popped the stack, so nobody was trapped, but the app had drawn them nothing and told them nothing.

The shape was already known here.
`MissingAnswerScreen` and what is now `apps/app/src/missing-answer.ts` were built on 19 August 2026 to end exactly this in the Garden stack, where a walkthrough met the blank page four times.
The Tasks stack still had it.

## What the design system settled

`timeline-task-detail.html` gained a section, "When the day has moved on from the job", which settles both halves.

**The wording**, transcribed rather than composed:

- Heading: `The day has moved on from this job`
- Sentence: `This job was on an earlier day, and the day I am holding now does not carry it. Anything you had already told me about it is written down, and the rest of your day is untouched.`

**The hue**, and the reasoning is what makes it load bearing.
The four absences the Garden stack meets are the app admitting it cannot show the gardener something, so they are ruled in the rust of a failure.
A day moving on is not a failure: nothing went wrong, time passed, and the record is intact.
So this case takes the slate of the unconfirmed status, which is the hue this system already spends on a gap in the record rather than on a job going wrong.

The card's rule therefore reads its hue off the case, the same way the status line reads its hue off its status.

## What the app built

One component with one hue axis, and no second card.

`apps/app/src/missing-answer.ts` is the decisions half and it moved up a directory in this change.
It sat under `garden/` while the Garden stack was the only stack with this shape; the Tasks stack now has the same shape, and a near-copy of the module in `day/` is how two readings of one rule come to disagree.
It holds five absences now, and each row carries a heading, a sentence, a hue and the line a maintainer reads.
`hueForMissing` is the new column: four rows answer `late` and the fifth answers `rest`.

`FailureCard` in `apps/app/src/ui/statements.tsx` takes a `hue` that defaults to the rust, so no existing caller states one and none changes.
Two named styles carry it, which is how `Band` already carries its own hue: both palettes are still built once at module load and the drawing never joins a role name to a scheme itself.

`MissingAnswerScreen` reads the hue off the case rather than taking it from its caller, so the card and the log line come out of one decision and a sixth absence cannot arrive half answered.

The task detail view now tells its two absences apart.
The frame device storage takes is still the canvas, because nothing is known yet and a card saying the day has moved on would be a claim about a day nobody has read.
The day having moved on draws the pushed screen with the card on it and the way back in the bar over it.

**The card makes a claim about the day, so the question behind it is a question about the day.**
The sentence says "the day I am holding now does not carry it", and every reading narrower than the whole day makes that false while the day behind the screen is still handing the gardener the job.
Three narrower readings were available and each was wrong in its own way.
A candidate identifier is keyed on the day the engine generated it, so a watering job or a day of a hardening-off run re-issued the next morning is the same work arriving under an identifier the screen had never seen.
The stage is only the first unanswered job, so a job sitting behind a frost card released overnight is carried by the day and is not on the stage.
And the stack behind the stage is capped at `dayMaxCards`, so a fifth job is carried by the day and is not even in it.

So the screen asks two things the repository already owns.
`jobsOn` in `apps/app/src/day/day.ts` is its answer to what a day is still asking for, ordered, uncapped and with both readings of the answer log already taken, and `useDay` hands it down beside the screen and the season sheet for the reason it already builds the sheet there, which is that two readings of one day must not disagree.
`jobKey` beside it is its answer to what tells one job from another across days, which the day's counted line and the season sheet already read.
Where the day still carries the work, the screen draws it, using the day's own reading of it rather than the card the screen was opened from.

## What this leaves open, and one thing it does not

Two of them are cases the settled sentence can still be wrong about, and they are opposite shapes rather than two sizes of one thing.
In the first the day really has dropped the job and one clause of the sentence over-claims.
In the second the day is carrying the job, so the heading and both clauses are wrong about it.
Neither is a regression: both paths drew the blank page before this change.
Two more are questions about the surface rather than about the sentence, and the last of the five is a defect that was fixed here and is written down so nobody reads it as a limitation.

**The first open case: a job withheld from today's plan, where the day itself has not moved.**
The plan can be rebuilt under this screen without the calendar turning over.
`useForecastRefresh` is mounted app wide in `apps/app/src/app.tsx` and fires on the same two clock events this screen reacts to, and `rebuiltSeason` in `apps/app/src/season/replan.ts` keeps only the days before today and replays today against the fresh forecast.
So a gardener can open a watering job at nine in the morning, come back two hours later to a forecast that now carries rain, and find `waterOutdoorHold` has withheld that job from the same day they are still standing in.

The heading survives that case: the day really has moved on from the job, whatever the date reads.
The clause that over-claims is the sentence's first one, `This job was on an earlier day`, which is false when the date has not changed.

What the screen does today is draw this card, sentence and all, because there is one settled wording for the case and inventing a second would be product voice this repository does not own.
That is deliberately better than the blank page it replaced and it is not the finished answer.
The system is being asked whether that first clause should be conditional on the date having changed, and if so what the same card says on a day that did not.
This is filed as a follow-up so it is picked up as its own slice rather than being built here.

**The second open case: a template flipping under one piece of work, where the day is still carrying it.**
This is the opposite shape to the one above and must not be folded into it.
There the day really has dropped the job, so the heading holds and one clause over-claims.
Here the day is handing the gardener that very card, so the heading is wrong and so are both clauses of the sentence.
It is bounded to the one morning a template flips under a piece of work the detail view was left open across, and the screen goes back to drawing the job on the mornings either side of it.

The screen matches the opened job against the day through `jobKey`, which is the template and the planting together, and several families re-issue one piece of work under a different template.
Three paths do it, and all three were read off the engine rather than reasoned about.

1. `acquisitionCopy` in `packages/task-engine/src/generate.ts` picks `acquire.seed` while the sowing job is still ahead and `acquire.seed.sowing_open` once it stands, for the same planting and the same supply.
   The two windows are adjacent and never overlap, so the flip lands on the morning the sowing job appears.
2. `hardeningCopy` in the same file walks `harden_off.first_day` on day one and then `harden_off.sheltered`, `harden_off.open_sun` and `harden_off.overnight`.
   It flips on the morning of day 2, day 10 and day 13 of a run, which is three mornings of every hardening-off run rather than a rare corner.
3. `wateringCopy` flips `water.outdoor.dry_spell` to `water.outdoor.keep_it_even` on the day the planting reaches a stage its record names a consistency fault at.

The imprecision is in `jobKey` in `apps/app/src/day/day.ts` rather than in this screen, and three surfaces already read it and already carry the same split: the season sheet's row folding, the held-back count under the day, and the moved-jobs count in the replan.
So closing it means changing the one definition of what the same piece of work is, which moves two surfaces this change was never asked to touch.
The family alone is not the answer either: `acquire.seed` and `acquire.growing_medium` share the family `acquire` for one planting and really are two jobs, so matching on the family would collapse them.
The identity question is filed as its own slice rather than settled inside this screen.

What the screen does today is draw the card on that one morning, and the captain settled on 23 August 2026 that it ships that way.

**A job the day still carries behind another card was never a residual. It was a defect, and it is fixed.**
Read it apart from the two cases above rather than with them.
A frost or watering job released into the day outranks an open job and takes the stage from it, and the four-card cap holds a fifth job back, so the opened job can be carried by the day while being neither the stage nor in the stack the stage came out of.
Nothing about the heading survives that: the day has not moved on from the job at all, and both clauses of the sentence are wrong about it.
The screen no longer says any of it there, because it now asks the day rather than the stage.
An accepted limitation and a defect read alike in a note like this one, and this one is neither of the two being asked about.

**What the bar over the card is titled.**
The card settles the heading and the sentence and says nothing about the bar.
Every other pushed screen in the product titles itself with the row the gardener pressed, and here what they pressed was a task card whose job the day no longer carries, so there is nothing left to name it with.
The app writes `Tasks`, which is the tab's own name and where the way back leads, and it invents no voice to do it.
If the system would rather the bar carried the job's own headline, that is a different answer and it needs the screen to keep the headline it was opened with rather than reading it off the day.

**What a return morning should show at all.**
This is the narrower half of an open product decision that `apps/app/src/day/state.ts` already records against `DayScreen.answeringAt`: on a long return the header, the weather line, the kicker, the window bar and the season sheet all still speak for the stale day while the footer speaks for now.
What this change settles is that the detail view no longer draws nothing.
It does not settle whether the gardener who comes back a week later should be offered the job again, and nothing here should be read as having settled it.

## What the app did not do

It did not build the companion case.
`voice-confirmation.html` gained "When the season no longer holds what the question is about", which is the same shape one level down, on the card rather than on the screen.
That is filed separately.
It is also unreachable today: all thirteen confirmations in the shipped season are `observe.confirm.harvest`, which ask about the day they are handed over on.
