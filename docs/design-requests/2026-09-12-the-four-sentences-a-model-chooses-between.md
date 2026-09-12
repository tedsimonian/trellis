# The four sentences a model chooses between, and none of them is the design system's

**A record of what was asked on 12 September 2026, and not a statement of how the product behaves now.**
Read it for what was asked rather than for what is true now, because it is a record rather than a description of where the product stands.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Staged for hand-back to the design project.
Nothing here was written into the design system: firstmate owns every write to it.
Each item gives the sentence itself, where a gardener reads it, and what the engine proves before it may be offered.

Raised 12 September 2026, out of an audit of the one string a model has any say over.
Staging this does not block the branch, which is what `2026-08-15-the-word-for-a-window.md` and `2026-08-22-a-word-for-a-weather-job-past-its-window.md` both did.

## Why this is a design request at all

The connective clause at the top of a task is the one string a model has any say over.
Until this branch the model wrote it as free prose, and every gate on it was a gate on form: no slot it was not given, no figure it typed itself, no folk measure, no hardcoded unit, nothing over the card body cap.
None of those read the forecast back and asked whether the sentence was true of it, so "the ground has stayed dry for a week" passed all five on a week that recorded rain.

So the model no longer writes it.
`packages/task-engine/src/weather-clauses.ts` now holds a numbered catalogue, the engine proves each sentence against the forecast days between the day the pass stands on and the last day the job can be done on, the template's own curated clause leads the list, and the model answers with a number.
A false sentence is inexpressible rather than refused.

That closed the truth question and opened a voice one.
The four sentences below were written in code by a maintainer.
No card publishes them, nothing checks them as product voice, and they reach a gardener exactly as a template's own sentence does.
They are four phrasings rather than four screens, which is the same kind of ask the two requests named above made.

**Where all four appear is one place.**
Each is the first line of a template's stored `instructions`, and `apps/app/src/day/detail.ts` lifts that line out and draws it on the task detail screen behind the `Why now?` control.
So a gardener meets one of these sentences as the product's stated reason for asking them to do a job today.

## The four sentences

### 1. No frost is in the forecast between now and the last day to do this.

**Where it appears.**
Direct sowing, both templates.
Planting out, into the open ground and into a bed under glass.
The last night of the hardening-off run, where the plants are left out.

**What it is proved over.**
Every forecast day between the day the pass stands on and the last day the job can be done on carries a frost band of `none`.
That stretch is what the words "between now" name, and it is not the job's own window: a sowing card is released before its calendar band opens, so the window can sit wholly ahead and the nights in front of it are nights the sentence speaks for.
The band is derived in one place from the frost probability and read as it stands, so no threshold was chosen for this sentence.
It is withheld unless the forecast reached every day of that stretch, because a claim about all of it read off part of it asserts something nobody published.
It is withheld from a job carried out indoors, and it is deliberately not withheld from a job under glass, because an unheated house has lost its heat to a clear sky by dawn.

**15 words.**

### 2. Rain is forecast before the last day to do this.

**Where it appears.**
Direct sowing, both templates.
Planting out into the open ground, and not into a bed under glass.

**What it is proved over.**
At least one forecast day inside the window, and before the window's last day, published any depth of rain at all.
Rain is rain at whatever depth the source stated, so no threshold was chosen for this sentence either.
It is the one sentence of the four a forecast that stops short of the window can still settle, because rain in the first three days of a three-week window really is rain before that window closes.
It is also the one of the four read over the window rather than over the stretch from now, and for the same reason it survives a short forecast: one day settles it, so a shorter run can never make it true where the longer one makes it false, and rain the day before a sowing window opens is rain before the deadline without being rain that waters the seed in.
It is never offered to a watering job, which is raised precisely because the forecast rain falls short of what the crop needs.

**10 words.**

**The question this sentence raises, and it is one this project has answered once already.**

`2026-08-22-a-weather-deadline-that-reads-inclusively.md` was raised and answered on 22 August 2026, over the status line rather than over this sentence.
It states that `before` reads exclusively, so a line written that way says the gardener has until the day before the one the product means.
It states that what cannot stand is `before` over a day that is itself usable.
The app acted on it: `deadlineKicker` writes `{Weather}, up to {weekday}` and no longer writes `{Weather} before {weekday}`.

This sentence uses the construction that ruling went against, and so does sentence 4.

What this branch changed is the proof and not the words, because the words are not the engine's to write.
Both sentences are now read over their own run of days minus that last day, so "before the last day to do this" is only offered where rain really does fall before the deadline day, and evaporation is only summed over days the sentence claims about.
That makes the arithmetic agree with the exclusive reading rather than argue with it.

Two things follow, and both are the design system's to settle.

Whether a wording that reads inclusively is wanted here, as it was wanted on the status line.
The app already has an inclusive shape it measured and photographed, and the card one row down already reads `Any day up to {weekday}`, so a gardener is reading that sense elsewhere on the same surface.
Nothing is proposed here: the constraints a wording has to satisfy are listed under the one-day-stretch question below and they apply unchanged.

