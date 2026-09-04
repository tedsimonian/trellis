# The surfaces

Every name `pnpm shots` accepts, and the exact state behind it.

The prototype's state machine is at lines 677 to 831 of `Trellis App.dc.html`, in the `<script type="text/x-dc">` block.
Its initial state is the row every patch below is applied on top of:

```
flow: 'app', tab: 'tasks', job: 0, sheet: false, detail: false,
thin: false, why: false, garden: 'index', quiets: false,
step: 0, picks: [true, true, true, false], plants: false, theme: 'light'
```

`theme` is set separately, by `setTheme`, because it also writes `data-theme` onto the document.
`picks` is left alone, so the onboarding shortlist is captured with the three the prototype starts with ticked.

`tools/visual-harness/src/surfaces.ts` is the machine-readable version of this table, and it is the one that is true if the two ever disagree.

**Every app surface is either judged or reported as having no reference, and never quietly dropped.**
`src/coverage.ts` is the machine-readable half of that and `src/coverage.test.ts` holds it against the app catalogue, so a surface cannot go on being silently skipped.
`README.md` says which two references a comparison can ask about and what a green run against each of them means.

The counterpart column in the app table below is the pairing a cards comparison reads, where the catalogue entry it names has a specimen.
Where that entry is drawn as a panel rather than as a phone, the app surface is reported as unreferenced with the reason, which `WITHOUT_REFERENCE` in `src/coverage.ts` carries.

Every picture here is at 412 by 812, which is the one width the design system draws.
A capture at any other width writes the width into the file name after an `@`, and the comparison discovers the widths from the directory rather than from a list.
See `README.md` under "Width is an axis".

## The prototype side

Thirty names, covering the eleven surfaces the state machine's own notes name plus every state within them that a control can reach.
Each row says which of the eleven it belongs to and which design card the prototype lifted it from, both read from the `NOTES` block at lines 703 to 717.

| Name                      | Prototype state                                    | Surface, and the card it came from                                                          |
| ------------------------- | -------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `repo`                    | `flow: 'repo'`                                     | 1. Sign-in as the repository drew it when the prototype was made. No card.                  |
| `tasks`                   | `job: 0`                                           | 2. Tasks, the season screen. `screens-season-today.html`.                                   |
| `tasks-second`            | `job: 1`                                           | 2. The same screen on the second job.                                                       |
| `tasks-third`             | `job: 2`                                           | 2. The same screen on the third and last job.                                               |
| `tasks-done`              | `job: 3`                                           | 2. The day finished, with the next thing named.                                             |
| `season-sheet`            | `sheet: true`                                      | 3. The whole season, in the sheet over the screen. `screens-season-today.html`.             |
| `task-detail`             | `detail: true`                                     | 4. One task in full, both disclosures closed. `timeline-task-detail.html`.                  |
| `task-detail-expanded`    | `detail: true, thin: true, why: true`              | 4. The same task with "How do I thin?" and "Why now?" both open. `component-controls.html`. |
| `garden-index`            | `tab: 'garden', garden: 'index'`                   | 5. Garden, the index: seven spaces sorted by what needs you. `garden-scale.html`.           |
| `garden-space`            | `tab: 'garden', garden: 'space'`                   | 6. Garden, one space drawn: ground, containers, plant glyphs. `garden-plot.html`.           |
| `garden-allotment`        | `tab: 'garden', garden: 'allotment'`               | 7. Garden, fourteen containers, quiets folded away. `garden-scale.html`.                    |
| `garden-allotment-quiets` | `tab: 'garden', garden: 'allotment', quiets: true` | 7. The same space with the eleven quiet containers disclosed.                               |
| `diary`                   | `tab: 'diary'`                                     | 8. Diary, one book for the whole garden, filed by date. `timeline-diary-entry.html`.        |
| `you`                     | `tab: 'you'`                                       | 9. You, stated as values rather than switches. `component-surfaces.html`.                   |
| `onboarding-0`            | `flow: 'onboarding', step: 0`                      | 10. Onboarding, first run. `scenario-onboarding.html`.                                      |
| `onboarding-1`            | `flow: 'onboarding', step: 1`                      | 10. Step one.                                                                               |
| `onboarding-1-ask`        | `flow: 'onboarding', step: 1.5`                    | 10. The operating system's own permission sheet, over a dimmed step one. `obAsk`.           |
| `onboarding-1-allow`      | `flow: 'onboarding', step: 1.8`                    | 10. Step 1c: the place it found, its zone and its two frost dates. `obAllow`.               |
| `onboarding-2`            | `flow: 'onboarding', step: 2`                      | 10. Step two.                                                                               |
| `onboarding-3`            | `flow: 'onboarding', step: 3`                      | 10. Step three, question one of four: what will you plant in.                               |
| `onboarding-3-q2`         | `flow: 'onboarding', step: 3.2`                    | 10. Question two: how long is each bed. `obToQ2`.                                           |
| `onboarding-3-q3`         | `flow: 'onboarding', step: 3.4`                    | 10. Question three: what is beside it. `obToQ3`.                                            |
| `onboarding-3-q4`         | `flow: 'onboarding', step: 3.6`                    | 10. Question four: what is over the top of it. `obToQ4`.                                    |
| `onboarding-3-read-back`  | `flow: 'onboarding', step: 3.8`                    | 10. The read-back the four questions end on. `obToReadBack`.                                |
| `onboarding-4`            | `flow: 'onboarding', step: 4`                      | 10. Step four.                                                                              |
| `onboarding-5`            | `flow: 'onboarding', step: 5`                      | 10. Step five, what the bed is for.                                                         |
| `onboarding-6`            | `flow: 'onboarding', step: 6`                      | 10. Step six.                                                                               |
| `onboarding-7`            | `flow: 'onboarding', step: 7`                      | 10. Step seven, the last before anything is written.                                        |
| `plants`                  | `flow: 'onboarding', plants: true`                 | 11. Everything else that grows here, behind the shortlist. `scenario-plant-list.html`.      |
| `lock`                    | `flow: 'lock'`                                     | The lock screen: one digest a day and one frost interrupt. `scenario-notifications.html`.   |

