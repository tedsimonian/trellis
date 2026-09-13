# A failure screen is never a dead end

**A record of what was asked on 13 September 2026, and not a statement of how the product behaves now.**
Read it for what was asked rather than for what is true now, because it is a record rather than a description of where the product stands.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Recorded 13 September 2026, from the captain's own words on a fresh build.

> It shows me a error message that says we cannot connect to your garden right now There's no way for me to log in.
> There's no way for me to log out It just shows me the screen and that is it.
> This is incredibly bad user experience What is going on? and always allow the user to do other actions

The last clause is a product rule rather than a remark about one screen.
A screen that states a problem and offers nothing is not a screen this product draws, whatever the problem is.

## What he was standing on

The garden that could not be read, which `apps/app/src/screens/garden-out-of-reach-screen.tsx` draws and `docs/design-requests/2026-09-02-a-garden-read-that-is-our-fault.md` settles the sentences for.
It is drawn where setting up would be, so the four destinations are not under it and nothing is pushed over it, and until this change the whole of it was a heading, a sentence and at most one control.

The reply his build actually met has since been recorded off the wire by the branch that owns the migrations: the deployed database was behind the repository's own migrations, and it answered a Postgres `undefined_column` for a column one of them adds.
That is not one of the named refusals, so it reaches the case that keeps the control, and the control asks the same read again.
Every press met the same answer, and there was nothing else on the screen.

So the defect has two halves.
A screen with nothing on it at all, which is the case where the retry is withheld, and a screen whose only control cannot work, which is the case where it is kept.
Both are the same sentence from where the gardener is standing: there is nothing here that changes anything.

## What is built

**Signing out is the floor under every surface the app draws in place of the four destinations.**
There are three of them and `apps/app/src/way-out.ts` is the list: signing in, setting up, and the garden that could not be read.
Two of the three already carried a way on of their own and each now says so in that table rather than by being left out of it, and the third carries the floor.

**Nothing new is drawn.**
The foot is the Account screen's own foot, at the same spacing step, the same inset and inside the same container block, and the control in it is the same `OutlineButton` under the same three words that screen already says: **Sign out**, **Signing you out**, and the ruled card over it where a session refuses.
The control and its three states are one component now, `WayOut` in `apps/app/src/ui/way-out.tsx`, drawn by both surfaces so neither can say something the other does not.
No component, no token and no colour is added, and one sentence is.
The retry on the card says **Trying again...** while the read it started is still in the air, which is the system's own rule that a control mid-act swaps its label for a verb rather than being greyed out.
The design system publishes no working label, so this is the twelfth the product writes and `apps/app/src/ui/working-label-fits.test.ts` is what measures it; the wording is the system's to change if it wants it different.

**What holds the list up is a sweep over it.**
`apps/app/src/a-standing-surface-is-never-a-dead-end.test.tsx` draws every surface on the list and reads what a finger could reach on it.
For setting up it draws the step the flow opens on and no other, so that row is held there rather than along the whole flow, and the routes past it keep whatever their own body draws.

**The retry rule of 2 September 2026 is unchanged.**
The case the database has settled still carries no control that asks the same read again, for exactly the reason that request gives, and the correction is that the absence of that one control was never a reason for the absence of everything else.

## Departure 1: a way off the screen that is not about the failure

The ruled card carries at most one action and the action is about the failure.
This is a second control, outside the card, and it is about the product rather than about the read.

The system publishes no drawing for a surface the app puts in place of itself, which is what all three of these are, so there is no card to follow.
What is followed instead is the nearest thing the system does publish, which is `component-sign-out.html`: the outlined control in a foot, the failure said above it because the control is the retry that failure offers, and 16dp under it measured from whatever the phone reserves for its own navigation.

**What the system is being asked:** whether that is the right drawing for a way out on a surface whose subject is something else, or whether a surface a gardener cannot leave should say so in a shape of its own.

## Departure 2: the ruled card is no longer centred in the whole glass

It centres in whatever the foot leaves, which is the same arrangement the Account screen draws its list in above the same control.
On the tallest phone this moves the card up by the height of the control and its inset.
The foot stands inside the same kind of container block the card does, so the two share a left edge and a width on a narrow glass as well as a wide one: a container is floored and centred below the width its floor and its gutters come to, and a foot outside one would keep a gutter the card has already given up.

**This is recorded rather than asked**, because the alternative is a control the card overlaps.

## The two open questions

### 1. Whether setting up carries the floor as well

It does not today, and the table says why: every step of setting up draws its own controls, and a step that cannot ask what it was opened to ask draws the ruled card in `ui/onboarding.tsx`, which takes its action as a required prop.
So setting up is not the dead end this change closes, and the sweep holds that at the step the flow opens on.

It is still six steps a gardener who signed in as the wrong person has to walk before they can reach the control that ends the session.
**What the system is being asked:** whether the flow should carry a way out of the product as well as a way through itself, and if so where on the frame it stands, given that the frame's own bar carries a way back and a progress track.

### 2. Whether the `not_yet` pair reads as a promise of a wait

`2026-09-02-a-garden-read-that-is-our-fault.md` records the heading and the sentence for this case and calls them the least settled of the four, and it argues that _just now_ is carrying the whole difference from the case below it.
The reading of 13 September is evidence for that argument rather than against it.

The gardener was told the garden could not be opened _just now_ and offered a control saying **Try again**, over a condition that ends when somebody deploys a migration and never because time passed.
The sentence itself is careful and stops short of saying the trouble passes; the heading and the control together do not.

**What the system is being asked:** whether that pair can say the press is worth making without implying the press will start working, over a condition that may need somebody else to act.
Nothing here rewrites either string, because both are the system's.

## What is not settled here, and deliberately

**The classification of that reply is unchanged.**
Every reply the named list takes the control away for is a request that is wrong in this build, and so wrong on every attempt of it.
This one is not of that kind: the request is what the build has always sent, and the column is missing on the server, which a deployment puts there.
That is a press that cannot work until somebody else acts, which the list has no name for, so it is left off it and the press is kept.
`REFUSES_THIS_READ_FOR_GOOD` in `apps/app/src/garden/restore.ts` is that rule and this change does not move it.

**The crash screen is left as it is.**
`2026-09-01-the-app-could-not-start.md` records as Departure 4 that it offers no control on purpose, and that the one real move is closing the app and opening it again, which its own sentence says.
It sits outside the rule above because a recorded departure puts it there, which is Departure 4 of `docs/design-requests/2026-09-01-the-app-could-not-start.md`, and whether that departure is still right is the captain's to reopen rather than this change's.
It is named here so that a reader sweeping for screens with no control finds the reason rather than the absence.

## What is not in scope

Making fewer reads fail, and the deployed database being behind the migrations.
Both belong to the branch that owns them.
This is about what a gardener can do while one of them is true.

## Baselines this makes stale

`garden-out-of-reach` in both palettes, which is the four frozen files counting the readings beside the pictures: the foot and the control in it are new on that screen, and the card above centres in what the foot leaves rather than in the whole glass.
Nothing else moves, and that is read rather than assumed: the frame draws no foot at all where a row names the surface's own way on, so signing in and setting up are drawn as they were, and the Account screen's foot is the drawing it has always been with the control inside it lifted into a component of its own.
No refreeze is taken here: the wave refreezes once on `main`, and `AGENTS.md` carries the standing list.
