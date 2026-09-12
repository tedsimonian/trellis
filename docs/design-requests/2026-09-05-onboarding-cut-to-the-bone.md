# Onboarding cut to the bone

**A record of what was asked on 5 September 2026, and not a statement of how the product behaves now.**
Read it for what was asked rather than for what is true now, because it is a record rather than a description of where the product stands.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Staged for hand-back to the design project.
Nothing here was written into the design system: firstmate owns every write to it.

Raised 5 September 2026, out of the captain's playtest of the same day.
It records a departure from four published cards so that the departure is on the record rather than silent.
It is not an argument for reversing it: the captain's instruction overrules the card and the app follows the captain.

## What moved

The captain, in their own words: "For the onboarding process, it is way too many questions and too many words and too many information in general. Keep it simple. Ask for the location. Ask where it's going to be grown. Ask what the containers you have, how much time you have, and how much sun."

And immediately after, a sixth thing in the flow: "Also, on the onboarding, you need a step before recommending plants and allowing the user to select the plants they want."

So setting up is six steps rather than seven, adding a bed is five rather than six, and the five questions are asked in the captain's own order: where the gardener is, where they will grow, what they will grow in, how much time a week, how much sun.
The sixth step is the whole curated catalogue, and the shortlist is the screen behind it rather than the screen in front of it.

**The sixth ask reads as "the selection step is the new step and it stands in front of the recommendation", and that reading was confirmed on 6 September 2026.**
`apps/app/src/screens/onboarding-walkthrough.test.tsx` measures both halves of it, in "asks the captain's five questions, in the captain's own order" and in "shows the whole catalogue before it recommends anything".
Whether the whole thirty-five-row catalogue belongs in front of the eight-crop recommendation is a separate question, and it is being put to the captain against the build rather than against prose.
It is not this branch's to settle and it does not block this branch.

Four walks, counted by pressing the real flow rather than by reading the table.

| Walk                     | Screens before | Screens after |
| ------------------------ | -------------- | ------------- |
| First garden, raised bed | 19             | 12            |
| First garden, pot        | 17             | 10            |
| Adding a bed, raised bed | 17             | 10            |
| Adding a bed, pot        | 15             | 8             |

The first screen that names a plant is the eleventh rather than the nineteenth.
The container questions are five screens for a raised bed where they were ten, and three for a pot where they were eight.
The answers a gardener has to give before a space can be built are nine rather than thirteen for an outdoor raised bed, ten rather than thirteen under glass, and seven rather than eleven for a pot.

Five screens went altogether: the preface saying what is fixed, the read-back, which way the bed faces, what the bed is for, and the list of what is already growing in it.
Two questions went without a screen of their own going with them, which are what is beside the bed and what is over the top of it.
One question went that was never on this flow's own count, which is whether the container is already filled.

## What each dropped answer was replaced by

One row per answer the flow stopped asking.
No row is a deletion: every column stays where it is, no migration was written, and every one of these answers is still reachable from the space's own settings or from the Garden tab.

| Answer                    | Column                     | Classification | What a space carries instead                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ------------------------- | -------------------------- | -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Which way it faces        | `aspect_degrees`, optional | Honest default | Absent, which already read as "Not sure which way" on all four surfaces that draw it. No engine rule reads it. **Named loss** below.                                                                                                                                                                                                                                                                                                                                                                                    |
| What the bed is for       | `purpose`, optional        | Honest default | Absent. Setting up passes a literal `trying_it` to the shortlist, which excludes no category and orders the easiest crop first, so setting up's own shipped list does not move. The bed's own settings still answer the question, and `shortlistForSpace` in `garden/add-planting.ts` still passes `input.space.purpose ?? 'trying_it'`, so a bed that has been answered is offered a narrowed list when a plant is added to it. Nothing in `packages/task-engine` ever read the column. **What is really lost** below. |
| What is beside it         | `shade_level`, NOT NULL    | Honest default | `none`, which says the asked sun hours are the whole of what is known about the light. No engine rule reads the column. `set_space_sun` is where it is answered.                                                                                                                                                                                                                                                                                                                                                        |
| What is over the top      | `shade_level`, NOT NULL    | Honest default | The same column and the same value: the two questions were one answer.                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Is there soil in it       | `already_filled`           | Honest default | The key is left off rather than written false, which is what every container written before the question existed carries. **Named loss** below.                                                                                                                                                                                                                                                                                                                                                                         |
| Is anything growing in it | `plantings`                | Honest default | Nothing. A plant the gardener is looking at is written the way every other pick is. **Named loss** below.                                                                                                                                                                                                                                                                                                                                                                                                               |
| What is growing in it     | `plantings`                | Honest default | The same. `garden/already-growing.ts` is still the way in from the Garden tab and is unchanged.                                                                                                                                                                                                                                                                                                                                                                                                                         |