The six fractional steps are named after the state machine's own transitions rather than after their numbers, because a file called `onboarding-1.5.light.proto.png` reads as though the extension were `5.light.proto.png`.

**Four of those names moved on 18 August 2026, because the prototype's state machine had moved and this catalogue had not followed it.**
`onboarding-1-ask` and `onboarding-1-allow` had each other's sentence: 1.5 is the operating system's sheet and 1.8 is the screen that follows an allow.
`onboarding-3-photo` drove step 3.5, which the prototype has no state at, so its picture was one flat colour in both palettes and the comparison scored the app against it eight times without saying anything.
The camera route is gone from the prototype and its own note says so, so step 3 is the first of the four questions, 3.2, 3.4 and 3.6 are the other three, and the read-back is at 3.8 under a name that says what it draws.

## The cards side

The same thirty names, said about the design system's own cards rather than about the prototype.
Twenty-two of them have a specimen and are what `pnpm shots cards --list` prints; the other eight are drawn as a panel laid out in the page rather than as a phone, so there is nothing of the right shape to photograph and `README.md` says what happens to the app surfaces behind them.

The specimen is a CSS selector for the one `.screen` the surface is drawn on, and it has to match exactly one element or the capture fails by name.
The presses are the card's own controls, in order, resolved inside the specimen and resolved again on every press, because the card's script redraws its specimen and rebinds after each one.

| Name                      | Card                           | Specimen                                                       | Presses                                                                       |
| ------------------------- | ------------------------------ | -------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `repo`                    | `screens-sign-in.html`         | `.page > .row:nth-of-type(1) > .phone:nth-of-type(1) .screen`  |                                                                               |
| `tasks`                   | `screens-season-today.html`    | `.screen:has(#aRoot)`                                          |                                                                               |
| `tasks-second`            | `screens-season-today.html`    | `.screen:has(#aRoot)`                                          | `.btn-primary[data-go]`                                                       |
| `tasks-third`             | `screens-season-today.html`    | `.screen:has(#aRoot)`                                          | `.btn-primary[data-go] then .btn-primary[data-go]`                            |
| `tasks-done`              | `screens-season-today.html`    | `.screen:has(#aRoot)`                                          | `.btn-primary[data-go] then .btn-primary[data-go] then .btn-primary[data-go]` |
| `season-sheet`            | `screens-season-today.html`    | `.screen:has(#aRoot)`                                          | `.season[data-season]`                                                        |
| `task-detail`             | No specimen                    |                                                                |                                                                               |
| `task-detail-expanded`    | No specimen                    |                                                                |                                                                               |
| `garden-index`            | `garden-scale.html`            | `.page > .cols:nth-of-type(2) > .fig:nth-of-type(2) .screen`   |                                                                               |
| `garden-space`            | `garden-plot.html`             | `.page > .row:nth-of-type(1) > .phone:nth-of-type(1) .screen`  |                                                                               |
| `garden-allotment`        | `garden-scale.html`            | `.page > .cols:nth-of-type(2) > .fig:nth-of-type(3) .screen`   |                                                                               |
| `garden-allotment-quiets` | `garden-scale.html`            | `.page > .cols:nth-of-type(2) > .fig:nth-of-type(3) .screen`   | `#qBtn`                                                                       |
| `diary`                   | `timeline-diary-entry.html`    | `.page > .row:nth-of-type(1) > .phone:nth-of-type(1) .screen`  |                                                                               |
| `you`                     | `component-surfaces.html`      | `.page > .row:nth-of-type(2) > .phone:nth-of-type(1) .screen`  |                                                                               |
| `onboarding-0`            | `scenario-onboarding.html`     | `.page > .row:nth-of-type(8) > .phone:nth-of-type(1) .screen`  |                                                                               |
| `onboarding-1`            | `scenario-onboarding.html`     | `.page > .row:nth-of-type(10) > .phone:nth-of-type(1) .screen` |                                                                               |
| `onboarding-1-ask`        | No specimen                    |                                                                |                                                                               |
| `onboarding-1-allow`      | `scenario-onboarding.html`     | `.page > .row:nth-of-type(10) > .phone:nth-of-type(3) .screen` |                                                                               |
| `onboarding-2`            | `scenario-onboarding.html`     | `.page > .row:nth-of-type(12) > .phone:nth-of-type(1) .screen` |                                                                               |
| `onboarding-3`            | No specimen                    |                                                                |                                                                               |
| `onboarding-3-q2`         | No specimen                    |                                                                |                                                                               |
| `onboarding-3-q3`         | No specimen                    |                                                                |                                                                               |
| `onboarding-3-q4`         | No specimen                    |                                                                |                                                                               |
| `onboarding-3-read-back`  | `scenario-four-questions.html` | `.page > .row:nth-of-type(7) > .phone:nth-of-type(1) .screen`  |                                                                               |
| `onboarding-4`            | `scenario-onboarding.html`     | `.page > .row:nth-of-type(14) > .phone:nth-of-type(1) .screen` |                                                                               |
| `onboarding-5`            | `scenario-onboarding.html`     | `.page > .row:nth-of-type(14) > .phone:nth-of-type(2) .screen` |                                                                               |
| `onboarding-6`            | `scenario-onboarding.html`     | `.page > .row:nth-of-type(14) > .phone:nth-of-type(3) .screen` |                                                                               |
| `onboarding-7`            | `scenario-onboarding.html`     | `.page > .row:nth-of-type(23) > .phone:nth-of-type(1) .screen` |                                                                               |
| `plants`                  | No specimen                    |                                                                |                                                                               |
| `lock`                    | `scenario-notifications.html`  | `.page > .row:nth-of-type(4) > .phone:nth-of-type(1) .screen`  |                                                                               |

## The app side

Seventy names, which is what `pnpm shots:app --list` prints, and every one of them is judged.
Forty-four of them were photographed and never compared while the prototype was the other side of the pair, because the prototype had no drawing of them; that is over.
The notes in the counterpart column about a screen the prototype never drew are kept as the record of which those were.

