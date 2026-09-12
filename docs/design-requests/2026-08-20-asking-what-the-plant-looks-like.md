# Asking a gardener what the plant looks like: the one surface a stage machine cannot supply

**A record of what was asked on 20 August 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Raised 20 August 2026, building the stage machine.

Staged for hand-back to the design project.
Nothing here was written into the design system: firstmate owns every write to it.

## What is being asked for

A place where the product asks the gardener what their plant looks like now, and files the answer as the plant having reached a named stage.

Every one of the 35 curated crop records publishes a stage spine, and the engine's whole rule set is gated on where a planting stands on it.
A stage after the first is entered in one of three ways, and the catalogue uses all three: a job the gardener answered, a number of days since the stage before it, or something only a person looking at the plant can know.
The first two need no design and are now built; see `packages/task-engine/src/stage.ts`.
The third has no surface anywhere in the product.

The consequence is not marginal.
**Every one of the 35 records gates its second stage on an observation**, and all 36 of the catalogue's time-based gates sit at position three or later.
So no planting in any garden can reach any stage past its first, and the season a real gardener gets is watering.
The MVP walkthrough of 19 August measured it: `water.outdoor` x 40 in Minneapolis, one hundred per cent watering, and three of nineteen rules firing.

## What the record already publishes

The question itself is curated, cited where a citation is possible, and held to design system amendments A5 and A6 by a gate in the crop schema.
There are 125 of them across the catalogue. Four, as they stand:

> Can you see a line of small green shoots along the row?
>
> Does the plant have two or three pairs of proper leaves above the seed leaves?
>
> Are there small green fruits set where the flowers were?
>
> Is the shoulder of a root showing at the soil surface, and is it about {{2.5 cm}} across?

So the words are not what is missing. What is missing is where they are asked and what the answers are.

## Why `voice-confirmation.html` does not already cover it

It is the closest card and it rules itself out, in its own first panel.

> **1. A question answerable from memory in two seconds.**
> _Did it rain at yours?_ passes. _Is the soil dry below the surface?_ fails.
> The second one needs the user to walk outside and dig, which is work. If it is work, it is a task with a window like any other task, and it is scheduled rather than asked.

Every one of the 125 prompts is in the failing column.
They all need the gardener to walk outside and look at the plant.

The card's own instruction is that such a thing is scheduled as a task with a window.
`observe.confirm` is already that: a task family with a window of one to seven days, whose own rationale in `data/enums/task_family.yaml` names germination first.
So the missing piece may be small. It is still three decisions, and none of them is the app's to take.

## The three decisions

### 1. What heads the card

A task card headline is capped at 48 characters, which is `renderRule.taskHeadlineMaxChars`.
Six of the 125 prompts fit; the median is 66 and the longest is 135.
So the prompt is the card body, and the headline is something else.

The existing confirmation writes `Did you {job}?` from the family's own completion verb.
An observation has no verb, because the gardener is not being asked to do anything.
Something per stage is what is left: a line for `germinated`, one for `seedling`, one for `flowering`, and so on down `data/enums/stage_key.yaml`.

That is seven sentences of product voice, and writing them in the app would be extending the system from inside a task template.

### 2. What the answers are

The card states the shape and forbids the obvious wrong one by name.

> Up to 3 degrees, never a boolean. "A little" is the answer that carries the most information.
> Do: **It poured · A little · It stayed dry.** Do not: **Yes · No · Not sure.**

For a germination check the true middle degree is real: part of a row comes up and part does not, which is a fact a gardener can see and which changes what the product should say next.
What each degree settles is the harder half.
The answer log holds three answers and no more, in `apps/app/src/record/answers.ts`: `done`, `declined` and `not-today`.

- The affirmative degree is clean. It says the plant reached that stage, on the day the gardener names, and the stage machine takes it from there.
- **Nothing yet** is neither of the other two. `declined` means the job did not happen and will not, which closes the record; a seed that has not come up yet is not a closed record. `not-today` is a deferral that files nothing, which throws away a gardener saying they looked and saw nothing.
- The middle degree, on a crop where partial germination is normal, has nowhere to go at all: a planting stands on one stage and cannot stand on two.

### 3. Whether it is one card per plant

`observe.confirm` today asks about one job.
An observation is about a plant, and a bed of four crops that all germinate in the same week would be four cards on one morning.
The garden ladder has an answer to counts elsewhere, and `scenario-quiet-day.html` and the day's own four-card cap both bear on it.

## What the app has built in the meantime, and what it deliberately has not

Built: the spine walker, in `packages/task-engine/src/stage.ts`.
It advances a planting on what is known, honours the two gates that need nobody, and **names what it is waiting on rather than filling it in**.
Where a stage is waiting on an observation it returns the record's own prompt with it, so the surface, when it exists, reads the question off the same field this does.

Not built, and not by accident:

- No card, no control and no words. There is no design for them and inventing one is the failure the design system exists to prevent.
- No observation store, no column and no migration. `0022` and `0023` both refuse to write `planting_stage_events` on the ground that "inventing its first row would be this file deciding what the log is for", and the same argument holds here: what an observation records depends on what the gardener is asked.
- No use of `typical_duration_days` to guess. It sits on every stage beside the condition and would make a plausible substitute, and using it would be the product claiming a plant had germinated because the average one would have.

## What is worth an answer first

Whether an observation is an `observe.confirm` task with degrees, or a fourth thing the day hands over.
Everything else follows from that, and it is one sentence from the design system.