Three answers were kept and defended rather than dropped.
The depth band is kept because `depth_cm` is what `depthSuffices` compares a crop's own rooting depth against, and a bed measured wrong offers a crop that then fails in the ground.
The two length bands are kept because `volume_l` is what `plantCountFor` derives a container's plant count from, and a count derived from a guess is a seed card promising the wrong amount of seed.
The greenhouse structure is kept because the schema will not accept a greenhouse space without a profile, so it stays as a one-press detour inside step two rather than as a question of its own.

### The three named losses

**A bed described from now on says it does not know which way it faces, for the life of the space.**
The aspect row on the bed's own settings is read-only, by the captain's ruling of 24 August 2026 that anything the task generator reads to decide what to grow and when is fixed for the life of the space.
So this is the one dropped answer a gardener cannot go back and give.
It costs nothing the engine plans with, because no rule reads the column, and it costs the four surfaces that draw the bearing their sentence.

**A gardener whose bed is already full is handed one filling job they did not need.**
`fillVolume` in `packages/task-engine/src/acquire.ts` is the one real reader, and absent raises the job exactly as it already did for every container written before the question existed.
The job is answered once and does not come back, and the answer is still changed from the container's own settings.

**A plant already standing in the bed is written as chosen rather than as growing.**
It was written `active` at the `seedling` stage and started today, and it is now written `planned` like every other pick until the gardener says it is in the ground.
`garden/already-growing.ts` is untouched and is still the way to describe one from the Garden tab.

Nothing here degrades the season plan in silence.
The three losses above are each a job or a sentence rather than a plan, and the two answers the plan really rests on, which are depth and volume, are both still asked.

### One sentence was replaced on a screen that stayed

`It changes what I put in front of you next.` is off the purpose screen.
It is the note `apps/app/src/screens/space-purpose-screen.tsx` drew under the question, and the constant behind it went with it.
The screen itself is untouched, and so are its four answers, the row on the bed's own settings that opens it and the `garden_spaces.purpose` column.
So this is not a dropped answer: the question is still asked in the same words on the same surface, and what moved is the one sentence under it.

It went because the promise the word "next" carried stopped being true rather than because the playtest cut it.
The sentence promised a change to the step the gardener was about to walk into, and setting up does not ask this question at all from 5 September 2026, so there is no next step left for it to name.

The screen closes on this instead, which is an extension the design system has not published:

```
It changes which plants I suggest when you add one to this bed.
```

It is not false, and what makes it true is the one reader purpose has left.
`shortlistForSpace` in `apps/app/src/garden/add-planting.ts` reads the bed's own stored answer every time the gardener adds a plant to that bed, so a bed answered `flowers` really is suggested flowers the next time its owner adds one.
It says _suggest_ rather than _offer_ because a purpose narrows what is suggested and never what is reachable, which is this product's own rule that it suggests and never gates.

It is a different claim rather than a second wording of the deleted one.
The deleted sentence was about the next step of setting up, and this one is about which plants are suggested when a plant is added to this bed.

`garden-plot.html` and `scenario-onboarding.html` both still draw the old sentence and both are vendored byte for byte, so neither is edited here.
The two rows in `Design system catch-up` below are where that is recorded.

**What is asked:** publish this sentence, or confirm it.

## What the cards draw instead

### `scenario-onboarding.html`

**Seven steps, and the count is drawn.**
"Seven steps after sign-in, and the count is shown, because a progress bar with no number is a promise nobody made."
The count is still shown and the promise is still kept; the number is six on the first flow and five on the second.

**"Every added step has to earn a specific thing the agent could not otherwise compute."**
The card makes that argument for keeping the flow at seven, and the captain has made the same argument for six, so the disagreement is about which steps clear the bar rather than about the bar.

**"Purpose is not derivable from anything: a south-facing bed in zone 8b suits food and flowers equally well, and nothing about the place says which one this person wants."**
That is true and is not what the app decided.
The app decided that a question the shortlist alone reads, on a flow where the gardener now picks their own plants a screen earlier, is not worth a step of the six; the answer is not derived, it is simply not asked, and the column is left null rather than filled in with a guess.
What that costs is measured rather than argued, in "What the shortlist does instead" below.

