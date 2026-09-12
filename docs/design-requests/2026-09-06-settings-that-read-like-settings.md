# Settings that read like settings

**A record of what was asked on 6 September 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Staged for hand-back to the design project.
Nothing here was written into the design project: firstmate owns every write to it.

Raised 6 September 2026, out of the captain's playtest of 5 September 2026.
It records every place where a settings surface now draws something a published card draws differently, so that each departure is on the record rather than silent.
It is not an argument for reversing any of them: the captain's instruction overrules a card, and the app follows the captain.

**Amended 11 September 2026, and the notifications half of this has moved off the tab.**
The captain's playtest of that day asked for every notification to be adjustable and for the answers to sit in a view of their own, so the `Notifications` group is one row named `Messages` and the daily message, the frost warning and the hour are three rows of the view behind it.
Every departure recorded below about those three rows is therefore a reading of 6 September rather than of the product, the frost row included, which states `On` or `Off` now and carries the press that turns it over.
`docs/design-requests/2026-09-11-every-notification-is-the-gardeners.md` is the record of that view and of every card it departs from.

The captain's own words are the whole of the brief:

> Right now it is too many words, too much information and everything's asked as a question.
> But it should just be straightforward.
> For example, in the settings page, it should just be cleaner, less verbs, and less clicks of a button to do something.
> Look at how other apps handle their settings page, and let's follow the same suit.

That names three requirements rather than one, and each is measured on its own below.
The example is settings, and settings is what changed here; the same three words are being answered on four other surfaces by four other pieces of work.

## What moved

**The You tab is a list of names with their answers beside them.**
Every row states what it is on the left and what it currently says on the right, and nothing under it explains the row above.
`apps/app/src/screens/you-screen.tsx` draws it out of `PickRow`, which is the row the design system already publishes for this surface.

**Its four group headings are one word each.**
`Garden`, `Notifications`, `Display` and `Account`, where the card writes `Your garden`, `How I reach you`, `How I show it` and `Your account`.
Twelve words became four, and two of the four sentences that went were a claim about who is speaking rather than a name for what is under them.
The four groups themselves are unchanged, and so is the question that sorts a row into one of them.
There is one state in which a heading is more than one word, which is `Notifications, none delivered` on a phone that will let nothing through; it is the one place the rule yields, and the block below says why.

**Three screens went, and each of them held one question.**
The city screen stated the city and offered one control that opened the question behind it.
The weekly-time screen was setting up's step 4 with the counter taken off.
The daily-message screen was two answers and an hour.
In each case the row on the tab had already stated the answer, so the first press bought the gardener a second reading of what they had just read.
The city row opens the question itself now, the weekly band opens the sheet that offers the bands, the daily message turns over on its own row, and the hour opens the sheet the message screen used to open.

**The daily message turns over in place.**
`Daily message` states `On` or `Off` and a press is the whole change, with `Frost warnings` under it stating `Always on`.
`Delivery time` is drawn only while the message is on, and `Phone notifications` is drawn only while the phone is refusing.
Where it is refusing, the group is headed `Notifications, none delivered` and `Frost warnings` states `Not delivered`; no other answer moves and no row loses its press.

**The Account screen is a list of rows.**
It was three stacked blocks, each a legend over a figure over a sentence, so the address cost three lines and nine words and the version cost two lines to say one number.
It is `Email`, `Signed in with`, then `Version` and `Weather data` under a heading of their own, then the row that deletes the account, then the control that signs out.
Nothing left the screen: every figure and every credit it stated it still states.

**A bed's own settings and a container's own settings are rows of the same shape.**
Each row is a name and its answer, and the sentence under it is gone.
`Conditions` holds the sun, the city, the cover and the bearing; `Contents` holds the containers and the way in to setting the bed up; `Greenhouse` holds the two fittings; `Resting and removing` closes as it did.
A container's screen is `Container`, `Size`, `Contents` and `Resting and removing`, on the same rule.

## What the cards draw instead