No surface states what a plan holds any more, because no plan has been in force since 18 August 2026.
`garden-plan-held` was the screen the add card opened once the seeded garden's four containers passed the free plan's three, and it left the catalogue with that ceiling: pressing the card now opens the first question of the flow, which `add-space-grow` already photographs.
`onboarding-how-many` and `onboarding-shortlist` are still here and still photographed, because each draws its note about a plan only under a ceiling and is otherwise the same screen; the count question now offers `Four or more` for the first time.
The screen, the three sentences and the door in front of the flow are all still in the app and all come back with the plan.
Until then they are walked rather than photographed, by `apps/app/src/screens/add-space-walkthrough.test.tsx` and `apps/app/src/entitlement/caps.test.ts`, and the words are still gated by `apps/app/src/entitlement/copy.test.ts`.

An onboarding surface is reached by naming the screen rather than by walking to it.
Every screen after the first sits behind a device location fix and two network lookups, and a browser has neither, so `use-onboarding.harness.ts` opens the real flow on the named screen with the seeded Minneapolis garden already answered.
The reducer, the route table and every screen in the picture are the real ones.
A season on the device is what tells the app onboarding is done, so an onboarding surface is deliberately seeded without one.
That withholds one thing and asks for another: the app reads the database for a garden wherever the device holds none, and the session this harness seeds is a stub no real project can decode.
So an onboarding surface also names what that read answered, and `restore.harness.ts` gives it back without a request leaving the browser.
A surface that withholds the season and names no answer draws the out-of-reach screen instead of its own, which is what took all eighteen of them off the comparison on 18 August 2026.
`readsTheRealDatabase` in `src/surfaces.ts` is the check that stops it, and `src/surfaces.test.ts` runs it over the whole catalogue.

The fixture garden stands the whole app on its own season rather than only the Garden tab.
The season sheet says which space each row's job is in, and it says it only where a garden holds more than one, so the seeded season can never photograph that line.

There are thirteen fixture gardens, and a surface names which of them it wants.
`index`, `carousel` and `allotment` are the three the design system's own garden cards draw, one per rung of the ladder those cards state, and every surface about a garden bigger than the app's own stands on one of them: the index and the foot of the index on `index`, one space opened and one plant opened off it on `carousel`, and the one space of fourteen containers on `allotment`.
`crowded` is one space of twelve beds, and `garden-crowded` is the only surface on it: the prototype's largest space holds fourteen containers of which three ask, so its drawing shortlists to those three and no picture in either catalogue shows what the drawing does when every container it has has to fit one fixed box.
`sowing` is one bed holding one direct sowing, and the three surfaces reached by acting on the job on the stage stand on it: `task-detail`, `task-detail-expanded` and `diary-filed`.
Those three are keyed to the job's own words, and until 19 August 2026 the words were the seeded season's, which is real data replayed against the wall clock.
On 18 August the day opened on a watering job; on 19 August a heat run in the committed recording put another job in front of it, so all three lost their picture and the run with them: the two presses went looking for a card that was not there, and the wait for the filed entry held the run for ten minutes before saying so.
A direct sowing is the job the fixture states because it is the one family whose template fills every part of the two screens keyed to it: it cites the sowing figures the detail view's table draws, it carries the thinning technique behind the first disclosure, and it writes the connective clause behind the second.
`waiting` is one bed holding one cantaloupe the gardener has chosen and cannot sow yet, and `garden-waiting` is the only surface on it.
It exists because the seeded season is a week of August with everything already growing, so nothing in the app's own garden is waiting on a sowing and the sentence that says when one opens could not be photographed at all.
Its two dates are read out of the same judgement the engine writes them from rather than typed into the fixture, so the picture cannot claim a window the curated data does not have.
`resting` is one bed the rain is about to water on a day that releases nothing at all, and `day-resting` is the only surface on it.
It exists for the same reason `waiting` does, at the other end of the season: the seeded recording is a week of August whose rain never covers what a crop needs, so the app's own season holds one watering back for a watering can and none for rain, and the whole of the quiet day's reason could not be photographed.
Its horizon is read off the crop record's own watering cadence at the stage the plant stands on, which is the figure the engine slices the forecast by, so the picture states a number a real run would state.
The other six are one status each, and they exist because `component-status-line.html` settled six statuses on 16 August 2026 with one glyph and one hue apiece, and the season the app opens on releases watering jobs and nothing else.
Each is one space holding one job, because the day draws at most four cards and a stack would bury whichever status the order put last.
`apps/app/src/garden/harness-garden.test.ts` runs the real day builder over all six and fails if a window drifts off the status it is named for.
Each also carries the weather for the day it is drawn on, as of 18 August 2026.
The season these gardens are cut from is the seeded one, whose recording reaches nothing at the fixture's own date, so every one of the six used to head itself with the offline band rather than with the weather and none of them could photograph the day bar at all.
The frost garden takes the same forecast low its own card is written from, and the other five take an ordinary April day carrying a sunshine share, so `day-frost` is the bar's second row and `day-routine` is its one row.

**None of the six heads itself with a band any more, as of the afternoon of 22 August 2026.**
For the few hours between the two changes of that day all six carried the stale-weather one, for the same reason all six had carried the offline one before it: the fixture pins its season to `HARNESS_TODAY`, which is 15 April 2027, the app read the real clock for what day it is, and the notice correctly reported that a forecast eight months ahead had not been checked since.
The app was right and the picture was wrong, which is exactly what the offline band was.
`apps/app/src/use-clock.harness.ts` is the cure and it states nothing: a surface that names a fixture garden reads `HARNESS_CLOCK`, which is the instant that garden is already drawn at.
A surface that names none kept the real clock on the day this was written and reads `SEEDED_CLOCK` since later the same day, which is 20 August 2026, a day inside the seeded season's own forecast.
`notice-stale` is the control, because it asks for that band by name through `notice.harness.ts` and stands on no fixture; it still draws it, and the day it names is the Saturday five days before `SEEDED_DAY`, which is what `apps/app/src/notice-harness-pin.test.ts` holds it to.
`docs/visual-comparison-fixture-clock-2026-08-22.md` holds the before and after.