**"Purpose changes what, time changes how many. Keeping those two separate is what stops either from becoming a difficulty setting."**
The rule is kept whole and one half of it is no longer asked while a bed is being set up.
Purpose still changes what, on the bed's own settings and in the flow that adds a plant to a bed, and setting up passes `trying_it`, which excludes nothing.
Time is still asked and still does both of the jobs it did, which are the weekly release cap the plan is built against and `SHORTLIST_SIZE_BY_TIME_BUDGET`, and nothing anywhere was handed the job purpose used to do.

**"Steps 4 to 6. The compass reads the place. The two after it read the person, and they are the reason this flow is seven steps rather than five: neither answer is anywhere in the location, the photograph or the crop records."**
One of those two is still asked and one is not, so the sentence now describes a flow of six.

**"A question a real garden cannot answer is a defect."**
That is the card's own argument for the fourth bearing, added on 29 August 2026, and it is the argument the app is now on the wrong side of in one direction and the right side of in another.
The compass can no longer be answered at all, and the bed carries the answer a gardener who does not know would have given.
The `Compass` component and its eight constants left `apps/app/src/ui/onboarding.tsx` with the screen.

**Step 7: "A shortlist, each with the reason it is on it... Nothing is pre-ticked, and at least one tick is needed to finish. Everything else that grows here is one tap away and never blocked."**
Every clause of that is still true and the two screens have swapped places.
Nothing is pre-ticked on the catalogue, at least one tick is still needed to finish, and the shortlist is one press away from the catalogue rather than the other way round.

**The shortlist heading names purpose back: "Picked for a south-facing bed in zone 8b that you want food from, starting in April", with four clause variants keyed on purpose, and "The clause is a clause, and it stays inside the sentence."**
Two of the four facts that sentence is built from are no longer collected.
The app writes the sentence without the bearing and without the purpose clause, which is the shape the card already publishes for a bed whose purpose is `trying_it`.

**"The escape route is on the screen, not in a menu. 'See everything else that grows here' sits above the fold of the last block... A shortlist a gardener cannot get past is a decision wearing a checkbox."**
The control is still on the screen, still above the fold and still never blocked, and it is now the way **back** to a screen the gardener has already used rather than a way forward to one they have not.
`voice-rules.html` states the rule as a claim about where the control goes rather than about which direction it travels, so it is kept as written.

### `scenario-four-questions.html`

**"The six questions are the photograph, asked out loud."**
Three of the six are asked: what and how many, how big, and how much sun.
What is beside it, what is over the top of it and what is in it already are not.

**"The count is the contract, and the contract is the test rather than the number. Anything a seventh question would gather is either computable, or belongs to a later step, or is not needed to plan a first season."**
The contract is kept and the number it names has moved, which is the one thing that card asks a reader not to do.
The captain's instruction is what moved it, and the three dropped questions are each answered by the same test the card states: none of the three is read by any engine rule, and each of them has a home on the space's own settings, which is a later step in the card's own sense.

**"The gardener who answered and the gardener who photographed reach the same screen, and it shows the working figures back. A number the product will plan with is never held back from the person whose garden it is."**
This is the departure that needs the most care, and it is the one the app cannot fully answer.
The read-back is gone, so a gardener no longer sees the centimetre figure the product derived from the band they pressed.
What they do see is every band as they press it, marked as it stands, and the same figures on the bed's own settings from the moment the garden exists.

**"There is no way to skip the read-back, because a figure the gardener has not seen is a figure they cannot correct."**
Correcting is what survives and seeing before pressing on is what does not.
Every one of the five container answers is reopened from the container's own settings, in the words setting up asked it in and with the standing band marked, which is `containerAsk` in `apps/app/src/garden/containers.ts`.
So the figure is correctable for the life of the space and is no longer put in front of the gardener at the moment the space is built.

**"The band is what the gardener can answer honestly. The figure is what the agent computes with. Showing the figure is what lets them catch a band they misjudged."**
The first two sentences are unchanged: the bands are unchanged, and the figures the product plans with are the same figures.
The third is the sentence the app no longer satisfies, and it is the sentence the system is being asked to settle.