**`component-surfaces.html` heads every group it draws, and `PickGroup` may now have none.**
The Account screen opens on the two rows that name the account, under a bar already titled `Account`, so a heading over them would be the screen saying its own name twice.
The word is left out rather than replaced, because a heading is what tells one group from the next and the first group has nothing above it to be told apart from.
`apps/app/src/ui/pick-row.tsx` carries that reasoning where the component is written, and `label` is optional there from 6 September 2026.

**The same card writes the four group headings as sentences in the product's own first person.**
Its own reasoning for the grouping is untouched by this and is quoted in full in `apps/app/src/you/copy.ts`: "Four groups, and one question decides which one a row is in: what does the answer change?"
What the app departs from is the wording of the four headings and nothing else about the rule.

**The same card draws a row whose name is its answer, with a sentence under it.**
Its own You tab specimen reads `About 30 minutes a week` over `How many jobs I hand you in a week`, and `One message a day` over `At 7:00, and frost warnings whenever they come`.
The app draws `Weekly time` and `30 minutes`, and `Daily message` and `On` with `Frost warnings` and `Always on` under it.
The card's stated rule survives that change and is the reason for it: "Every row states its current answer in words: One message a day, not a toggle labelled Notifications."
The app keeps the answer in words and moves it out of the row's own name.

**The same card gives the weekly band a screen, and the app gives it a sheet.**
"A chevron row means the screen changes, so this is the screen. It is step 6 of setting up with the step counter taken off and the answer that stands today marked."
That screen was built to the card and it is deleted here.
The sheet it is replaced by is the one `docs/design-requests/2026-09-05-where-the-list-of-bands-belongs.md` already staged, one day earlier, for the same question drawn on the same row.

**`screens-daily-message.html` draws a screen and refuses a bare switch on it.**
Its words, transcribed in `apps/app/src/you/copy.ts` when that screen was built: "A toggle would state one of the two answers and leave the gardener to work out the other, and the other is the one that matters: the frost warning."
The app has no toggle here and no screen either.
The row states `On` or `Off` and the answer the short word would otherwise hide is the `Frost warnings` row under it, stating `Always on`, so the card's own objection is answered by a second row rather than by a second screen.

**The same card says what a refusing phone costs in a paragraph, and the app says it on the group's own heading.**
Its screen carried three sentences for that state, the load-bearing one being "Nothing I write reaches you until they are on, not even a frost warning."
The card publishes no heading for that fact and no row for it, so `NOTIFICATIONS_NONE_DELIVERED` and `NOT_DELIVERED` in `apps/app/src/you/copy.ts` are both extensions, marked as such where they are written.
`Notifications, none delivered` is the heading the group takes where the phone is refusing, and that is the whole of the departure: no row's answer moves for it, and every row keeps the answer the account holds and keeps whatever press it had.

The heading is where it is said because that is the grain the fact has: it is true of every row in the group at once and of no one of them separately.
The card itself argues that the row is the wrong place for it, in its own words, that a row headed for a message over a phone that will not deliver one is the row telling a gardener something that is not true, and that it is the same row whichever answer is stored.
Writing the fact into a row's answer instead is that same false row pointed the other way.
`Daily message` carries the press that turns its own answer over, so an answer the phone had written would be a control that could not change what it states, and the objection the card raises to a bare switch would come back through the other door.
So the card states the rule on the row and the app states it once over the group, and that difference is the thing the system is being asked to settle rather than a wording.

The `Frost warnings` row moves too, and that one is an answer rather than a heading.
It states `Always on` where the phone lets messages through and `Not delivered` where it does not, which is the product's own promise withdrawn rather than a second statement about the phone, and the row keeps its name in both states because the subject is the same one in both.
It is not `Off`, which would read as something the gardener had turned off, and they have turned nothing off; `Phone notifications` above it is the row that says who is refusing and opens the phone's own list.
Neither the heading nor that row carries a handler or draws a mark, because there is nothing about the fact a gardener can change from either.

**`garden-space-settings.html` and `garden-containers.html` both draw a reason under each row.**
The bed's screen drew `Where this bed is. The whole season is planned against the weather here.` under the city, and `Which way it faces. It tells me when the light arrives, and how much of it there is is the row above.` under the bearing.
Every one of those sentences is gone.
Two rows keep a second line on each screen, and both are named under "What the app did not change" below.