The three daily-message surfaces are reached by pressing the row, which the shipped app now lets a gardener press.
`screens-daily-message.html` governs the screen behind it as of 17 August 2026, so `apps/app/src/you/message-entry.ts` no longer holds it back and there is no stand-in for the row at all.
`you/reach-account.harness.ts` answers the two account columns behind it, on every signed-in surface: the session the harness seeds is a stub the real project would refuse, so a live read would leave the row off every picture of the tab.
`notify/use-permission.harness.ts` answers the third one, because a browser refuses notifications outright and every picture of the tab would otherwise draw the refused state rather than the resting one.

`you/time-budget-account.harness.ts` is the same stand-in for the same reason, on the third row of `Your garden`.
The `you` surface names no band, so it gets the lowest one, which is what a fresh account holds and what the real account answers on a phone; naming one is what takes `time-budget` off the device route.

`unit-preferences-account.harness.ts` is the same shape again, on the two unit rows under `How I show it`, which have written to the account since 22 August 2026.
All three of its calls answer nothing in a browser rather than answering a value, because nothing is what a phone that cannot reach the account gets and the store's response to it is to draw the device copy and write nothing, which is what a picture of those rows should show.
No surface names a state for it, and none needs one.

`read-build-identity.harness.ts` is the same shape, on the three `account` surfaces.
The Account screen names the build drawing it, and both of those figures come off an installed copy: `expo-application` answers nothing in a browser and no build worker published a commit into a bundle the development server made, so every picture would otherwise draw the block's absent state.
The stand-in's own figures are deliberately not plausible as a real build, because a picture of that block is a picture of its shape and neither number is a fact about anything.
The device route draws the real ones, since a build carries no harness flag.

Every row also names the page title it sits under and one sentence only it draws, and both are checked in the moment before the shutter.
The tab bar draws `TASKS` on every signed-in screen, and the Garden screen embedded the day's own card until 3 September 2026, so a run that watched for either photographed whichever screen happened to be up and filed it under the name it meant to capture.
What is asking about one plant is that plant's own screen now, so `garden-plant` is where a task card is drawn on this tab, and the pair is still checked rather than the title alone: a title says which route is on top and a sentence says the screen under it drew.
The task detail view is pushed over the Tasks tab rather than being a fifth destination, so the title under it is `Task` and the title under the day it came off is `Tasks`.

