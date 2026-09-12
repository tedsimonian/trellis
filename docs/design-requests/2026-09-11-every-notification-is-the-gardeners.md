# Every notification is the gardener's

**A record of what was asked on 11 September 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Staged for hand-back to the design project.
Nothing here was written into the design project: firstmate owns every write to it.

Raised 11 September 2026, out of the captain's playtest of that day.
It records every place where the notification settings now draw something a published card draws differently, so that each departure is on the record rather than silent.
It is not an argument for reversing any of them: the captain's instruction overrules a card, and the app follows the captain.

The captain's own words are the whole of the brief:

> Make the notifications more comprehensive, we want the user to have the ability to select what types of notification they want to turn on and off.
> Also have the notification settings in its own view, with a item under the You page that brings it to you since we will ahve more options in the future and we want to future proof this view.

And:

> Also frost warnings cannot be changed, we should allow the user to change that.
> Every notification should be adjustable.

That is one defect and one shape, and each is measured on its own below.
The defect is the frost row, which stated a fact nobody could answer.
The shape is a view of its own, asked for against notification kinds the product does not have yet.

## What moved

**Notifications are a view of their own, reached by one row on the You tab.**
`Messages` is that row, it states no answer, and it opens a screen titled `Messages` with a back control to the tab.
The screen takes the row's own word rather than the `Notifications` heading over that row, because a screen titled for the group it sits in is the same mistake the city screen was corrected for on 11 September 2026: the gardener presses one word and arrives at another.
The tab's `Notifications` group is therefore one row where it was three, and every answer about being reached is one press further away and in one place.

**The view is a list over a catalogue rather than a set of rows laid out by hand.**
`data/enums/notification_kind.yaml` is the vocabulary, `NOTIFICATION_KINDS` in `@trellis/domain` says each kind's own opening position and whether the chosen hour governs it, and `NOTIFICATION_KIND_LABEL` in `apps/app/src/you/copy.ts` says what a gardener calls it.
All three are total over the enumeration, so a kind added to the catalogue is a typecheck failure until somebody has said those three things, and then it is a row on this view with no screen touched.
That is what the captain's future proofing asks for: a kind cannot be left off by omission, which is the only way "every notification is adjustable" stays true as the product grows.

**The frost row carries a press.**
It states `On` or `Off` beside its name, exactly as the daily message does, where it stated `Always on` and opened nothing.
`notification_preferences` is one stored answer per kind, so the two kinds are one question asked twice rather than one answer and one fact.

**The delivery hour is a row of the view rather than a row of the tab.**
It is still drawn only while the kind it governs is on, and it still opens the same sheet of hours.
Which kind governs it is read off the catalogue rather than out of a condition written on the screen.

**What a refusing phone costs is said on the group heading of the view as well as on the tab.**
The view's group is headed `None delivered` there and opens on `Phone notifications`, which opens the phone's own list.
The tab's group is headed `Notifications, none delivered` as it already was.

## What the cards draw instead

**`screens-daily-message.html` draws the frost warning as a fact rather than an answer, and argues for it in its own words.**
Its objection to a bare switch is that a toggle states one of two answers and leaves the gardener to work out the other, "and the other is the one that matters, because a frost warning comes either way".
That sentence is what the captain reversed: a frost warning comes either way only because nothing could turn it off, and they asked for it to be turnable off.
So the row is a row like any other, and the card's stated reason for the pair no longer describes the product.

**The same card publishes the two kinds as one screen's worth of answers, and there is no screen.**
The daily message turns over on a row of this view, the frost warning turns over on the row under it, and the hour is the row under that.
`docs/design-requests/2026-09-06-settings-that-read-like-settings.md` records that screen going, and this records where its answers ended up.

**`component-surfaces.html` draws the `Notifications` group as the answers themselves.**
It is one row that opens a view now, so the group states no answer at all, and the row's own name is `Messages` rather than `Notifications`, because a row repeating its own heading is the screen saying one thing twice.
That is the argument `PickGroup` already makes about the Account screen's first group, said about a row instead of a heading.

**No card draws a settings view reached from a settings list.**
The Account screen is the one surface the system publishes of that shape, in `component-sign-out.html`, and it is the account rather than a group of answers.
So the view is built out of what the system does publish, which is `PickGroup` and `PickRow` on a screen with a back bar, and nothing was invented for it.

## The strings this adds

Each is written locally and marked as an extension where it is written.

**`Messages`**, the one row of the tab's `Notifications` group.
It names what every kind under it is, so it covers the whole view rather than the first row of it.

**`None delivered`**, the view's group heading while the phone is refusing everything.
The system says the same fact on a screen that no longer exists, as a paragraph reading "Nothing I write reaches you until they are on, not even a frost warning", and publishes no heading for it.
The paragraph is what the captain asked to be rid of and the fact is what has to survive it.
It names no subject, because the bar over it already says `Messages`.

**`Notifications, none delivered`**, the same fact on the tab, where there is no bar to lean on.
That one was already staged in the settings request of 6 September 2026 and is restated here only because the group under it is now one row, so the heading is the whole of what the tab says about a refusing phone.

**`Your notifications are still as they were. Try again.`**, the sentence on the failure card when the account would not take a change.
It names no kind, where every other failure sentence on these surfaces names its own setting.
One write carries every kind at once, so a sentence naming one would be true about one row and silent about the others, and a sentence naming them all would grow a clause every time the catalogue does.

**`On` and `Off` on the frost row**, which are the words every other two-state row on these surfaces already states.
The card's own words for the two states are `One message a day` and `Frost warnings only`, and neither is an answer a row can state beside a name.

## What the app did not change

The sheet of hours is untouched: the same list, the same heading, the same bound sentence and the same scrim name.
Nothing about delivery or scheduling moved.
The frost warning still breaks through quiet hours, still fires on the night the frost falls, and still carries a channel of its own on the phone; what changed is that a gardener can now say they do not want it.
The promise made about a frost warning where the answer is pressed is still the one sentence `notify/copy.ts` makes on the phone's own channel list.
No row lost a press, no answer stopped being reachable, and no token moved.

## What the system needs to settle

**Whether the frost warning is an answer.**
The captain has settled it for the product and the card still argues the other way, so this is the sentence in `screens-daily-message.html` to withdraw or rewrite.
What replaces it is the whole of what that card has left to say about the pair, since the screen it draws is gone.

**Where a list of notification kinds is published.**
The product now has a surface whose rows are a vocabulary rather than a drawing, and the captain has said there will be more of them.
What the system has to say is what such a row states, what its heading is, and what a kind has to declare before it may appear, so that the next kind is drawn rather than designed.

**What a row that opens a view states.**
`Messages` states nothing on its right, because what is behind it is several answers rather than one and a summary of several answers is a figure nobody pressed.
The account row already does the same thing and the system publishes no rule for it, so the two are one question.

**Whether `None delivered` and `Notifications, none delivered` should be one wording.**
They are the same fact in two places and they differ only because one of them stands under a bar that has already said the subject.
If the system would rather one sentence, this is the item to say so on.
