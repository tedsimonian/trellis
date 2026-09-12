# Notifications: what the design system does not yet cover

**A record of what was asked on 13 August 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Staged for hand-back to the design project.
Nothing here was written into the design system: firstmate owns every write to it.
Each item names the card it belongs beside, what the app does today, and why.

Raised 13 August 2026, building the daily digest, the frost interrupt and the server that sends them.

## 1. No surface anywhere switches the daily message off or moves its hour

**Answered 17 August 2026, and the answer was route 2.**
`screens-daily-message.html` now draws the screen, and the app has been rebuilt to it.
`DAILY_MESSAGE_SCREEN` is on, the row opens the screen and carries the chevron, and `set_digest_preference` has its caller.
What follows is the request as it was raised, kept because it records what the app did before the card existed and why.

**Amended 6 September 2026, and the screen that answer built is gone.**
The captain's playtest of 5 September asked the settings for fewer words and fewer presses, so the daily message turns over on the You tab's own row: two answers is the whole vocabulary, the press is itself the change, and the row draws no chevron for it.
The hour is a row on the same tab opening the sheet that screen already opened, `DAILY_MESSAGE_SCREEN` and `apps/app/src/you/message-entry.ts` went with the screen, and `set_digest_preference` still has its caller.
So the answer to this item is still route 2 and the card still governs every word; what moved is the surface those words are drawn on, and `docs/design-requests/2026-09-06-settings-that-read-like-settings.md` is the record of it.

**Amended again 11 September 2026, and the answer now has a view rather than a row.**
The captain's playtest of that day asked for every notification to be adjustable and for the answers to sit in a view of their own, so the daily message, the frost warning and the hour are three rows of `apps/app/src/screens/notification-settings-screen.tsx`, one press behind the You tab's `Messages` row.
`set_digest_preference` no longer has a caller: the write is `set_notification_preferences` in `0051`, which carries every kind's answer and the hour together.
`docs/design-requests/2026-09-11-every-notification-is-the-gardeners.md` is the record of that shape and of every card it departs from.

**Blocking. This is a decision, not a gap in the vocabulary.**

`component-surfaces.html` draws the daily-message row on the You tab and states what it says.
`scenario-notifications.html` writes all three channels, every sentence they carry, and the permission asked for after the first completed task.

Put together, that is a product whose daily message is a fact rather than a setting.
No card draws a control that switches it off.
No card draws a control that moves its hour.
The scenario writes no copy at all for a gardener who has turned it off.

The database has held both answers since migration `0012`, and the server now reads them to decide who to send to and when, so the answer exists and is honoured.
What is missing is the surface for giving it.

Three ways it can go.

1. Take the screen as built, which is the two controls in the vocabulary the system already publishes: the single-choice control for the state, and the same control over the hours quiet hours leave open.
   No new component, and no new colour, spacing step or type step.
   **Recommended.**
2. Draw the two controls in the design system, which may put them somewhere else entirely, such as on the Account screen beside the address the message goes to.
   The screen is then rewritten to the card.
3. Leave it, and accept that the daily message cannot be switched off from the phone at all.
   The database function that writes it would then have no caller.

The app held the answer behind one constant, `DAILY_MESSAGE_SCREEN` in `apps/app/src/you/message-entry.ts`, off until the card arrived.
Off was what the system actually said at the time rather than a guess dressed as a default: it drew the row as a statement, and the row was drawn as a statement.
The chevron followed the same constant, because a mark promising a destination the app will not open is a control that does not behave.

The card took route 2 and moved a good deal more than the two controls: the hours became a list rather than fourteen buttons, the screen gained a state for a phone that will deliver nothing, and the row gained a third thing to say.
The eleven differences and what each one cost are in `data/trellis-ds-daily-message-controls/report.md`.

All three states of the screen are photographed in both palettes.
See section 8.

## 2. Three strings the system does not write

**Answered 17 August 2026, and the answer is that none of the three was an extension.**
`screens-daily-message.html` writes `Frost warnings only`, `Whenever they come` and `When it arrives` verbatim, in the same three places the app had already put them.
`apps/app/src/you/copy.ts` now cites the card for each rather than claiming an extension.
The table below is the reasoning as it was raised, and it is kept because it records that the app reached the card's own words from the vocabulary alone.