| Name                    | How it is reached                                                                           | What the prototype drew, kept as a record                                                                                                                                                                                                                                                                                                       |
| ----------------------- | ------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `signin`                | No session seeded.                                                                          | `repo`, and only loosely: `repo` is what the repository drew when the prototype was made, and the app has moved since. The register excuses the pair whole for that reason: this screen's authority is `screens-sign-in.html`, which the prototype does not draw.                                                                               |
| `signin-returning`      | No session, and the auth stand-in says this phone has signed in before.                     | No prototype counterpart. `screens-sign-in.html` draws it.                                                                                                                                                                                                                                                                                      |
| `signin-working`        | The same, then the control called Continue with Google, with a sign-in that never answers.  | No prototype counterpart. `screens-sign-in.html` draws it.                                                                                                                                                                                                                                                                                      |
| `signin-failed`         | The same, with a sign-in that refuses.                                                      | No prototype counterpart. `screens-sign-in.html` draws it.                                                                                                                                                                                                                                                                                      |
| `signin-landed`         | No session, and a half-finished sign-out's note waiting.                                    | No prototype counterpart, and no card either: `component-sign-out.html` names the hole and cannot place it itself.                                                                                                                                                                                                                              |
| `garden-out-of-reach`   | Stub session, no season seeded, and the read stand-in says the garden could not be reached. | No prototype counterpart. The prototype has no database behind it. `component-states.html` draws the ruled card this is one of.                                                                                                                                                                                                                 |
| `tasks`                 | Stub session, no further steps. Tasks is home.                                              | `tasks`, though the app is on the real date and the prototype is on 13 April. The register excuses the day between the two strips and judges the chrome.                                                                                                                                                                                        |
| `day-late`              | The late status garden, and no further steps.                                               | None. The prototype draws a three-job day and none of the six statuses on its own.                                                                                                                                                                                                                                                              |
| `day-frost`             | The frost status garden.                                                                    | None. The prototype draws a frost job as the first of its three rather than as the status on its own.                                                                                                                                                                                                                                           |
| `day-heat`              | The heat status garden.                                                                     | None, and the heat glyph is newer than the prototype: `component-status-line.html` drew it on 16 August 2026.                                                                                                                                                                                                                                   |
| `day-closing`           | The closing status garden.                                                                  | None. The prototype draws no job three quarters through its window.                                                                                                                                                                                                                                                                             |
| `day-routine`           | The routine status garden.                                                                  | None. The prototype draws a routine job as the third of its three.                                                                                                                                                                                                                                                                              |
| `day-unconfirmed`       | The unconfirmed status garden.                                                              | None. `voice-confirmation.html` draws the question and the prototype does not.                                                                                                                                                                                                                                                                  |
| `notice-replanned`      | Stub session, and the notice stand-in named. The band that says the plan moved.             | None. `scenario-add-space.html` draws all five states of the quiet strip and the prototype's state machine has none of them.                                                                                                                                                                                                                    |
| `notice-offline`        | The same, on the offline band.                                                              | None. `component-states.html` draws this band as a specimen and places it on no screen.                                                                                                                                                                                                                                                         |
| `notice-stale`          | The same, on the stale forecast band.                                                       | None, and it is the one band that leaves the resting hue.                                                                                                                                                                                                                                                                                       |
| `notice-failed`         | The same, on the card for an answer that did not save.                                      | None. The ruled late card with the one action under it.                                                                                                                                                                                                                                                                                         |
| `notice-refused`        | The same, on the card for an answer the record would not take.                              | None, with nothing under it, and the absence is the specimen.                                                                                                                                                                                                                                                                                   |
| `season-sheet`          | Stub session, then the ringed control called The whole season.                              | `season-sheet`. The app's season is the seeded one, so it holds fewer jobs than the prototype's picture and the sheet stands at a different height. The register excuses everything below the head strip, down to the foot of the frame: the sheet is drawn over the home bar on both sides, so there is no reserved strip down there to judge. |
| `season-sheet-garden`   | The fixture garden, then the ringed control called The whole season.                        | No prototype counterpart. The prototype draws one garden; this is the same sheet over eight spaces, where each row says which one it is in.                                                                                                                                                                                                     |
| `task-detail`           | The sowing garden, then the card on the stage.                                              | `task-detail`. Both sides are now a sowing job with a figures table and a technique behind it, and the two jobs are still different crops on different dates.                                                                                                                                                                                   |
| `task-detail-expanded`  | The same, then the controls called How do I thin? and Why now?                              | `task-detail-expanded`, with both disclosures open, which is what the prototype draws.                                                                                                                                                                                                                                                          |
| `garden`                | Stub session, then the Garden tab.                                                          | `garden-space`, while both sides drew a picture. Nothing since 3 September 2026: the captain's playtest took the drawn garden off this tab, so every prototype garden is a drawing and this is a plain list of what is in the space.                                                                                                            |
| `garden-index`          | The fixture garden, then the Garden tab.                                                    | `garden-index`.                                                                                                                                                                                                                                                                                                                                 |
| `garden-index-foot`     | The fixture garden, then the Garden tab, scrolled to the foot.                              | None. The prototype card draws its whole index inside one phone; the app's eight-space index puts the sentence that closes the list and the control that adds a space below the fold.                                                                                                                                                           |
| `garden-space`          | The fixture garden, then Garden and the Back beds row.                                      | `garden-space`.                                                                                                                                                                                                                                                                                                                                 |
| `garden-allotment`      | The allotment garden, then the Garden tab.                                                  | `garden-allotment`, while both sides drew a picture. Nothing since 3 September 2026: rung three of `garden-scale.html` draws three containers and folds the other eleven away behind a dashed panel, and this is all fourteen of them as one plain list.                                                                                        |
| `garden-plant`          | The fixture garden, then Garden, the Back beds row and the Lettuce 2 row on it.             | None. `component-inputs.html` draws the counting panel and places it on no surface, and no card draws a screen for one plant at all. It was `garden-count` until 3 September 2026, when the captain asked for a plant that opens for more: the count is one block of that screen now rather than the whole of it.                               |
| `garden-setup`          | Stub session, then Garden and the one control that says Let's go to setup.                  | None. `garden-plot.html` draws what each plant needs to grow in as a block at the foot of the space; it is a screen behind one control here, because the captain refused the list on the space itself on 3 September 2026.                                                                                                                      |
| `garden-crowded`        | The crowded garden, then the Garden tab.                                                    | None. The prototype draws no space that fills the picture; this is twelve beds in one box, re-packed to hold them.                                                                                                                                                                                                                              |
| `garden-waiting`        | The waiting garden, then the Garden tab.                                                    | None. Every garden the prototype draws is drawn in a season already under way, so none of them holds a bed whose crop the calendar has not reached yet.                                                                                                                                                                                         |
| `day-resting`           | The resting garden, on the Tasks tab.                                                       | None. `scenario-quiet-day.html` draws the quiet day and the prototype's own state machine has none.                                                                                                                                                                                                                                             |
| `diary`                 | Stub session, then the Diary tab.                                                           | `diary`. Both sides head the screen with the same two words, so the register judges the title and excuses the season under it.                                                                                                                                                                                                                  |
| `diary-filed`           | The sowing garden, the control called Done on the day's job, then the Diary tab.            | `diary`, with an entry in it. A garden files nothing until a job is answered, so the run answers one. Excused in the same place as `diary`.                                                                                                                                                                                                     |
| `diary-loading`         | Stub session with the answer log held unread, then the Diary tab.                           | None. `component-states.html` draws the lane's skeleton under Loading.                                                                                                                                                                                                                                                                          |
| `garden-foot`           | Stub session, the Garden tab, then the space scrolled to its foot.                          | None. `garden-plot.html` draws the purpose row and puts it below the fold on purpose.                                                                                                                                                                                                                                                           |
| `garden-purpose`        | The same, then the row that says what the bed is for.                                       | `onboarding-5`, which is the same question asked of a stranger rather than of a gardener changing an answer.                                                                                                                                                                                                                                    |
| `garden-name`           | The same, then the row above it that says what the gardener calls the space.                | None. `component-naming.html` draws the screen and the field on it, and the prototype was made before a name could be changed at all.                                                                                                                                                                                                           |
| `garden-settings`       | The same, then the row at the foot of the space that names what the bed is planned against. | None. `garden-space-settings.html` draws the screen, and the prototype was made before a space had settings at all.                                                                                                                                                                                                                             |
| `garden-resting`        | The same, then the row that says whether the bed is being tended.                           | None. `garden-paused-space.html` draws the screen, and nothing in the prototype rests a bed.                                                                                                                                                                                                                                                    |
| `place`                 | Stub session, the You tab, then the row that states the zone.                               | None. The prototype draws the chevron and no screen behind it, and no card draws it either.                                                                                                                                                                                                                                                     |
| `daily-message`         | Stub session, the You tab, then the row that states the daily message.                      | None. `screens-daily-message.html` draws it.                                                                                                                                                                                                                                                                                                    |
| `daily-message-off`     | The same, with the account saying the daily message is off, so no hour is offered.          | None. `screens-daily-message.html` draws it.                                                                                                                                                                                                                                                                                                    |
| `daily-message-refused` | The same, with the phone saying notifications are off for Trellis.                          | None. `screens-daily-message.html` draws it.                                                                                                                                                                                                                                                                                                    |
| `time-budget`           | Stub session, the You tab, then the row that states how much time the week holds.           | None. `component-surfaces.html` draws the screen as setting up's step 6 with the counter taken off, so `onboarding-time` is the surface to read it beside.                                                                                                                                                                                      |
| `notices`               | Stub session, the You tab, the account, then the row that names the notices.                | No prototype counterpart and no card either. `docs/licensing.md` is what asks for the screen.                                                                                                                                                                                                                                                   |
| `account`               | Stub session, the You tab, then the row that names the account.                             | No prototype counterpart. `component-sign-out.html` draws it.                                                                                                                                                                                                                                                                                   |
| `account-working`       | The same, then the control called Sign out, with a sign-out that never answers.             | No prototype counterpart. `component-sign-out.html` draws it.                                                                                                                                                                                                                                                                                   |
| `account-failed`        | The same, with a sign-out that refuses.                                                     | No prototype counterpart. `component-sign-out.html` draws it.                                                                                                                                                                                                                                                                                   |
| `you`                   | Stub session, then the You tab.                                                             | `you`.                                                                                                                                                                                                                                                                                                                                          |
| `onboarding-live`       | Onboarding opened on `Live`.                                                                | `onboarding-1`.                                                                                                                                                                                                                                                                                                                                 |
| `onboarding-town`       | Onboarding opened on `Town`.                                                                | None. The prototype's postcode route has no state of its own.                                                                                                                                                                                                                                                                                   |
| `onboarding-found`      | Onboarding opened on `Found`.                                                               | `onboarding-1-allow`, the prototype's step 1c.                                                                                                                                                                                                                                                                                                  |
| `onboarding-grow`       | Onboarding opened on `Grow`.                                                                | `onboarding-2`.                                                                                                                                                                                                                                                                                                                                 |
| `onboarding-greenhouse` | Onboarding opened on `Greenhouse`.                                                          | None. Only a greenhouse is asked it, and the prototype never chooses one.                                                                                                                                                                                                                                                                       |
| `onboarding-question-1` | Onboarding opened on `Question:0`.                                                          | `onboarding-3`, the first of the questions the prototype asks. `scenario-four-questions.html` states the four it knew about.                                                                                                                                                                                                                    |
| `onboarding-how-many`   | Onboarding opened on `Question:1`.                                                          | None drawn. The prototype folds how many of them there are into its own first question, and this is the one surface the free tier's container ceiling changes.                                                                                                                                                                                  |
| `onboarding-question-2` | Onboarding opened on `Question:2`.                                                          | `onboarding-3-q2`.                                                                                                                                                                                                                                                                                                                              |
| `onboarding-question-3` | Onboarding opened on `Question:5`.                                                          | None. The prototype never asks how much sun a bed gets; `2026-08-25-how-much-sun-does-it-get.md` is what the system is being asked to draw.                                                                                                                                                                                                     |
| `onboarding-question-4` | Onboarding opened on `Question:6`.                                                          | `onboarding-3-q3`.                                                                                                                                                                                                                                                                                                                              |
| `onboarding-question-5` | Onboarding opened on `Question:7`.                                                          | `onboarding-3-q4`.                                                                                                                                                                                                                                                                                                                              |
| `onboarding-read-back`  | Onboarding opened on `ReadBack`.                                                            | `onboarding-3-read-back`: the questions read back. Nothing is excused, because the camera route whose photograph plate the register once excused is gone from the prototype.                                                                                                                                                                    |
| `onboarding-facing`     | Onboarding opened on `Facing`.                                                              | `onboarding-4`.                                                                                                                                                                                                                                                                                                                                 |
| `onboarding-purpose`    | Onboarding opened on `Purpose`.                                                             | `onboarding-5`.                                                                                                                                                                                                                                                                                                                                 |
| `onboarding-time`       | Onboarding opened on `Time`.                                                                | `onboarding-6`.                                                                                                                                                                                                                                                                                                                                 |
| `onboarding-shortlist`  | Onboarding opened on `Shortlist`.                                                           | `onboarding-7`. The app narrows the curated catalogue rather than the prototype's forty, so the register excuses the list and judges the step counter, the question above it and the strip the phone reserves at the foot.                                                                                                                      |
| `onboarding-plants`     | Onboarding opened on `Plants`.                                                              | `plants`. The same difference as the shortlist one screen later, and excused in the same place.                                                                                                                                                                                                                                                 |
| `onboarding-growing`    | Onboarding opened on `Growing`.                                                             | None drawn. `garden-containers.html` states the question and says the plant list is what is behind it, without drawing that list; `2026-08-29-what-is-already-growing-in-it.md` is what the system is being asked to settle.                                                                                                                    |
| `add-space-grow`        | Adding a space, opened on `another-space/Grow`.                                             | None drawn. `garden-plot.html` states the six steps in a table rather than drawing them.                                                                                                                                                                                                                                                        |
| `add-space-name`        | Adding a space, opened on `another-space/Name`.                                             | None drawn. `component-inputs.html` draws the field it holds, pre-filled with a name.                                                                                                                                                                                                                                                           |