**The depth verdict, its four corrections and its ladder.**
"Deep enough for anything I could suggest. The deepest rooting one is the cantaloupe, at 61 cm" is not drawn anywhere now.
It is not silently lost: the shortlist row for a crop a bed is too shallow for still names the crop and states the depth it wants against the depth the bed has, which is the one place a gardener meets the same fact and the one place it is about a crop they were choosing.
`depthSuffices` is unchanged, including the rounding allowance that stops a bed being refused for being exactly the depth it was asked for.

**"Four gardeners in five are told their bed is shallow, and that is a product question rather than a wording one."**
That reading was taken over five depth bands on the read-back's own verdict, and the surface it was taken on is gone.
The product question it names is still open and is now met one screen later, on the shortlist rather than at step three.

**"Never ask for a dimension the product can work out."**
Kept, and it is the rule the whole of this change was measured against: every dropped answer above was classified as unused, derivable, defaultable or needed before it was dropped, and the two that are needed were kept.

**"Two controls and never a third. Change something goes back to the questions, and keeps what was answered."**
Both sentences are about the read-back and neither has a surface now.
The behaviour survives on the container's own settings, where pressing a row re-asks the question it came from with the standing band marked.

**"1.5 m² each", the growing area on the read-back's own figures table.**
That figure is drawn nowhere in the product and `growingArea` was removed with the screen that stated it.
`bedGrowingAreaCm2` in `@trellis/domain` is untouched, so the area is still what `plantCountFor` derives a container's plant count from; what went is the gardener-facing wording of it.

### `scenario-what-is-fixed.html`

That card is not vendored into this repository, so nothing of it is quoted here.
What the app did is written down in `apps/app/src/onboarding/what-is-fixed.ts`.
The preface screen it draws is gone, on the plainest reading of "too many words and too much information in general": a whole screen read before anything is asked, standing furthest of the three tellings from the answer it is about.
The other two tellings stand, which are the band on each screen that asks one of the fixed questions, and the space's own settings.
The third fixed answer has no band anywhere, because nothing asks it: see the first named loss above.

### `scenario-plant-list.html`

That card is not vendored either.
Its argument as the repository already quotes it, that the shortlist "is only defensible because the plant list exists", is about the two screens both being there rather than about which of them comes first, so it reads the same either way round.

## What the shortlist does instead

Setting up passes a literal `trying_it` where it used to pass the gardener's own answer.
That answer excludes no category and orders the easiest crop first, so **the list setting up offers does not move at all**.

Measured on a Minneapolis outdoor raised bed, 60 cm deep, eight sun hours, on 15 April 2027: the list setting up now draws is identical, crop for crop and in order, to what the old list produced for `trying_it` at every one of the five weekly bands.
So the measured cost to setting up's own shipped list is nothing.

What is really lost is the chance to narrow the list while the bed is being described.
A gardener who would have answered `food` at the longest band, which is eight slots, was offered basil, radish, courgette, bush-bean, mustard, spinach, kohlrabi and spring-onion, and is offered radish, calendula, bush-bean, marigold, mustard, spinach, cosmos and spring-onion instead.
Four of the eight are the same crops in the same order.
Basil, courgette and kohlrabi are off that shortlist and are on the screen in front of it, which the gardener has already walked through and where each of them carries a control of its own.
So the crop is one press away rather than absent, which is exactly what the captain's sixth ask put there.

The answer itself is not lost, because it is still asked and still read.
The row on the bed's own settings is where a gardener says what a bed is for, and `shortlistForSpace` in `apps/app/src/garden/add-planting.ts` passes that stored answer every time a plant is added to that bed.
So a bed answered `flowers` is offered flowers when its owner adds a plant to it, on a surface the playtest never named.

## Where the shorter titles are read

Six of the ten titles `questionsFor` builds were shortened, on the plainest reading of "too many words".

| Question     | Before                      | After        |
| ------------ | --------------------------- | ------------ |
| What it is   | `What will you plant in?`   | `Containers` |
| How many     | `How many of them?`         | `How many`   |
| How long     | `How long is each bed?`     | `Length`     |
| How wide     | `How wide is each bed?`     | `Width`      |
| How deep     | `How deep is the soil?`     | `Soil depth` |
| How much sun | `How much sun does it get?` | `Sun`        |

The body under the first of them, `Pick the one that fits best. You can add more later.`, is dropped to null rather than reworded.
A seventh title moved outside that table: setting up's weekly question was `How much time do you have?` and is `Time a week`.

