# A word for a weather job past its own window

**A record of what was asked on 22 August 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded dated, at the ask it answers or at the foot.

Staged for hand-back to the design project.
Nothing here was written into the design system: firstmate owns every write to it.

Raised and answered 22 August 2026, out of the scoping that found nothing to fix in the code and a real gap in the cards.

The design system had no words for a weather job once its own window had closed.
`component-status-line.html` defined `Late` as "past its own window and still open", unconditionally, so the app drew a closed frost card in rust with an alert triangle.
Two corrected cards are staged and firstmate pushes them.
No app code changed in this pass.

## The answer, in one paragraph

A weather job past its own window takes a seventh status, **`Passed`**, on the slate hue `status.rest`, with a new mark `i-gone` and the line `{Weather}, past the time for it`.
`Late` is redefined to cover only a job whose window was the gardener's own room to work in.
`Passed` claims one thing, which is that the time the product allowed for the job has gone, and it claims nothing about the weather or about the plant.

## Why the words could not say anything stronger

Because the app does not know anything stronger, and this was established before the words were written.

**It holds a forecast and never an observation.**
`WeatherObservation` is declared in `packages/domain/src/weather.ts` and has no reader anywhere in `apps/app` or `packages/task-engine`.
So the app cannot say the frost arrived, and it cannot say it held off.

**It has already dropped the row that justified the warning.**
`forecastFrom` in `packages/task-engine/src/replay.ts` re-slices `forecast.days` to the days ahead on every pass.
What survives is the two figures frozen into the task's own `slot_values` by `pushFrostProtect`: `frost_probability_percent` and `temperature_min`.

**It cannot know whether the plant came through.**
`planting_stage_events` is unwritable, and the only thing that moves a planting along its spine is the gardener answering an `observe.confirm` question through `apps/app/src/season/observed.ts`.

**Whether more weather is coming is a separate card, never a property of this one.**
`coverFirstFrostyNight` in `packages/task-engine/src/generate.ts` walks the forecast again from today on every pass, so a frost still ahead is re-offered tomorrow morning as its own card.

So the honest subject of the sentence is the product's own clock, and that is what it states.

## What the gardener does with it

Nothing on the card, and the card says so: no control, no retry and no offer.

The product asks separately, and the mechanism is already built.
`confirmationsDue` in `packages/task-engine/src/confirm.ts` raises a question about the missed job one day later, because `CONFIRMATION_GRACE_DAYS_BY_FAMILY['frost.protect']` is 1, and it stands for `CONFIRMATION_WINDOW_DAYS`, which is 3.
That question is the `Unconfirmed` status, and it is the only route by which a weather job's outcome ever enters the record.

## What the app will have to change once the cards are pushed

This is the whole of it, and none of it is done here.