**The read-back states its answers in the gardener's own units, and that is amendment A6 rather than drift.**
The seeded garden is in Minneapolis, so the app reads the imperial band tables and draws feet, inches and square yards where a metric drawing draws metres, centimetres and square metres.
A fixed drawing knows nothing of the place, so matching one would mean telling an American gardener their bed in metres.
It also states one row more than it used to, because step 3 asks how much sun the bed gets from 25 August 2026 and the read-back reads back every question that was asked.
Read `SEEDED_BANDS` in `apps/app/src/onboarding/use-onboarding.harness.ts` for the bed those answers actually describe.

The card on the stage is named by the words in the middle of it.
A card is one control with the kicker, the headline, the card body and the whole window bar read out as its accessible name, so the job's own words are neither the name nor the start of it, and the step names them where they are.

Adding a space is photographed by naming the flow as well as the screen, which is the same reason onboarding is photographed by naming the screen.
Only the Garden tab reaches the second flow, and only from a garden the browser has never had, so the flag carries `another-space/` in front of the route.
Two of its six screens have a picture: the first, which is the one screen the two flows draw differently, and the last, which is the one screen only this flow has.
The other four are the first flow's own screens with a different number under them.

Nothing here is missing because it was hard.
`lock` is a surface the app does not have.
When it lands, it gets a row in `APP_SURFACES` naming the controls that reach it, and it is judged from the first baseline that holds it.

