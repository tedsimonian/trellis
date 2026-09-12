# A message that is not a card, and that goes away on its own

**A record of what was asked on 11 September 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Staged for hand-back to the design project.
Nothing here was written into the design system: firstmate owns every write to it.

Raised 11 September 2026, out of the captain's playtest of the same day.
It records a departure from what the system publishes so that the departure is on the record rather than silent.
It is not an argument for reversing it: the captain's instruction overrules the cards and the app follows the captain.

## What the captain read

"For all error messages and toast messages, they should be dismissed automatically after a small duration or when the user swipes on it.
Also the UI of an error message or toast message looks exactly the same as our card or list item, make them visually distinct, a toast and error alert should not look the same as our cards."

And, on scope: "Repo-wide rather than one screen, and it touches the design system, so the cards and the app have to move together."

## The system publishes no toast at all

This is the first thing the system has to settle, and it is stated plainly here rather than worked around.

There is no toast, no snackbar, and no transient message of any kind in the published system.
Swept on 11 September 2026 across the vendored cards in `tools/visual-harness/cards/`, `docs/`, and `packages/design-tokens/`: the words _toast_, _snackbar_, _dismiss_ and _swipe_ appear nowhere as a component.
The only published dismissal in the whole system is a scrim under a sheet, and the only published swipe is the phone's own gesture for bringing the system bars back.
There is no duration token for how long a transient surface stands, and no motion token for one leaving sideways.

So the app is not departing from a published toast.
It is drawing one the system does not have, and every figure it spends is named below so the system can accept, correct, or replace each of them.

## What the captain measured is real, and it is one line of CSS

`ds-shared.css` draws the failure this way:

    .card { background: var(--bg-raised); border: 1px solid var(--border-hairline); border-radius: var(--radius-md); padding: 12px 16px 16px; box-shadow: var(--shadow-raised); }
    .card.ruled { border-left-width: 4px; border-left-style: solid; }
    .card.late { border-left-color: var(--status-late-base); }

A failure is therefore a card, plus a rule down its side.
The surface, the corner, the boundary and the padding are the task card's own, and the heavy left rule is the whole of the difference.
The captain read that as the same component because, up to one edge, it is the same component.

## What the app draws now

The ruled message is drawn on its own hue rather than on a card.

- The surface is `status.<hue>.surface` rather than `bg.raised`.
- The boundary is `status.<hue>.line` rather than `border.hairline`.
- The corner is `radius.sm` rather than `radius.md`.
- There is no shadow at all, where a card carries `shadow-raised`.
- The heavy left rule in `status.<hue>.base` is kept exactly as published.
- The heading and the sentence take `status.<hue>.ink` rather than `text.primary` over `text.secondary`.

Every one of those values is already published: this is the band's own recipe, said about a component that carries a heading and may carry a control.
Nothing was minted for it, and nothing on the hue ramps moved.

That is also what settles the second weight the captain named.
A toast and an error alert are two different components here and always were: `Band` is one row with a mark and one sentence and no control, for a fact the gardener did not ask about and cannot act on, and the ruled message is a heading over a sentence with a heavy rule and at most one control, for something that went wrong.
What was wrong was that only one of the two was drawn on the status palette, so the error read as a card and the toast did not.
Both read as status surfaces now, and they are told apart by the rule, the heading and the control rather than by the paper they are on.

## How long a message stands

`apps/app/src/message/dismiss.ts` holds it, and no figure in it was chosen.

- The reading rate is 20 characters a second, from 200 words a minute for adult silent reading of screen prose at 6.1 characters a word including the space.
- The floor is 4000 ms, which is Material Design's own short snackbar: the published figure for a transient message carrying no action.
- The ceiling is 10000 ms, which is Material Design's own long snackbar.
- The longest message this product can raise is `renderRule.taskHeadlineMaxChars` plus `renderRule.cardBodyMaxChars`, which is 188 characters and 9.4 seconds, so the ceiling is a bound the arithmetic is checked against rather than one it reaches.

The two Material figures are the ones the system may want to replace with its own, and they are the reason the module reads the words rather than taking one number: a message states a heading and a sentence, and how long it takes to read is a property of what it says.

## Which messages take themselves away

A message carrying its own action stays until it is pushed.

The captain asked for a small duration **or** a swipe, and where the message holds the one control that would put the failure right, a duration is not one of the two: it would take the retry off the screen while the gardener was reaching for it.
Every other message is raised over a surface whose own controls are still standing, which is the system's own rule for when this card carries an action at all, so letting go of it costs the gardener nothing.

A failure that is the whole of what a screen has to say is not a transient message at all, and is drawn as a standing one with no shell around it and no way for it to leave:

- the screen a pushed route draws when it finds no answer, where the card is the whole screen;
- the screen a garden that could not be read draws, for the same reason;
- the three steps of setting up that cannot ask what they were opened to ask, where the card is the whole step;
- the refusal on the plant list, where the card replaces the control that was refused, so letting it go would put that control back.

Which places those are is not counted, here or in the code, because a counted sentence about a list that grows goes stale in silence.
`apps/app/src/a-failure-that-is-the-whole-screen.test.tsx` measures the set instead, by dragging one finger across every screen body of that shape and finding the heading and the reason still there.

## The gesture

Core `PanResponder` and core `Animated`, because a new native module moves the EAS fingerprint and orphans every installed build from every future update.

- The swipe is claimed only once the finger has travelled more than 8dp across and further across than along. 8 is Android's own touch slop, which is the figure the platform already uses to tell a tap that wobbled from a drag that started. It is a platform figure rather than a spacing step deliberately: reading a gap as a gesture would be inventing a token.
- The message goes at `touch.min` of travel, which is the smallest thing this product asks anybody to hit, so a message taken away has been pushed at least as far as a control is wide.
- Either direction, because the swipe says take this away rather than naming a side.
- Leaving spends `motion.duration.transition` on the `LEAVING` curve; a push that did not go far enough comes back on `motion.duration.feedback` on `ARRIVING`. Both are the system's own, and both collapse under `motionDuration` where the phone asks for reduced motion, so a message still leaves and simply does not slide.

## What the system needs to settle

**Whether a transient message is a component of its own.**
Today it is the ruled card with a shell around it. If the system wants a toast, this is the item to draw it on, and the app will follow it.

**Whether the ruled message keeps the card's shape at all.**
The app now draws it on the hue's own surface at `radius.sm` with no shadow, which is the band's recipe. If the system would rather keep `bg.raised` and distinguish the two some other way, that way has to be something colour alone cannot carry, because the captain met these two surfaces side by side and read them as one.

**How long a message stands.**
The two Material figures are stand-ins for a figure this system has not published. If the system states its own, the app reads it from a token and the two constants go.

**What a swipe means anywhere else in the product.**
Nothing else in the app is swipeable, so this is the first gesture of its kind here, and the system publishes no rule for one. Whether a row, a card or a band may ever be swiped away is a question this change is the first instance of rather than the answer to.

**Whether a message says anything to a screen reader about leaving.**
The shell is a polite live region, so the message is read out when it arrives. Nothing is announced when it goes, and nothing published says whether it should be.