| String                | Where it is                                                                | What it is built from                                                                                                                                                                 |
| --------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Frost warnings only` | The daily-message row when it is off, and the answer that switches it off. | `frost.interrupt` is the channel that survives being switched off, and _frost warning_ is what the scenario calls what it carries.                                                    |
| `Whenever they come`  | The sentence under that row when it is off.                                | The second half of the row's own sentence when it is on, which already reads "At 7:00, and frost warnings whenever they come". With no hour left, the promise is all there is to say. |
| `When it arrives`     | The heading over the hours on the screen.                                  | A noun phrase naming what the group answers, which is what `How I reach you` and `Your garden` are on the same tab.                                                                   |

One string is used in two places on purpose.
The screen has to offer the state the row states, so the answer a gardener presses and the row they read afterwards are the same words.

## 3. What happens when a message will not fit in ninety characters

`notificationMaxChars` is 90, and the card says why: anything longer is truncated by the operating system anyway, so a sentence that needs the tail is a sentence that will be misread.
Copy rule 2 then says both halves survive truncation independently, because on a watch only the title arrives.

Neither says what to do when the two halves together come to more than 90.
The card's own week of eight messages goes over twice, at 91 and at 95, and the table records both without comment.

The app sends the title and drops the body when the two do not fit.
That reading follows rule 2 to its conclusion: the title alone still says something true, and a body cut off mid-word does not.
The other reading is that the system sends both and lets the operating system cut the tail, which is what those two rows of the week appear to do.

Both are defensible and only one can be right.
`bodyIfItFits` in `apps/engine/src/notify/copy.ts` is the one place it is decided.

A smaller thing in the same table: every one of the eight lengths is exactly two characters above the sum of its two halves, and nothing on the card says what the second character is.
The app counts one, for the break between title and body, which is one character conservative.
It changes the answer for exactly one message length.

## 4. The digest names one thing, and the build plan says it counts

The plan's notification scope says the digest lists "counts not tasks".
Copy rule 1 says the opposite in as many words: "3 tasks due" is a badge written out as prose, and the digest names the one thing or it names nothing.

The design system won, because it is the source of truth for anything a gardener sees.
The digest names the job with the nearer window end, and the second appears when the first is done, which is the rest of rule 1.

Recorded here so the disagreement is visible rather than settled quietly in code.
`composeDigest` in `apps/engine/src/notify/digest.ts` is where it is settled.

## 5. The prototype's lock screen breaks two of the scenario's own rules

`Trellis App.dc.html` draws a lock screen carrying:

> Three things today
> The tomatoes want moving, the basil is two days late, and the radishes can be thinned any time before Saturday.

That counts, which rule 1 forbids.
Its body alone is 111 characters against a cap of 90 that has to cover the title as well.
It also says "two days late", which rule 5 rules out in favour of "from Thursday".

The scenario card is the authority for notification copy and its own week is written to all seven rules, so the prototype's demo text reads as predating it.
Nothing in the app is built from those words.
Worth correcting in the prototype so the two do not have to be told apart by hand again.

## 6. The digest is sent from a server, not scheduled on the device

The scenario's React Native note says the digest is scheduled locally with `expo-notifications`, so it fires without a server and without a push token, and that only the frost interrupt needs a push.

The build plan requires the opposite, and the captain widened this work to match: every schedule is server-side, and the sending is part of this slice.
Both channels are sent from the engine, and both need a token.

Three of that note's other claims are built exactly as written.
Android's three channels are created at first launch, from the same table the server sends against, because Android reads a channel's importance off the channel rather than off the payload.
The interrupt has its own channel so it survives the digest being muted.
The iOS time-sensitive level is asked for per message.

The entitlement the note calls for is not in place, so on iOS the interrupt would degrade to `active` silently.
The note itself calls that a failure mode worth an alert, and there is nowhere yet for such an alert to go.
iOS is deferred, so nothing is broken today, and this is the thing to remember on the day it is not.

## 7. Two deliberate departures from the card's own copy

**The frost title carries its unit.**
The card writes "Frost tonight, low of -1".
The app writes the temperature through the conversion layer, so it reads `-1°C` or `30°F` according to the gardener's own setting.
Design system amendment A6 is why: the card is a Celsius-only drawing, and a bare `-1` to a gardener reading Fahrenheit is a different night.
Rule 6 is unaffected, because the number is still the first thing after the fact.

**The quiet day's second line is the prototype's, not the card's.**
The card writes a different body under each of its three quiet days, and every one is about that day's particular garden: five days left in a window, seedlings that came through a frost, basil waiting since Thursday.
None of the three generalises into a rule an engine can apply.
The app writes "The next thing is on Thursday.", which is the prototype's own quiet-day sentence, built from a date the engine already holds rather than from a crop name it would have to inflect.
A quiet day with nothing at all coming says the title and nothing else.

## 8. Where the pictures are

`screens-daily-message.html` is what the pictures are compared against.
All three states were photographed in both palettes as `daily-message`, `daily-message-off` and `daily-message-refused`, and those three names left the catalogue on 6 September 2026 with the screen.
The same three states are photographed on the notifications view now, with the hours it opens beside them:

```
pnpm shots:app --surface you,you-notifications,you-notifications-message-off,you-notifications-refused,you-hour --out <a fresh directory>
```

`tools/visual-harness/SURFACES.md` is the whole list, including the frost warning switched off and the tab's own refusing state.

Two stand-ins sit behind the pictures and neither draws anything: `you/reach-account.harness.ts` answers the account, because the harness seeds a stub session the real project would refuse, and `notify/use-permission.harness.ts` answers the phone, because a browser refuses notifications outright and every picture would otherwise be the refused one.