**The frozen pair for `garden-allotment` predates the cut of 3 September 2026 and is owed a refreeze**, because those two pictures draw the scene the captain's playtest took off the Garden tab and this surface photographs the plain list standing there now, which is the difference `src/known-wrong.ts` already names for every garden picture in the baseline.

**`garden-plant` and `garden-setup` have no frozen picture at all and are owed their first pair**, as of 4 September 2026, when the four files frozen under `garden-count`, which is what `garden-plant` was called before a plant opened for more, and the four frozen under `garden-allotment-quiets`, which went with the folded panel, were deleted as pictures of stems this catalogue no longer holds, so both of these two report as a `missing` pair until the same capture pass the allotment is waiting on takes them.

**The frozen pair for `place` predates the cut of 3 September 2026 and is owed a refreeze**, because the captain's playtest took the provenance line, both frost bands, the derivation note and the disclosure off that screen and the pictures still hold all of them.
It is deliberately not in `src/known-wrong.ts`: that register records what was already wrong on the day the pictures were frozen, and this is a correct screen frozen before a later cut, so an entry there would file a deliberate cut as a defect.

**Two surfaces are photographed scrolled, and `scrolledTo` on the surface is what asks for it.**
It happens after the resize to the phone's width, because a box scrolled at one width is not scrolled to the same place at another.
`foot` is the foot of every scrolling box and `{ headOf }` names the sentence the picture starts at, so a subject the design system puts last and a subject it puts in the middle are both reachable and neither is guessed at.

`garden-index-foot` and `garden-foot` both take the first, which is every surface photographed scrolled today.
The purpose row is the last thing on a space, and `garden-plot.html` argues for that position rather than apologising for it, so on a space as full as the app's own the row is below the fold; the sentence that closes an eight-space index and the control that adds a space are below it for the same reason.

**Nothing names a sentence, and `{ headOf }` is kept for the next surface that does.**
`garden-allotment-quiets` was the one that named one, and it went with the folded panel on 3 September 2026.
The disclosed panel was the whole subject of that surface, and the app drew it under a scene, two task cards and the roll call of what is growing here.
Pinned to the head the picture held the space and not the panel: the two app pictures of the allotment were byte for byte identical in both palettes, measured on 19 August 2026, so the surface reported on a disclosure it never held and the comparison scored it twice.
Starting it at `11 containers are fine`, which is the row the last step pressed to open the panel, is what made the picture hold the panel.
The mechanism is worth keeping for that measurement rather than for the surface: a subject the design system puts in the middle of a screen is reachable, and the day one is drawn again nobody has to find this out twice.

**Every other surface is photographed at the head, and that is said rather than assumed.**
A press brings its control into view before it lands, on both routes, so a surface whose last step names a control below the fold would otherwise be photographed wherever that scroll left it.
That is a fact about how the harness reached the screen and not about the screen.

**The prototype was never scrolled**, so a surface photographed scrolled had no counterpart and was judged against nothing.
`garden-foot` was always in that position, `garden-index-foot` joined it, and `garden-allotment-quiets` joined them on 20 August 2026 and left on 3 September 2026.
Neither is in that position now: the other side of every pair is a picture of the same surface, taken the same way and scrolled to the same place.

A step that opens an animated surface is waited out rather than raced: `STEP_SETTLE_MS` in `src/app-web.ts` is the longest motion the design system states plus a margin, so a picture is never taken part way through one.

## The device route

`--via device` drives a real phone to a surface rather than photographing whatever is open, so it accepts the same names as the app side and they mean the same screens.
It reaches 14 of the 70 and refuses the other 56 by name.
`pnpm shots:app --via device --list` prints the whole table, with the reason on each refusal.

**Reachable.**

| Name              | How it is reached                                         |
| ----------------- | --------------------------------------------------------- |
| `tasks`           | The launch screen. Home is where every flow starts.       |
| `season-sheet`    | The whole season, over the day.                           |
| `garden`          | The Garden tab.                                           |
| `diary`           | The Diary tab.                                            |
| `you`             | The You tab.                                              |
| `garden-setup`    | Garden, then the one control that says Let's go to setup. |
| `garden-foot`     | The Garden tab, scrolled to the purpose row.              |
| `garden-purpose`  | The purpose picker over the garden.                       |
| `garden-name`     | The naming screen over the garden.                        |
| `garden-settings` | The bed's own settings, over the garden.                  |
| `garden-resting`  | Whether the product plans for that bed at all.            |
| `place`           | The You tab, then the row that states the zone.           |
| `notices`         | The account screen, then the row that names them.         |
| `account`         | The You tab's last row.                                   |

**Refused, grouped by the reason.**

A surface that trips two rules is counted once, under the first that holds, which is the order `CANNOT_DRIVE` in `src/flow.ts` lists them in.