`questionsFor` is one table and the Garden tab reads it, so every surface that reopens one of these questions carries the shorter wording too.
That is the table doing its job rather than fallout to be undone.
A reopen screen is the question itself with the counter taken off and the standing answer marked, which is what `containerAsk` in `apps/app/src/garden/containers.ts` states, so a second table carrying the longer titles would be exactly what one table exists to prevent.
The captain's ruling of the same day is that the table stands.

Five surfaces outside setting up read one of the shorter titles.

- The container's own settings, through `containerAsk`: `How many` over the counting panel, and `Length`, `Width` and `Soil depth` over their band lists.
- The flow that adds a container, `apps/app/src/garden/add-container.ts`, which heads itself `Containers`.
- The Garden tab's sun run, `apps/app/src/garden/sun.ts`, whose first screen heads itself `Sun`.
- The counted field on a plant, which reads `How many`.
- The You tab's weekly time budget, which reads `Time a week`.

Every one of those rows reads as a complete row on its own, which is the test the shorter wording was held to: a noun naming the answer, with the answer directly beneath it.
`Soil depth` over `30 cm` and `Sun` over a band of hours each say what they are with no sentence around them, which the question forms did too and at three times the length.

**The visual harness photographs none of the Garden tab screens in that list.**
`APP_SURFACES` holds no entry for the container's own settings, for the flow that adds a container or for the sun run, so none of the three belongs on the stale-pictures list below however plainly its wording moved.
The two that are photographed are `time-budget` and `garden-plant`, and both are named there.

## What the app did not change

**The bands themselves.**
Every question that survives asks for the same bands, in the same words, with the same vague answer.
`SUN_BOUNDARY` is unchanged and is still read off the crop catalogue, `DEPTH_BANDS` is unchanged, and the counting panel is unchanged.

**The figures the product plans with.**
`depth_cm`, `volume_l`, `sun_hours_estimate` and the weekly band are derived from the same answers by the same functions.
No engine rule was touched, no schema was changed and no migration was written.

**What a gardener can still say.**
Every dropped answer has a door: the bearing is the one that does not, and it is named as a loss above rather than left to be discovered.

**The escape route's own words.**
`See everything else that grows here` and `Including the ones I left off, and why.` are the card's and were unchanged here, on a control that now travels the other way.
Both were shortened on 11 September 2026, by the captain's playtest of the add-plant view, and
`docs/design-requests/2026-09-11-an-add-plant-view-that-reads.md` is where that departure is staged.

## Design system catch-up

Every entry below now states something the app does not do, and this list is the running record of that.
All but the last are design cards, and none of those is a defect in either half: the captain's instruction of 5 September 2026 is what moved the app, and the cards were drawn before it.
The last is this repository's own enumeration catalogue, and it is a cost this change leaves standing rather than a card to redraw; the paragraphs under the table say why.