**`garden-space-settings.html` states what is in the bed as a phrase.**
The row read `Four containers` over `Add one, take one out, or change its size`.
It is `Containers` and `4` now, which is the same figure with a frame on it and without a sentence listing what the screen behind it does.

**`component-sign-out.html` draws the Account screen as blocks and settles the control on it.**
The control, its five states and the sentence beside it are untouched.
What changed is the shape of everything above it, and the card already disclaims that half in as many words: "This card settles the control, its states and the sentence beside it, and not the screen."

## How far the departure is, measured

Each figure is the words a gardener really reads on one screen, counted between the bar title and the tab bar, so a heading counts and the app's own name does not.

The "before" reading is the committed visual-harness baseline, which is the app photographed as it stood.
The "after" reading is derived from the modules that write each row, because **the harness has not been re-run on this branch and the committed pictures and readings are the app before this change.**
Five surface names moved in the catalogue as part of this work, so five of the affected pictures have no baseline at all yet; that is named again under "What the app did not do".

| Screen               | Before              | After              | Card               |
| -------------------- | ------------------- | ------------------ | ------------------ |
| The You tab          | 18 lines, 55 words  | 21 lines, 28 words | 22 lines, 67 words |
| The Account screen   | 11 lines, 33 words  | 13 lines, 30 words | not drawn as words |
| A bed's own settings | 20 lines, 159 words | 18 lines, 39 words | not drawn as words |

The card column is `component-surfaces.html`'s own You tab specimen, read off the vendored copy in `tools/visual-harness/cards/`.
It is there because the app was already shorter than the card before this change and is now less than half of it.

**The line count rises on two of the three and the word count falls on all three, which is the shape of the change rather than an accident.**
A row that was one sentence became a name and an answer, which is two readings where there was one, and the sentence under it went.
So the tab reads as more rows and fewer words, which is what a settings list is.

**The bed's own settings is where the cut is largest**, at 159 words down to 39, because that screen carried a reason under every row and a paragraph under the group.

**Presses, counted per thing a gardener can actually do.**

| What the gardener does                   | Before    | After     |
| ---------------------------------------- | --------- | --------- |
| Read the city, the band or the hour      | 0         | 0         |
| Reach the question that changes the city | 2         | 1         |
| Change the weekly band                   | 3         | 2         |
| Turn the daily message on or off         | 2         | 1         |
| Change the delivery hour                 | 3         | 2         |
| Change the theme                         | 1         | 1         |
| Change the measurements                  | 1         | 1         |
| Change the temperature                   | 1         | 1         |
| Sign out                                 | 2         | 2         |
| Delete the account                       | unchanged | unchanged |

Each count is the presses from the You tab to the control that records the answer, and none of them counts the press that leaves the screen afterwards.
The city is counted to the question rather than to the answer, because the answer there is a town typed into a field and a place picked out of what the geocoder said.
One further press is saved on each of the three deleted screens, which is the back press that used to be owed on the way out.

**The bed's and the container's settings saved no presses at all.**
Nothing there was a screen holding one control, so there was nothing to collapse.
What changed on those two is the words and the marks.

**No confirmation was removed anywhere, and the one warning that changed shape was reshaped rather than kept whole.**
Deleting the account, deleting a space and taking a container out each keep every guard they had, including the typed confirmation on its own step that landed three days ago.
The warning a refusing phone earns was a heading, two sentences and a control on a screen of its own, and it is a heading and a row: the `Notifications` group is headed `Notifications, none delivered`, and the `Frost warnings` row states `Not delivered` instead of `Always on`.
So the consequence is said in five words where that screen said it in nineteen, counting the screen's heading and its first sentence, which are the two parts that said it.
The screen's second sentence, `Your answers are kept and I will use them the moment they are on.`, is said nowhere and is not replaced by a shorter one: the gardener's stored answers stay on the tab, stay theirs and stay pressable, which shows it rather than promising it.
The deleted control is the one part that had a row already, which is `Phone notifications` opening the phone's own list.
The whole warning was dropped in the first cut of this work and put back over the two review gates of 6 September 2026, because a group headed `Notifications` over `Daily message | On` and a delivery hour states as live facts what a refusing phone will deliver neither of.

