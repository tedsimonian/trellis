# Deleting an account takes the sign-in too

Recorded 25 August 2026, while making the confirmation screen's own promise true.

The captain settled the whole shape the same day: when a gardener deletes their account after confirming it, everything of theirs leaves the product database and there is no way to restore it afterwards, and the sign-in identity goes with it.

`component-confirm-destructive.html` already draws the screen, and `ACCOUNT_CLOSING` already promises "There is no way to undo this and no way for me to get any of it back."
That promise was not true.
`purge_profile` deletes the `profiles` row and everything under it, and nothing in this repository could delete the Supabase auth user, so a gardener who deleted their account could sign straight back in on the same identity and get a fresh empty profile.
The identity is now deleted through `apps/engine`, which is where the credential that can do it belongs.

This file is what that left open for the design system.
The screen is unchanged in shape: one surface, four callers, the same two controls, the same ruled block.
What is new is a **second failure**, and the card publishes one.

## The card publishes one failure and there are two

`component-states.html` gives this product one failure card, and `component-confirm-destructive.html` gives this screen one thing to say when a write does not land:

- Heading: `I could not delete that`
- Body: `{The back beds} is still here, exactly as it was. Try again when you have signal.`

**That is the one screen in the product where a failure is good news**, and the sentence is written to say so.
It stays exactly as it is and it still covers three of the four callers and most of the fourth.

Deleting an account is now two writes rather than one, and they cannot be one: the account is purged with the gardener's own credential through a `SECURITY DEFINER` function, and the identity is deleted with a credential the app is not allowed to hold.
So there is a real state between them, and it is the opposite of good news.
The garden has gone, none of it comes back, and the sign-in is still standing.

Saying `I could not delete that` there would be the screen contradicting itself, because something very much was deleted.
Saying `Your account is still here, exactly as it was` would be the screen telling the gardener something false about their own garden.

## The two sentences, written locally and proposed here

Both are in `apps/app/src/removal/copy.ts`, marked as extensions where they are made, and gated by `apps/app/src/removal/copy.test.ts` against the voice rules and `renderRule.cardBodyMaxChars`.
They are proposals rather than settled copy.

### The heading

- `I could not delete your sign-in`

Thirty-one characters.
It names the half that is left rather than the act that failed, because the half that is left is the half the gardener can still do something about.

### The body

- `Everything in your account has gone and none of it comes back. Your sign-in is still here, so press again to finish it.`

119 characters against the cap at 140, in two sentences of twelve and eleven words.

Three things it has to do, in this order.
It says what went, because a gardener who reads only the first clause has still been told the truth.
It says the going is final, which is `ACCOUNT_CLOSING`'s own promise restated at the one moment it matters.
And it offers the press, last, because an offer read before the loss would be the screen minimising it.

**The offer is honest and that is a property rather than a hope.**
`purge_profile` deletes a row that has already gone without complaining, `current_profile_id()` reads the session's own token rather than a table, and the engine refuses to take an identity while a profile still stands.
So pressing the act again purges nothing, asks for the sign-in a second time, and finishes.
Nothing about the second press is a special case in the app.

### What it is drawn on

`FailureCard` in `apps/app/src/ui/statements.tsx`, unchanged, in the rust of a failure, above the control that is the retry.
It carries no action of its own, because the act control under it is already the retry, which is the rule the daily message screen's own failure keeps.
No code reaches the surface; the reason goes to `apps/app/src/log.ts`.

## What the system is being asked to settle

1. **Whether the confirmation screen may carry two failures at all**, or whether the second belongs somewhere else entirely.
2. **The two strings above**, or better ones.
3. **Whether the heading should name the sign-in.** _Sign-in_ is the word the product uses on the screen a gardener arrives on, and it is not a word the confirmation card uses anywhere. The alternative is naming Google, and that is refused here: the identity is Google's today and the account is the product's, and a sentence naming the provider would have to be rewritten the day a second one is added.

## One thing that is not a design question and is written down here anyway

A gardener whose deletion stops at the sign-in has an account that has really gone.
If they close the app rather than pressing again, nothing anywhere retries it: the outbox in `apps/app/src/record/` carries answers about tasks and not this.
The next time they open the app they are still signed in, the garden read comes back empty, and setting up is what they meet.
Pressing delete again from there is possible and is the only route.

That is a product decision rather than a drawing, and it is the captain's.
Nothing here guesses at it.