| Where it is written                                                      | What it still draws                                                                                               | What the app draws                                                                                   |
| ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `scenario-onboarding.html`                                               | Seven steps, and the count `7` on the progress bar of every screen                                                | Six on the first flow and five on the second, with the same bar and the same count                   |
| `scenario-onboarding.html`                                               | "Eight required decisions and up to nine optional ones"                                                           | Five and a choice, with two conditional answers under the containers question                        |
| `scenario-onboarding.html`                                               | Step 4, the compass, as a phone specimen with one pressable per bearing                                           | Nothing. No screen asks which way the bed faces                                                      |
| `scenario-onboarding.html`                                               | Step 5, what the bed is for, as four answers with no default and no skip                                          | Nothing. The bed's own settings is where a purpose is given                                          |
| `scenario-onboarding.html`                                               | The shortlist heading naming the bearing and the purpose back, in four clause variants                            | The same sentence without either, which is the shape the card publishes for `trying_it`              |
| `scenario-onboarding.html`                                               | The shortlist as step 7, with the whole catalogue one tap behind it                                               | The whole catalogue as the step, with the shortlist behind it                                        |
| `scenario-four-questions.html`                                           | Six questions, with the count drawn as the kicker on each                                                         | Three of the six, with no count drawn over any of them                                               |
| `scenario-four-questions.html`                                           | Question 4, what is beside the bed, and question 5, what is over the top of it                                    | Nothing. `shade_level` takes `none` and the bed's own settings is where it is answered               |
| `scenario-four-questions.html`                                           | Question 6, whether there is soil in it and whether anything is growing in it                                     | Nothing. Both are answered from the container's own settings and the Garden tab                      |
| `scenario-four-questions.html`                                           | The read-back, as a phone specimen with its figures table and its two controls                                    | Nothing. There is no screen between the last question and the next step                              |
| `scenario-four-questions.html`                                           | The depth verdict, its four corrections and the ladder of what each band is deep enough for                       | Nothing at step three. The shortlist row names the crop and both depths                              |
| `scenario-four-questions.html`                                           | `1.5 m² each` as a row of the read-back's figures table                                                           | Nothing. The area is derived and never stated                                                        |
| `scenario-what-is-fixed.html`                                            | The preface screen in front of question one                                                                       | Nothing. The band on each screen that asks a fixed question is what is left                          |
| `garden-plot.html`                                                       | "six asked, two carried over" for the flow that adds a bed                                                        | Three asked and four carried over                                                                    |
| `garden-plot.html`                                                       | `It changes what I put in front of you next.` under the purpose question, and the rule block that argues for it   | `It changes which plants I suggest when you add one to this bed.`, which is an extension             |
| `garden-plot.html`                                                       | `How many of them?` as the heading of the counted field's own sheet                                               | `How many`                                                                                           |
| `scenario-four-questions.html`                                           | The six questions worded as questions, and `Pick the one that fits best. You can add more later.` under the first | `Containers`, `How many`, `Length`, `Width`, `Soil depth` and `Sun`, with no body under the first    |
| `scenario-onboarding.html`                                               | `How much time do you have?` as the weekly question's title                                                       | `Time a week`                                                                                        |
| `component-surfaces.html`                                                | The same weekly question, in the same words, on the You tab's own row                                             | `Time a week`                                                                                        |
| `garden-containers.html`                                                 | The container settings rows and the flow that adds one, in the longer question wording                            | The same rows and the same flow, headed `Containers`, `How many`, `Length`, `Width` and `Soil depth` |
| `data/enums/space_purpose.yaml` and `data/enums/weekly_time_budget.yaml` | `space_purpose` as "Onboarding step 5 asks it", and `weekly_time_budget` as "the bands onboarding step 6 offers"  | Setting up asks no purpose at all, and the weekly question is step 4 of six. Left as they are        |

`garden-containers.html` is not vendored into this repository, so nothing of it is quoted here and that row is written from what the app draws rather than from the card.
`tools/visual-harness/src/coverage.ts` already names four of those rows as surfaces with no counterpart, each with its own reason, so the comparison reports them rather than dropping them.

The last row is not a card, and it is the one entry here whose words this repository writes itself.
Those two sentences are the enumeration catalogue's own descriptions, and they are shipped rather than internal: `pnpm enums:generate` copies each of them verbatim into `packages/domain/src/generated/enums.ts`, `packages/domain/src/generated/enum-json-schema.ts` and `apps/curator/src/generated/enum-options.ts`, and into `supabase/migrations/0001_enums.sql`.
They do not reach the database itself, which is measured rather than assumed: there is no `COMMENT ON` statement in `0001_enums.sql`, in `00325_types_added_to_0001_after_it_was_applied.sql` or in `0049_enum_catchup.sql`, and each summary stands in those files only as a `--` line comment over the `CREATE TYPE` or the `ALTER TYPE` under it.
Postgres stores nothing of a `--` comment, so neither sentence has ever been on the one database the product reaches.
`pnpm db:drift` cannot see one either, because none of the questions in `packages/db/src/schema.ts` asks the catalogue about comment text.
So what is stale is this repository's own copies, and both summaries are false as they stand: setting up asks no purpose at all, and the weekly question is step 4 of six.
Both are knowingly left, and one reason is the whole of it.
The words belong to the catalogue, so correcting them means editing both YAML summaries, and `pnpm enums:check` then forces `pnpm enums:generate`, which rewrites `supabase/migrations/0001_enums.sql` in place.
That file is generated and is already applied, and rewriting an applied migration is what this change will not do, which is the commitment this document already states at "What moved", at "What the app did not change" and again at "What the app did not do".
So the words stay stale on the record, named here rather than quietly left, and the correction is filed for a change that is allowed to run the generator.

## What the system needs to settle

**How a gardener sees the figure the product will plan with.**
This is the one thing the change really costs and it is the card's own strongest sentence: "a figure the gardener has not seen is a figure they cannot correct".
Three shapes are available and only the system can choose between them.
The read-back comes back, in which case the count is seven again and the captain's instruction has to be revisited.
Or the figure is stated on the band screen itself, under the answer as it is pressed, which costs no screen and no press and needs a line the system does not publish.
Or the container's own settings stays the whole answer, which is where the app stands today, and the system says so in as many words so that the sentence above stops describing a screen that does not exist.

