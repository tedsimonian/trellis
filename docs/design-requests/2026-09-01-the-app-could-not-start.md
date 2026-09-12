# The app could not start

**A record of what was asked on 1 September 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Recorded 1 September 2026, while building the captain's instruction that a launch which goes wrong has to say so.

The build on the captain's handset crashes on launch and says nothing at all.
There is no screen, nothing a maintainer can read without a cable, and no way to tell an environment fault from a native one, so diagnosing it meant reading the shipped APK by hand.
The product now draws a screen instead, and this is every part of it the design system does not publish.

## The design system draws no screen for this at all

`component-states.html` is the nearest card and it is a different thing.
`FailureCard` is a failure the app has to say **while it is running**: a ruled card in the flow of a working screen, with the agent's heading, the reason under it and at most one action, sitting above the control that failed because that control is the retry.
This is the app failing to run.
There is no screen for it to sit in, no control it stands above, and no retry to offer, because the only thing left to try is closing the app and opening it again.

So the screen is built out of what the system does publish, and every departure from that is named below rather than made quietly.

## What is reused unchanged

Worth saying first, because it is most of the screen.

- The ruled card is `.card.ruled.late` restated from tokens, as `RuledCard` in `apps/app/src/ui/statements.tsx` draws it today: the late hue's own surface, boundary and ink at `radius.sm` with no shadow, and `border.heavy` down the leading edge in `status.late.base`.
  It stood on `bg.raised` behind a hairline at `radius.md` until 11 September 2026, when the captain asked that a failure stop reading as a card; `2026-09-11-a-message-that-is-not-a-card.md` beside this one owns that shape, and a restatement keeping the old box would be this one screen going on saying a failure looks like a job.
- Every colour is a role through `color()`, every gap and inset a spacing step, every text step a step of the published scale.
- The build block reuses `THIS_BUILD`, `buildLine` and `commitLine` from `apps/app/src/you/copy.ts` word for word.
  That was the block the Account screen drew too until 3 September 2026, when the captain asked that screen for the app's own version instead; the two surfaces state different figures about one build on purpose now, and `2026-09-03-what-the-account-screen-states.md` beside this one is where that is settled.
  The three strings stay where they are, so this screen still says the version code and the commit a maintainer holding a stack trace needs.

## Departure 1: it reads the platform's palette, not `ThemeProvider`

`apps/app/src/theme.tsx` is a React provider that reads stored state, watches the light sensor and runs a cross fade.
One of the things this screen exists to survive is a provider throwing while it mounts, so it cannot stand inside one, and it cannot start one of its own either: a theme decided by a sensor read is a theme that can fail to be decided.

It reads `useColorScheme()` instead, which is the platform's own answer and cannot fail, and it draws the palette that answer names.

**What is lost:** the gardener's explicit Light or Dark choice, and the ambient rule that forces the light palette in bright light.
A gardener who has set the app to Dark on a phone set to Light meets this screen in Light.
That is accepted: it is one screen, seen once, and drawing the wrong palette is a great deal better than drawing nothing.

## Departure 2: text steps only, never a display step

Every display step in `foundations-type.html` names the bundled serif, and the serif is a file this app registers at launch.
`BundledFontGate` throws where a face will not load, and that throw is exactly one of the things this screen has to be able to draw.
A heading in the serif would be a crash screen that cannot draw itself.

So the heading is `titleMedium` and everything under it is a text step.
`titleMedium`'s own `usage` string is what chose it over `titleLarge`: it names a heading inside something else, and this heading is inside the ruled card rather than being the whole screen's answer.

**What the system is being asked for:** whether a narrative heading may fall back to the text family when the display family is unavailable, and whether that is a rule for this one screen or a property of the scale.

## Departure 3: a flat head strip and a spacing-step foot, not the safe-area insets

Every other surface reserves the top strip through `useHeadPadding` in `ui/screen-edges.ts`, which reads `react-native-safe-area-context`.
That is a provider, and this screen sits outside every provider by design.

It uses `STATUS_BAR_STRIP` directly, which is the `.statusbar` figure the design system's own screen drawings carry, and pays a spacing step at the foot rather than the phone's own bottom inset.
That constant moved into `apps/app/src/ui/status-strip.ts` so both readers take it from one place rather than one of them copying the number.

**What is lost:** a notch or a gesture bar that is deeper than the drawn strip crowds the content slightly.
The whole screen scrolls, so nothing is unreachable.

## Departure 4: it says nothing about what happens next, because nothing does

Every failure the system draws offers an action.
This one offers none, and it must not: there is no retry that could work from inside a process that has already failed to start, and a control that does nothing is worse than no control.

The sentence carries the one real move instead, which is closing the app and opening it again.

## The five strings

All five are written locally, in the product's own voice, and are proposals rather than settled copy.
They live in `apps/app/src/crash/copy.ts`, which is in the gardener-prose gate in `eslint.config.mjs`, so they are held to the folk-measure and hardcoded-unit vocabularies and to the three words `voice-rules.html` bans.

### 1. The heading

- `I could not start`

First person and a plain statement, in the shape `day/copy.ts` already states a failure in.
Not _crashed_, not _failed_, not _error_.

### 2. What it means, and the one thing to try

- `Nothing in your garden has been lost. Closing this and opening it again is worth trying. What is below is for whoever looks after the app.`

Three sentences doing three jobs.

The first is the one a gardener actually needs, and it is true as a property rather than as reassurance: a garden lives on the account and in the device store, and a launch that never completed has written to neither.

The second is the only real move.
It is worded as worth trying rather than as an instruction, because a fault in the build itself will do the same thing again and promising otherwise would be a lie the second launch exposes.

The third is the one that needs the system's judgement.
This is the only screen in the product where a gardener and a maintainer read the same surface, and the raw message under it is not written in product voice and cannot be: a reason rewritten into the gardener's words is a reason nobody can act on.
So the screen says plainly who the lower half is for rather than leaving somebody to wonder whether they are meant to understand it.

### 3 and 4. The two legends

- `What stopped it`
- `Where it stopped`

Both are `labelSmall`, in the shape the design system's own legends take.
They are the plainest words for a message and a stack, and they avoid naming either, because _stack trace_ is a term for one of the two audiences and this screen serves both.

### 5. Where there is no stack

- `Nothing was recorded about where it stopped.`

Only an `Error` carries a stack, and a module that throws a string carries none.
That is an ordinary answer rather than a second failure, so the block says so.
An empty block reads as a screen that did not finish drawing, which on this screen of all screens would be the worst thing it could say.

## What the screen must never do, which is not a design question but is worth recording here

Nothing leaves the handset.
No network call, no crash reporter, no analytics event, not now and not behind a flag.
The stack still goes to `apps/app/src/log.ts`, so `adb logcat` reads it exactly as before, and everything on the screen is selectable so the captain can copy it out by hand.

That is the captain's instruction of 1 September 2026 and it is why the screen carries no _send this_ control for the system to draw.