| Where                              | What changes                                                                                                                                                               |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/app/src/day/card.ts`         | `CardStatus` gains `passed`; `STATUS_HUE` maps it to `rest`; `STATUS_MARK` maps it to a new `gone` mark; `cardStatus` tests the weather families before it tests `overdue` |
| `apps/app/src/day/copy.ts`         | The line `{Weather}, past the time for it`, built from `weatherTag`                                                                                                        |
| `apps/app/src/ui/icons.tsx`        | `GoneIcon`: the question's circle with a bar where the hook is                                                                                                             |
| `apps/app/src/season/copy.ts`      | A `WHEN_PASSED` word for the sheet's closed vocabulary                                                                                                                     |
| `apps/app/src/garden/attention.ts` | `needOf` returns nothing for a passed job, so the container rings nothing                                                                                                  |
| `apps/app/src/day/day.ts`          | `rankOf` stops giving a passed job the weather rank                                                                                                                        |

The card's own surfaces table is the contract for the first five.

## Three defects this measurement turned up, all three now fixed

They were written down here rather than acted on, because that pass was a design pass.
All three were settled by the captain on 22 August 2026 and fixed in the pass that followed; each one carries what was done under it.

### 1. A frost card says "tonight" about a frost up to three nights away

`frost.protect.cover`'s headline in `packages/task-engine/src/templates.ts` is `Cover the {plant_name} tonight`, and its instructions open "Frost is likely tonight".
`coverFirstFrostyNight` takes the first protective-band day inside `FROST_BAND_LOOKAHEAD_DAYS`, which is 2 for the high band and 3 for the elevated one.
A cold snap arriving on Thursday therefore produces a card on Tuesday morning telling the gardener to cover the plants tonight.

**Fixed by closing the window on the frosty night.**
`pushFrostProtect` now runs the window from the pass to the end of the night the frost falls on, which is the shape `timeline-window-bar.html` draws for a weather job and the shape `apps/app/src/day/window.ts` already read: the event is the window's final day and the hatch sits on it.
Naming the night on the card was the other half of the first pass, and the captain reversed it on 23 August 2026.
A slot is filled at generation and `synthesise` freezes the sentence into `tasks.headline` at promotion, so a phrase on a stored card is read on whatever later day the card is still standing, and the design system rules that released task content never changes.
So `frost_night` is out of `required_slots` and out of every sentence on both frost templates, the headline is `Cover the {plant_name}`, and the body carries no time claim at all.
When the job has to be done is carried by the window bar and the status kicker, which are read from the window rather than written into the sentence.
`frostNightPhrase` in `packages/task-engine/src/frost-night.ts` stays for the push alone, which is composed and sent in the same pass and so can name a night truthfully.
Two nights' notice was kept rather than dropped, because a gardener who first hears about Thursday's frost on Thursday evening cannot buy fleece or move pots.
One side effect is worth recording: the three separate cards a Thursday frost used to raise on the Tuesday, the Wednesday and the Thursday are now one, because `rejectForDuplicate` keys on an overlapping window and the three eighteen-hour windows never overlapped.

A third shape, `tomorrow night`, shipped in the first pass and came straight back out.
The slot is filled at generation and frozen into `tasks.headline` at promotion, and the one card that survives a cold snap is the earliest one, so a card raised the day before a frost was still the card on the screen on the night itself and read `Cover the tomato tomorrow night` about the night after the frost, under a push saying tonight.
The reversal above settles that shape and the two beside it: nothing stored names a night at all, so there is no relative phrase on a card to outlive its own day.
`tonight` is safe on a push because a push is written and sent in one pass, and every further night the lookahead can reach is named by its weekday.

The one card that survives a cold snap cost two more things, and both were closed on 23 August 2026.
A card cannot be reworded once it is written, and `rejectForDuplicate` refused every later candidate for the same night, so the card kept the night and the band it was raised with: a snap that sharpened from the elevated band to the high one was still worth urgency 4, and the frost interrupt reads that figure to decide whether it breaks through, so a forecast three days old decided whether the gardener was woken.
A nearer night entering the forecast under an open card for a later one was swallowed the same way.
Both are closed by letting a fresher frost candidate retire the card it would otherwise duplicate, which is `supersededFrostTasks` in `packages/task-engine/src/frost-supersession.ts`, and by reading the band off tonight's own forecast at the interrupt rather than off the card.

Retiring a card is half of a correction, so what that cost took another pass to settle, on 23 August 2026.
The gardener must never hold two cards about one night, and never fewer than one, and only the first half of that had been built.
The retirement was written before the replacement had been through validation or promotion, and two things could then stop the replacement: the volume cap, which withholds a frost card like any other weather job, and a promotion that simply failed.
Either one left the gardener holding nothing at all about a night they had been warned about.
So `cancellationsToFile` now writes a retirement only once its replacement is really out, `unwithholdableIn` exempts a replacement from the cap because it is a correction to a card already on the screen rather than new work competing for the week, and the device replay reads the same two rules.
The device had a third way to lose one: its own open set holds every card it has ever released, answered or not, so a rebuild could retire a job the gardener had finished and take the diary entry written from it away with the card.
That open set is right and stays as it is, because holding an answered card until its window shuts is what stops a job just done being asked for again the next morning.
What changed is narrower: an answered card is taken off what a supersession may replace, and `withoutRetracted` refuses to drop one as well.

That left the nearer night open on the one path a supersession no longer reaches, and it was closed on 23 August 2026.
An answered card is out of what may be replaced and still in `openTasks`, where the duplicate check reads it, so a card answered for Saturday's frost went on refusing tonight's: the gardener held a card they had already finished with and was told nothing at all about the frost that killed the plants.
`frostNightIsAfter` in `packages/task-engine/src/frost-supersession.ts` is the second carve-out `rejectForDuplicate` makes, beside `frostNightHasGone` and read the same way, which is two calendar dates on the garden's own calendar rather than two instants.
It is one-directional, and the asymmetry is what keeps it bounded: an open card about a nearer night that refuses a candidate about a later one costs a day of notice rather than the warning, because the nearer card leaves the open set when its own window ends and the later candidate comes out then, while the case above loses the warning outright.
The card stays in `openTasks` for the reason the first carve-out leaves it there, which is that `maxOpenPerSpace` must go on counting what the gardener is really holding.
Nothing about the scheduled pass moves, because `readOpenTasks` filters on `status = 'released'` so it never holds an answered card at all.

The window's other end was closed on 23 August 2026 too, and the arithmetic behind it is worth stating exactly.
The window ended at an hour of the frosty day, and the hour was share 0.75, which `instantWithinDay` places at six in the evening in every timezone rather than at a different local time in each.
So the deadline sat about two hours before dark and six before the night the card is about, everywhere, and a pass running after it asked for a window of negative length that the family's six-hour floor answered with a last day after the night the card names.
It ends with the frosty day itself now, which is the one instant `lastUsableDate` reads back as that day and the gardener's own midnight where the app draws it.

### 2. A live frost card never says the word Frost

`deadlineKicker` in `apps/app/src/day/copy.ts` returns `Today is the last day` at `days <= 0` and `Tomorrow is the last day` at `days === 1`, both before it reaches the weather branch.

A frost card is always at one of those two, and the proof is arithmetic rather than a sample.
`pushFrostProtect` asks `windowFor('frost.protect', context.at, 1)` and `WINDOW_BOUNDS_BY_FAMILY['frost.protect']` is `{ minHours: 6, maxHours: 18 }`, so every frost window is exactly 18 hours.
`daysLeft` is a UTC-day difference between the day being drawn and `lastUsableDate(task)`, which is `window_end` less one millisecond, and both dates come from `toISOString`.
An interval shorter than 24 hours crosses at most one UTC midnight, so `daysLeft` is 0 or 1 on every frost card that has ever been drawn.

So `Frost before {weekday}`, which is the shape `component-status-line.html` publishes, is unreachable for `frost.protect`.
It is reachable for `heat.protect`, whose window really is the spell: `shadeDays` counts to the end of the run's last hot day and the family ceiling is `FORECAST_HORIZON_DAYS`.

The consequence is the one the status line card is most emphatic about.
The flake is left to carry the whole difference between frost and heat, and the card states in as many words that the words must name the weather wherever a glyph draws it.

**Fixed on both halves.**
The window fix above makes the weekday branch reachable and true while a day remains, which is most of a frost card's life.
For the night itself the captain settled a new pair on 22 August 2026, `Frost, last day for it` and `Heat, last day for it`, which is the same `{Weather}, ...` construction the passed line uses, so the three weather lines read as one family.
`deadlineKicker` tests the weather before either last-day shape, so neither of those two can be written over a weather job at all.
Both new shapes are inside the derived cap in `apps/app/src/day/kicker-cap.test-helper.ts`, which is 27 characters rather than the 31 `renderRule.kickerMaxChars` publishes.

Reaching the weekday branch then showed that the branch itself was wrong about time, because the day it names is the last usable one and `before` reads exclusively.
The captain settled that on the same day as `{Weather}, up to {weekday}`, and `2026-08-22-a-weather-deadline-that-reads-inclusively.md` is the request staged for it.

**Neither of the two is photographed, and that is a gap rather than an oversight.**
The visual harness holds one status garden per status, which `StatusFixture` states as a closed union so that a seventh status cannot be added without a garden to photograph it in, and the last day of a weather job is the same status at a different slack rather than a status of its own.
So `day-frost` draws `Frost, up to Saturday` and `day-heat` draws `Heat, up to Saturday`, which is the pairing that isolates the word from the glyph, and nothing draws the last-day pair.
They were measured instead against a replica of the card's own 235.00dp box on the pinned Roboto, at 164.63dp and 155.84dp, and `Still open, closed today` at 188.47dp was read off the rendered app in both palettes on the same box, so the two narrower shapes sit inside a width the app has been seen to draw on one row.
Giving them a picture means a plain fixture garden rather than a status one, and that is worth doing beside the `Passed` work rather than on its own.

### 3. `Still open, 1 day past` appears hours after the window closes, not a day after

The reachable overdue state on a frost card is narrow and it is not the morning after.
The replay runs each pass at UTC midnight, so an 18 hour window runs to 18:00 UTC.
`instantWithinDay` in `apps/app/src/day/calendar.ts` maps the elapsed share of the gardener's local day onto the UTC day, so the window closes once 75 per cent of their day has gone, which is 18:00 where they are standing.
`coversDay` in `apps/app/src/day/day.ts` then drops the card when the local day turns over.

So the card turns rust between 18:00 and midnight on the night it is about.
`daysPastSentence` is handed 0 and floors at one day, so it says `Still open, 1 day past` within the hour.

`Passed` removes this sentence from the two weather families.
It stays correct everywhere else, where a job really is a day past before the day rolls over.

**Fixed by giving nought days its own sentence rather than by resting on that.**
`daysPastSentence` answers `Still open, closed today` at nought and counts days from one, and the captain's reason for writing the shape rather than arguing the case away is that a family given a sub-day window later would bring the wrong sentence back with nothing to catch it.
`kicker-length.test.ts` now sweeps the count from nought rather than from one, so the shape is inside the cap like every other.

## What the design system is still asked to settle

**`timeline-task-card.html`'s hue ladder calls the slate "a deliberate hold".**
With two statuses on that hue the slate is the colour of a card under no pressure at all, and a hold is one of the two.
It is a one-clause edit and it was not staged in this pass, because that file also carries an unpushed edit from the `frost-above-late` task, so its base is uncertain until that push lands.

**`screens-season-today.html`'s ordering table has four ranks and no entry for a job under no pressure.**
The status line card publishes the consequence, which is that a passed job does not keep rank 1.
Whether the ordering table itself grows a fifth rank is a question about that card.

---

**Both parts of the section above landed**, the hue ladder in the wording `apps/app/src/day/card.ts` quotes with the day it was read off each card, and the ordering table on a card held in this repository.
`timeline-task-card.html` was corrected after this was written, so neither it nor `component-status-line.html` calls the slate "a deliberate hold" any more: both name it "a card under no pressure at all".
`statusRole` in `apps/app/src/day/card.ts` quotes that wording with the day it was read off each card, which is 12 September 2026, and it is where the answer lives now.
So the one-clause edit this file says was not staged is done, and the paragraph saying it was not is the ask rather than the state of the card.

**`screens-season-today.html` grew the fifth rank on 30 August 2026**, twelve days after this was raised.
Its ordering table ranks `Under no pressure` fifth, against the example `Last night's frost, past the time for it`, under a rule headed "The fifth rank is the slate, and the garden already ranks it" that dates itself and says it is catching the table up with the seventh status the status line published on 22 August, which is the question this file asked.
The vendored copy under `tools/visual-harness/cards/` is where that answer is read.

None of "What the app will have to change once the cards are pushed" is built: the app has six statuses and no `passed`.