## What the app did not change

**The four groups on the You tab, and the question that sorts a row into one of them.**
`component-surfaces.html` states the four tests and the app still applies them, in the card's own order.

**Values, not switches.**
The card's rule for the whole surface is untouched, and the change strengthens it: every row states its answer in words, and there is still no toggle anywhere on the tab.

**The mark follows the destination.**
A row that opens something draws a chevron and a row whose press is the whole change draws none, which is the design system's own rule about a mark that promises a destination.
`PickRow` reads that off which handler the row carries rather than off a flag, so a row and its screen cannot disagree about whether the screen exists.

**Two rows on each garden screen keep a second line, and both are the same two kinds of thing.**
The city and the name the gardener typed for a container are answers written outside this repository, so nothing here can measure them against the row; they stand under the name where a value would wrap.
The row that deletes the bed and the row that takes the container out keep the line that says what the act costs, because a destructive act keeps every guard it has.

**The one credit the product owes keeps its sentence.**
`Weather data` states `Open-Meteo` beside its name and `open-meteo.com, under CC BY 4.0` under it.
CC BY 4.0 asks for the source and the terms together, so those words are the credit rather than an explanation of the row above them, and they are the one place on these surfaces where house rule two is deliberately not applied.

**Every word on the tab still lives in a copy module the prose gates read.**
The one string that had been written inline as a template moved into `you/copy.ts` with this change, so the folk-measure and unit-token gates now cover it.

**The design tokens.**
No colour, type step, spacing step or radius moved, and no token was added.
Every row on every surface this touched is `PickRow`, which was already built to `component-surfaces.html`.

## What the system needs to settle

**Whether a group may have no heading.**
The app's reading is that it may, where the bar directly over it has already named it, and that it is the first group alone.
`component-surfaces.html` heads every group it draws, and what it would need is one sentence saying whether the heading is the group's own name or the way one group is told from the next.

**The four headings.**
The app draws one word each.
What the card would need is the four words and the rule behind them, which the app reads as: a heading is the noun the group is about, and never a sentence in the product's own voice.

**Whether a row may state an answer and carry a chevron at once.**
`PickRow` draws a name, a value and a mark on one line, and every row that opens something now states where it currently stands on the way.
The card draws the value in the row's own name, so it has never had to answer this.
`apps/app/src/ui/every-settings-row-fits-one-line.test.ts` is what holds the app to it: it measures every name a row can carry and every answer stated beside one, in the real face, against the track the row leaves them at the narrowest width a container is drawn at.
An answer written under the name rather than beside it is a caption, which wraps by design and is measured by nothing; the name over it is measured all the same, because a name still stands beside a mark.

**Whether the daily message may be a row rather than a screen.**
The app's reading is that it may, because the objection the card raises to a toggle is answered by the `Frost warnings` row and not by the screen.
`screens-daily-message.html` would have to say whether the frost promise has to be a sentence or may be a row, because that is the whole of what the screen was carrying.

**Whether a group heading may state a consequence, and what the words are.**
The app's reading is that it may where the fact is true of every row in the group and of none of them on its own, which is what a phone refusing notifications is.
Two halves are the system's to settle: whether a heading may be more than the noun the group is about, and, if it may, which words.
The rule the app applied to the words is that the heading states the consequence rather than restating the setting the first row already states, that it is a name and not a sentence, that it carries no verb and no reassurance clause, and that it is measured rather than counted.
`apps/app/src/ui/every-settings-row-fits-one-line.test.ts` is what holds it to the last of those: it puts every heading these surfaces draw over a group of rows against the heading's own track, in the real face, at the narrowest width a container is drawn at.
The same question asked one row down is whether a settings row may state a consequence of the platform's rather than an answer of the product's, which is what `Frost warnings | Not delivered` does, and if it may, what those two words are.

**What the Account screen's rows are called.**
`Email`, `Signed in with`, `Version` and `Weather data`, under `App` for the last two.
`component-sign-out.html` disclaims the screen and settles only the control, so nothing in the system names any of them today.