Whether a wording a one-day stretch could keep is preferred to silence, which is the same question the section below asks and it now reaches these two sentences by a second route.
Under the exclusive reading a job that has to be done today holds no day before its last, so neither sentence can be proved on one at all, whatever its wording says about a stretch.

### 3. No rain at all is forecast between now and the last day to do this.

**Where it appears.**
Watering an outdoor bed, both templates, and nothing else.

**What it is proved over.**
Every forecast day between now and the last day to do the job published a rainfall depth of nought.
It is withheld unless the forecast reached every day of that stretch, for the reason sentence 1 is.

**15 words.**

### 4. The forecast takes more water back out of the ground than it puts in before the last day to do this.

**Where it appears.**
Watering an outdoor bed, both templates, and nothing else.

**What it is proved over.**
The reference evapotranspiration the source publishes, summed from the day the pass stands on up to but not including the last day the job can be done on, is strictly greater than the rainfall the same source publishes across the same days.
It is summed from now rather than from the day the window opens, because a sum over part of a stretch is not a sum over it, which is the reason sentence 1 reads the same stretch.
The last day is left out because the sentence says "before the last day to do this", which is the construction sentence 2 raises above.
Both are carried in millimetres for exactly this comparison, which is the schema's own stated reason for the unit.
A day that publishes no evapotranspiration at all withdraws the sentence rather than counting as nought, because nobody having said is not the same as no loss.

**21 words, which is the one thing here that is measurably outside a published rule.**
The voice card's instruction cap is 18 words, and `apps/app/src/sign-in/copy.ts` already holds the product's own first-run promise inside it.
This sentence is 21.
It is inside the 140-character card body cap and it is the longest of the four by a wide margin.

## The question this branch could not answer: a stretch that is one day long

This is the part the branch acted on, and it acted by withholding rather than by writing new words.

**Three of the four sentences are written as a stretch of days.**
Sentences 1, 3 and 4 all say "between now and the last day to do this" or "before the last day to do this", and a gardener reads that as covering a run of days.

**Two families never get a run of days for a sentence to be about.**
A watering window is exactly 24 hours, and so is one day of the hardening-off run.
Both open on the day the card is released, so the stretch between now and the last day to do the job is that same single day.
Over the ten committed fixture gardens every one of the 978 watering raisings and every one of the 190 hardening raisings carried a window of exactly one day.

**So the sentence claimed a run of days the job did not have, and on a watering that is a fabrication.**
Take a bed the product asks a gardener to water today, on a day the forecast holds 6 mm of rain for tomorrow.
The window is today, today is dry, so sentence 3 is proved and offered.
The model may choose it over the template's own curated sentence, which is "Only {rain_depth} of rain is forecast over the next few days, which is not enough for this crop." and carries the figure the forecast actually published.
The gardener loses the 6 mm and gains a sentence their own next day contradicts, in one move.

**What the branch did.**
Where the stretch between now and the last day to do the job is a single day, a sentence written as a run of days is not offered at all.
It is the stretch the gate counts and not the window, so a job released ahead of a window one day long still names a run of days and keeps its sentence; neither watering nor hardening off is ever released ahead of its own window, which is why that distinction changes nothing either family does.
Nothing was reworded, because the words a gardener reads are the design system's.

**What that costs, measured.**
`docs/weather-clause-offer-measurement-2026-09-12.md` holds both tables.
Watering goes from 884 model calls to none.
Sentences 3 and 4 name the two watering templates and nothing else, so as they are worded neither can now reach a gardener at all.
Sentence 1 keeps the two sowing templates and the two planting-out templates and loses the overnight hardening step.

**What the design system is asked to settle.**

Whether a narrower wording exists that a one-day stretch can keep, which is the alternative to silence and is the reason this is a request rather than a note.
Nothing is proposed here on purpose: a wording is new copy and new copy is the design system's.
What a wording has to satisfy is stated rather than designed, and it is four things.
It may name no slot, because a sentence offered beside any template's own fallback cannot depend on one template's figures.
It may state no figure, no unit and no folk measure, under amendments A5 and A6, which the same vocabulary files gate.
It has to read under the 140-character card body cap once filled.
And it has to be true of a job whose whole stretch is today, which is the whole of the ask.

Whether withholding is the right default where no true wording exists.
The branch took silence, on the reasoning that a gardener who reads nothing has lost nothing and a gardener who reads a false sentence has lost the true one it replaced.

Whether these four sentences are product voice at all.
They were written in code, they are the only sentences in the product a model picks between, and the 21-word one is outside the voice card's own instruction cap.

Whether sentences 2 and 4 should go on saying `before` over a day that is itself usable, which is the question raised beside sentence 2 above.
The proof has been narrowed to match the exclusive reading this project already settled on; the words have not been touched, because they are not the engine's to write.

## What is not being asked

Nothing in the app changes on any answer to this.
The catalogue is read by the engine, the sentences are stored on a task at promotion, and a new or reworded sentence is a change to one file in `packages/task-engine` plus its own proof.

Whether the writable sentence should exist at all is a separate question and it is going to the captain with the measurement rather than with this request.
An answer that deletes the mechanism outright makes every question above moot, which is why nothing further was built into it.