**Whether the count on `scenario-four-questions.html` is a contract about six or a contract about a test.**
The card says both, and until now they agreed.
If the number is the contract, the app is three questions short and this is the item to say so on.
If the test is the contract, the card needs its own count moved and its own table cut, and the three dropped questions each need the sentence saying where they are answered instead.

**What the shortlist heading says about a bed with no bearing and no purpose.**
The card writes four clause variants keyed on purpose and a bearing inside the same sentence.
Neither fact is collected at setting up any more, so the sentence the app writes is the card's own `trying_it` shape with the bearing clause absent, and the system has not said whether that is the right sentence or merely the shortest one available.

**Whether the escape route's label still reads right travelling backwards.**
`See everything else that grows here` is published for a control that reaches a screen the gardener has not seen.
It now reaches one they walked through a press ago, and the word `else` is still true of the destination.
The system may want a second wording for the return direction, or may want to say that one wording covers both.
The app no longer says `else` at all, since the playtest of 11 September 2026 shortened the label, so the question the system is being asked is now the one the later request states.

**Whether a bed can be built with no bearing at all.**
The compass is published with four bearings and "I am not sure" as a first-class answer, on the argument that a question a real garden cannot answer is a defect.
The app now writes every bed as though the gardener had pressed "I am not sure", and the row on the bed's own settings is read-only, so nobody can ever say otherwise.
Either the aspect row stops being read-only, which is a captain's ruling to reopen rather than a card to redraw, or the compass leaves the flow on the record.

**Whether the depth verdict has a home.**
"Four gardeners in five are told their bed is shallow, and that is a product question rather than a wording one" was measured on a surface that no longer exists.
The product question is unchanged, and the app now meets it on the shortlist row of the one crop it is about rather than as a verdict about the bed.
If that is the answer, the card's verdict block needs to say so; if it is not, the verdict needs a screen.

## What the app did not do

It did not change the database schema and it did not write a migration.
Every column named above is exactly where it was, and every column that stopped being collected is stated in `apps/app/src/onboarding/space.ts` at the point the space is written, with the value it takes instead and why.

It did not delete a test to make the flow shorter.
`apps/app/src/screens/onboarding-walkthrough.test.tsx` still walks a fresh install to a planted garden by pressing controls, and every test of a screen that went was rewritten against the screen that replaced it or removed with it.

It did not give any surviving question a new job.
Purpose still changes what and time still changes how many, and nothing was handed purpose's job when setting up stopped asking it.

It did not invent a sentence for a figure the gardener no longer sees.
Stating the derived figure somewhere else would be answering a design question the system has not been asked yet, which is the first item above.

## The frozen pictures this leaves stale

`tools/visual-harness/baseline` is deliberately not refrozen in this change.
`pnpm shots baseline` refreezes every surface or none, another branch from the same playtest is changing surfaces at the same time, and a refreeze taken here would be overwritten by the next branch to take one and would conflict on the way in.
So one refreeze is taken on `main` once the whole wave has landed, with every difference read before it is taken, and it is filed as its own piece of work.