| Count | Surfaces                                                                                                                                                                                                 | Why                                                                                                                                             |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| 20    | every `onboarding-*`, `add-space-grow`, `add-space-name`                                                                                                                                                 | Onboarding is opened by naming a screen, and the stand-in reads that name out of a store only the app itself can write on a phone.              |
| 17    | every `day-*`, `garden-index`, `garden-index-foot`, `garden-space`, `garden-allotment`, `garden-plant`, `garden-crowded`, `garden-waiting`, `season-sheet-garden`, `task-detail`, `task-detail-expanded` | Each is drawn on a fixture garden, linked in off a mark only the app itself can write on a phone.                                               |
| 5     | every `signin-*`                                                                                                                                                                                         | Each is drawn with no session, and the only way to reach that on a phone is `clearState`, which would sign the captain out of their own garden. |
| 5     | every `notice-*`                                                                                                                                                                                         | The quiet strip's state is named off a mark only the app can write, and four of the five cannot be arrived at on a phone either.                |
| 2     | `daily-message`, `daily-message-off`                                                                                                                                                                     | The account behind the row is answered off a mark only the app can write, and without one the stand-in reads the real account.                  |
| 1     | `time-budget`                                                                                                                                                                                            | The band behind the row is answered off a mark only the app can write, and without one the stand-in reads the real account.                     |
| 2     | `account-working`, `account-failed`                                                                                                                                                                      | Both are driven by the sign-in stand-in, which reads its state out of a store only the app can write.                                           |
| 1     | `daily-message-refused`                                                                                                                                                                                  | The refusal is answered off a mark only the app can write, and a phone cannot be driven into one it has already been asked about.               |
| 1     | `diary-loading`                                                                                                                                                                                          | The diary is held unread off a mark only the app itself can write on a phone.                                                                   |
| 1     | `diary-filed`                                                                                                                                                                                            | Reaching it answers one of the captain's own jobs, which files a real entry in their real diary.                                                |
| 1     | `garden-out-of-reach`                                                                                                                                                                                    | What the read of the garden answered is named off a mark only the app can write, and without one the read really happens.                       |

50 of the 56 are the same fact wearing different clothes.
The browser route reaches a stand-in by writing a mark into `localStorage` from outside the app, before the bundle loads.
A phone has that store too, because `harness-device-storage.harness.ts` installs one under the harness flag, but it lives inside the app's own process, so every mark still reads as absent and the stand-in delegates to the real module and draws the real thing.
Lifting that is a change to the app, not to this harness: a mark would have to arrive from outside, such as through an intent extra on the launch, and `use-onboarding.harness.ts` is where it would start.

The other six are refused because the cost is the captain's rather than the harness's, and no change to the app makes them free.
Five of them would sign the captain out of their own garden and the sixth would write in their diary.

**Two of them are recognised by something other than the web route's sentence.**
`drawnWhen` describes a surface as the browser route stages it, on the seeded Minneapolis garden.
A phone drives the gardener's own garden, so a sentence out of the seeded one is somebody else's bed: `garden` is recognised on a phone by the heading over the list of what is growing in the space, which is product copy, through `drawnWhenOnDevice`.
It was the heading over what each plant needs until 3 September 2026, on the same reasoning; that block is a screen of its own now, so `garden-setup` is where those words are waited on.
`season-sheet` is the other: its sheet covers the tab bar, so the chrome half of its arrival check is the one a pushed screen makes rather than the one a destination makes, through `coversTheTabBar`.
Neither is a looser check. Both are the same claim made against something that is true on a phone.

**One of them depends on the day.**
`tasks` is recognised by the day's job card, and the captain's own garden had no job at all on 14 or 17 August 2026: the day drew "Nothing needs you today."
It is refused by the arrival check on such a day rather than photographed empty, which is correct and is not a defect.
Capture it on a day the garden is asking for something.

`task-detail` and `task-detail-expanded` used to be the other two, and they left this route on 19 August 2026 rather than being refused on a quiet day.
Both are reached by pressing the day's card by name, and the name is the job's own words, so the browser route now stands them on the `sowing` fixture: a garden this repository states, which no calendar can move.
That makes them fixture surfaces, and a fixture surface cannot be driven on a phone at all.
What the device route lost was two pictures it could take only when the captain's own garden happened to be holding a job whose words matched, which is a lottery rather than coverage.
Giving the two routes different steps would put that lottery back under a second name, so the trade is stated here instead: the browser route is the comparison, and the comparison is now the same every day.

**A refusal of that kind is a named skip and not the end of the run.**
`tasks` is first in this table, so until 18 August 2026 the no-flags command exited at it and photographed none of the other seventeen surfaces on a quiet garden.
A run now names each picture it could not take, says what the phone never drew, counts them at the end and carries on.
`notDrawnToday` in `src/app-device.ts` is the rule: a flow that stopped looking for something only the gardener's own garden can offer is a skip, and the two cases that are the instrument failing still end the run non-zero, which are a picture that could not be written and a flow that arrived somewhere else.

## Adding a surface

Add it to `PROTOTYPE_SURFACES` or `APP_SURFACES` in `src/surfaces.ts`, then add its row above.
An app surface is judged from the moment it is in that catalogue, so the baseline has to gain its two pictures in the same change: `pnpm shots baseline --surface <name>` takes them, and a surface with no frozen picture is a `missing` pair that fails the run.
A prototype surface needs the state patch that reaches it.
A catalogue surface the design system draws as a phone also needs a `card`: the card file, a CSS selector matching exactly one `.screen`, and the presses that reach a named state, in order.
Without one it is a surface the cards cannot photograph, so give the app surface behind it an entry in `WITHOUT_REFERENCE` saying why rather than leaving it to fall out of the report.
Vendor the card in the same change, with `pnpm cards:pull --from <a fresh pull>`, because `src/vendored-cards.test.ts` fails on a card the catalogue names and the repository does not hold.
An app surface needs whether it is behind the session, and the accessible names of the controls pressed after load, in order.
An onboarding surface needs `onboardingAt` instead: the route's own name, and a question index after a colon for step three.
A surface whose subject is below the fold needs `scrolledTo`, which is `foot` where the design system puts that subject last and `{ headOf: '...' }` naming the sentence the picture starts at where it puts it anywhere else.

A surface that names one of the five quiet-strip states the harness photographs needs `noticeAt` instead: the surface's own name, which `apps/app/src/notice.harness.ts` reads.
No surface names its network: `apps/app/src/use-reachability.harness.ts` asks the host that served the page, on every surface at once, so what a picture says about signal is measured rather than seeded.
A surface whose whole subject is a geometry rather than a sentence also needs a claim in `src/proof.ts`, which is read off the page between the title check and the shutter; the README says what that proves and what it does not.

Then say whether a phone can reach it.
`unreachableReason` in `src/flow.ts` is the whole of that answer and it is read off the surface's own fields, so a surface that names a stand-in is refused without anybody remembering to refuse it.
A surface that costs the captain something to reach needs a field saying so, the way `answersAJob` does, because that is a fact about the surface rather than about the route.
