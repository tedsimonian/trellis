# Deleting an account takes the sign-in too

**A record of what was asked on 25 August 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Recorded 25 August 2026, while making the confirmation screen's own promise true.
Amended 3 September 2026, when the captain took the retry off it.

The captain settled the whole shape on 25 August 2026: when a gardener deletes their account after confirming it, everything of theirs leaves the product database and there is no way to restore it afterwards, and the sign-in identity goes with it.

`component-confirm-destructive.html` already draws the screen, and `ACCOUNT_CLOSING` already promises "There is no way to undo this and no way for me to get any of it back."
That promise was not true.
`purge_profile` deletes the `profiles` row and everything under it, and nothing in this repository could delete the Supabase auth user, so a gardener who deleted their account could sign straight back in on the same identity and get a fresh empty profile.
The identity is deleted through `apps/engine` now, which is where the credential that can do it belongs.

This file is what that left open for the design system.
The screen is unchanged in shape: one surface, four callers, the same two controls, the same ruled block.
What is new is a **second thing to say**, and the card publishes one.

## The card publishes one failure and there are two states

`component-states.html` gives this product one failure card, and `component-confirm-destructive.html` gives this screen one thing to say when a write does not land:

- Heading: `I could not delete that`
- Body: `{The back beds} is still here, exactly as it was. Try again when you have signal.`

**That is the one screen in the product where a failure is good news**, and the sentence is written to say so.
It stays exactly as it is and it still covers three of the four callers and most of the fourth.

Deleting an account is two writes rather than one, and they cannot be one: the account is purged with the gardener's own credential through a `SECURITY DEFINER` function, and the identity is deleted with a credential the app is not allowed to hold.
So there is a real state between them, and it is the opposite of good news.
The garden has gone, none of it comes back, and the sign-in is still standing.

Saying `I could not delete that` there would be the screen contradicting itself, because something very much was deleted.
Saying `Your account is still here, exactly as it was` would be the screen telling the gardener something false about their own garden.

## The retry that went, on 3 September 2026

Until that day the state above was drawn as a second failure card on the confirmation screen, with the act control under it as the retry, and the body ended `so press again to finish it`.

**The captain met the one build on which that press could never work.**
The identity call goes to `EXPO_PUBLIC_ENGINE_URL`, which is optional, and that address first reached the build environments on 3 September 2026, so an app installed before it carries none: the call answers without a request ever leaving the phone, and it answers the same way however many times it is pressed.
The captain's own words were that it "fails and says you cannot delete the sign-in account And it says try again, but that also fails".

**The retry was the wrong shape whichever build it ran on.**
By the time this state exists the purge has landed, so `Keep my account` names an account that no longer exists, and a second press asks the engine with a session belonging to nobody.
A control that cannot work is worse on this screen than on any other, because the gardener has just been told their garden has gone and the one thing offered to them is a press that leads nowhere.

So the act finishes rather than stopping, and what is still standing is a fact rather than an offer.
That is `sign-out.ts`'s own line drawn one act along: a failure is something the gardener can put right, and it carries the control that puts it right; a note is something they cannot, and it carries none.

**One failure is left on this screen and it is the card's own.**
A purge that was refused writes nothing at all, so everything the gardener had is exactly as it was, which is the one state a retry is honest about.
That is the sentence the card already publishes, unchanged.

## The sentence that is said instead, and where it is said

It is `SIGN_IN_STAYED` in `apps/app/src/removal/copy.ts`, marked as an extension where it is made and gated by `apps/app/src/removal/copy.test.ts` against the voice rules and `renderRule.cardBodyMaxChars`.
It is a proposal rather than settled copy.

- `Everything in your account has gone and none of it comes back. Your sign-in is still here, and I could not take it away.`

120 characters against the cap at 140, in two sentences.
It says what went first, because a gardener who reads only the first clause has still been told the truth; it says the going is final, which is `ACCOUNT_CLOSING`'s own promise restated at the one moment it matters; and it says what is left last, with nothing asked of the gardener.

It supersedes the pair of 25 August 2026, which were a heading reading `I could not delete your sign-in` and a body ending `so press again to finish it`.
The heading went with the card: by the time this is read the confirmation screen has been replaced, so there is no card to head.

**It is said on the sign-in screen, on the band.**
`apps/app/src/sign-in/landing-note.ts` carries it there, which is the same carrier a sign-out that could not forget the cached Google account already uses, and the band draws it in place of the provider line.
That surface is the right one because it is the first thing the gardener sees after the act, and because it is the only surface still standing: the account screen and the confirmation over it both go with the session.

## The band on a screen the card gives no band

`screens-sign-in.html` draws the band on the returning variant alone, and a gardener who has just deleted their account is not returning: the session has gone, the cached Google account has gone, and `hasSignedInBefore` answers by asking Play Services, which no longer has an account to name.

So the app draws the band wherever a landing note exists, on either variant, and the first-run variant carrying one is a drawing the card does not publish.
`apps/app/src/screens/sign-in-screen.tsx` is where that widening is made, and it is one condition rather than a new component: the band, its hue and its mark are the ones the card already draws.

## What the system is being asked to settle

1. **Whether a landing note belongs on the sign-in screen at all**, and whether the band is the right place for it, given the card gives that band to the returning variant alone.
2. **The sentence above**, or a better one.
3. **Whether the confirmation screen may carry two things to say**, now that the second of them has moved off it. The app has taken the reading that it may not: one screen, one failure, and anything the gardener cannot act on travels to the screen they land on.
4. **Whether the sign-in is the word.** _Sign-in_ is the word the product uses on the screen a gardener arrives on, and it is not a word the confirmation card uses anywhere. The alternative is naming Google, and that is refused here: the identity is Google's today and the account is the product's, and a sentence naming the provider would have to be rewritten the day a second one is added.

## One thing that is not a design question and is written down here anyway

An engine failure a second press really would have cleared now leaves a sign-in identity standing with no profile behind it.
No gardener-facing path reaches it: the account is gone, so signing in on that identity mints a fresh empty profile rather than finding anything, and nothing in the app can ask for the identity again.
Sweeping such an identity is the engine's, beside the credential that can already delete one.

That is a product decision rather than a drawing, and it is the captain's.
Nothing here guesses at it.