Fifteen surfaces are stale in both palettes until that pass runs.
Thirteen of them are setting up and adding a space, where the step counter moves on every screen, because the first flow now promises six steps rather than seven and the second five rather than six.
On `onboarding-live`, `onboarding-town`, `onboarding-found`, `onboarding-greenhouse` and `add-space-name` the counter is the whole of it, and every other line of their frozen readings still exists in the app.
The rest draw something else this change moved as well.
`onboarding-grow` and `add-space-grow` head themselves `Where it grows` where their readings say `Where will you grow?`.
`onboarding-question-1` heads itself `Containers` where its reading says `What will you plant in?`, draws no body under it where its reading says `Pick the one that fits best. You can add more later.`, and draws no line over it where its reading says `1 of 6 · what and how many`.
`onboarding-how-many` reads `How many` where its reading says `How many of them?`, and draws no line over it where its reading says `1 of 6 · what and how many`.
`onboarding-question-2` reads `Length` where its reading says `How long is each bed?`, and draws no line over it where its reading says `2 of 6 · how big`.
Those three are the whole of where that line was ever drawn in setting up: `QuestionScreen` in `apps/app/src/screens/onboarding/space.tsx` draws no per-question count now, the Sun step never drew one, and the one flow still printing a count of this kind is the flow that adds a container, which "Where the shorter titles are read" above records the harness as holding no entry for.
`onboarding-time` reads `Time a week` where its reading says `How much time do you have?`.
And `onboarding-plants` and `onboarding-shortlist` each draw a line under the title that lost the facing clause and the purpose clause along with the questions behind them, on a plant list that is now the step in front of the shortlist rather than an overlay opened from behind it.
Those are `onboarding-live`, `onboarding-town`, `onboarding-found`, `onboarding-grow`, `onboarding-greenhouse`, `onboarding-question-1`, `onboarding-how-many`, `onboarding-question-2`, `onboarding-time`, `onboarding-plants`, `onboarding-shortlist`, `add-space-grow` and `add-space-name`.
The other two are outside setting up and are stale because they draw a label this change reworded: `time-budget`, which heads itself `Time a week` where its frozen reading says `How much time do you have?`, and `garden-plant`, whose counted field reads `How many` where its frozen reading says `How many of them?`.
They are the whole of what is stale outside setting up and adding a space.
The other surfaces that carry the shorter wording are all Garden tab screens the harness has no entry for at all, which "Where the shorter titles are read" above sets out, so a picture of one has never been taken and none is owed by that refreeze.
`onboarding-sun` is a new surface rather than a stale one, so it has no frozen pair at all until that refreeze takes its first.
The seven surfaces whose screens went had their pairs removed here rather than left behind, which are `onboarding-question-3`, `onboarding-question-4`, `onboarding-question-5`, `onboarding-read-back`, `onboarding-facing`, `onboarding-purpose` and `onboarding-growing`.

Nothing gates on any of it.
`pnpm shots compare` reports and does not gate, it is not one of the checks `pnpm gate` runs, and nothing has started `.github/workflows/visual-comparison.yml` since the captain's decision of 4 September 2026, so a stale baseline is a report somebody reads rather than a check that fails.
`tools/visual-harness/src/frozen-together.test.ts` still passes, because it asks whether each picture and the reading beside it were frozen together rather than whether either is current, and every pair here was either left exactly as it was frozen or removed whole.

## Three lines this record has outlived

**Corrected on 11 September 2026 rather than rewritten**, because a dated record that is silently changed is how a stale claim gets believed by the next reader.
Three sentences above have stopped being true and each is left exactly where it was written.

The first is `The counted field on a plant, which reads How many`, which "Where the shorter titles are read" lists among the five surfaces outside setting up that read one of the shorter titles.
The second is the row of the catch-up table giving `garden-plot.html`'s `How many of them?` against `How many`.
The third is `garden-plant, whose counted field reads How many where its frozen reading says How many of them?` under "The frozen pictures this leaves stale".

**The counted field on a plant went with the plus-and-minus stepper that day**, on the captain's own ask for "a button to 'add more' instead of a plus and minus".
The plant's own screen states the count as a settings row now, and the `Add more` control under that row opens the form that moves it, one screen further down, where the field heads itself `How many more` out of `garden/copy.ts` rather than out of the table this document shortened.
So four surfaces outside setting up read one of the shorter titles rather than five, and the title itself is untouched, because `How many` is still what `questionsFor` heads the container count with on the container's own settings.
`garden-plant` is therefore stale for this reason as well as for the reason `docs/design-requests/2026-09-11-a-plant-that-says-where-it-is.md` already names.

## The catch-up table's last row, corrected on 12 September 2026

**The last row of the design system catch-up table is a fourth line this record has outlived**, and it is left exactly where it was written, for the reason the section above gives.
That row reads `Left as they are`, and the paragraphs under the table argue that both enumeration summaries stay stale because correcting them forces `pnpm enums:generate` to rewrite an applied migration.
The correction those paragraphs filed has landed.
`data/enums/space_purpose.yaml` and `data/enums/weekly_time_budget.yaml` now say what setting up does today, neither of them by naming a step position, and the generator carried the new words into the four artefacts it writes.

**`supabase/migrations/0001_enums.sql` was rewritten in place and no statement in it moved.**
Every changed line in that file is a `--` comment over a `CREATE TYPE`, and the file's executable lines are byte for byte what they were, so nothing the database ever ran has changed and nothing about the schema drifts.
That was the whole cost this record was weighing, and it is a smaller one than the paragraph under the table assumed.

`00325_types_added_to_0001_after_it_was_applied.sql` and `0049_enum_catchup.sql` keep the old wording.
A catch-up migration is written once and never rewritten, so those two files are history recording their own moment rather than a defect to chase.