**Whether a settings row may ever carry a sentence, and which.**
The app's reading is three cases and no others: an answer this repository did not write, a destructive act, and an attribution the product is legally owed.
That is a rule the system could publish once and every settings surface could then be held to.

**Whether a bed's three fixed facts still have to say why they are fixed.**
`garden-space-settings.html` states the reason under each of them and the app now states none.
The rule itself is unchanged and is still true: anything the task generator reads to decide what to grow and when is fixed for the life of the space.
What is open is whether a gardener has to be told that on the row, or on the preface screen that setting up already draws, which is where it is also said.

## What the app did not do

It did not undo the account-deletion work that landed three days ago.
The typed confirmation still has its own step clear of the keyboard, and every guard on it stands.

It did not remove a confirmation or a refusal anywhere, and it reshaped one warning rather than keeping it whole.
A phone that is refusing notifications earned a screen of a heading, two sentences and a control, and it earns a group heading and a row now, which are `Notifications, none delivered` and `Frost warnings | Not delivered`.
What that screen said about the consequence is still said, in five words rather than in nineteen.
What is not said anywhere is its second sentence, which promised the gardener their answers were kept; the answers themselves are on the tab and are still pressable, which is the same fact shown rather than stated, and dropping the sentence is a decision on the record rather than an oversight.

It did not leave the median last spring frost of a standing garden stated on any surface.
The You tab's first row carried it, in the caption under the city that `zoneAndFrostLine` wrote, and that caption is deleted here along with `apps/app/src/you/place.ts` and `apps/app/src/screens/place-screen.tsx`.
What still names a frost date speaks for something else: `frostDatesLine` through `apps/app/src/onboarding/give-back.ts` states the dates of a candidate city and is drawn on the place step and on the change-city screen, and the shortlist's own `would be ready before your first frost around` clause is the autumn frost inside a sentence about a season too short, drawn while setting up.
Neither of them speaks for a garden the gardener already has.
Dropping the caption is a decision on the record rather than an oversight: it was a derivation the product worked out, stated under the row it explained, which is the shape the captain asked to be gone from this surface.

It did not add a component, a token or a novel settings idiom.
Every row on every one of these surfaces is the row `component-surfaces.html` already publishes.

It did not touch the onboarding screens, the garden space view, or the diary and plant surfaces.
One change reaches outside these surfaces and it is named rather than folded in: three rows in `apps/app/src/ui/garden/space-view.tsx` moved from `onPress` to `onOpen`, because `PickRow` now draws its chevron from which handler a row carries and leaving them alone would have silently dropped three marks off a surface that is not this work's.

It did not re-photograph the app, and the refreeze is deliberately not taken on this branch.
`pnpm shots baseline` refreezes every surface or none, and four other branches from the same playtest are changing surfaces at the same time, so a refreeze taken here would be overwritten by the next branch to take one and would conflict on the way in.
One refreeze is taken on `main` after the whole wave has landed, and it is filed as its own piece of work.
So the stale baselines are named here rather than left silently wrong.
`you`, `account`, `account-working`, `account-failed` and `garden-settings` are the surfaces this change invalidates, which is ten frozen files across the two palettes, and every one of the ten still holds at least one sentence this change removed.
Five names left the catalogue with the screens they photographed, which are `daily-message`, `daily-message-off`, `daily-message-refused`, `place` and `time-budget`, and both halves of each of those went with them here.
Five joined it and have no baseline at all yet, which are `city`, `you-time`, `you-hour`, `you-message-off` and `you-notifications-off`.
Two of those five, `you-message-off` and `you-notifications-off`, left the catalogue again on 11 September 2026 with the tab states they photographed, so the refreeze never takes them; `AGENTS.md` carries the standing list of what the wave leaves stale.
Nothing gates on any of it, because `pnpm shots compare` reports rather than gates and is run on the maintainer's own machine, so the measured half of this document is words and presses rather than pictures.

It did not change what any of these answers do.
No band, no hour, no unit, no theme and no stored value moved, and no migration was written.
