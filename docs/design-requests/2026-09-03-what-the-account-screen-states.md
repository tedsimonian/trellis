# What the Account screen states

**A record of what was asked on 3 September 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Recorded 3 September 2026, building the captain's three Account-screen instructions from the playtest of the same day.

**The screen became a list of rows on 6 September 2026, and every block below is a block the app no longer draws.**
`docs/design-requests/2026-09-06-settings-that-read-like-settings.md` is the record of that shape and of what the system is asked to settle about it.
What follows is kept as it was recorded, because it says which figures the screen states and why each of them is there, and none of that moved: the address, who the gardener signed in with, the version and the credit are all still stated, as `Email`, `Signed in with`, `Version` and `Weather data`.
Read a sentence below saying `block` as saying `row`.

`component-sign-out.html` is the card for this screen and it settles the control, its states and the sentence beside it rather than the screen.
It says in as many words that whatever else the Account screen grows is its own piece of work.
Three of the things it grew are changing at once, so this is every part of that the design system does not publish.

## The block that named the build now states a version

The captain's own words: "The your build should be your version and just show the version of the build Instead of build 47 or build whatever number".

The block drew a legend reading `This build`, a figure reading `Build 47`, and a sentence under it reading `From commit 88f28ab`.
It now draws a legend reading `This version` and a figure reading the app's own version string, with nothing under it.

The reasoning is whose question each figure answers.
A version code is the ordinal expo.dev files a build under and a commit is a machine's name for a tree, so both answer a maintainer looking at a build list.
A version is the one figure a gardener can read off the screen and say back over the phone, which is the whole job the block was built for.

Neither figure is written down in the app, before or after.
The version is `app.config.ts`'s own `version`, read back off the installed binary through `expo-application`'s `nativeApplicationVersion`, and off the manifest through `expo-constants` where there is no installed binary to ask.

**What the system is being asked to settle.**

- Whether the block on this screen states a version, an ordinal, or both, and under which legend.
- Whether the third line of the block is dropped for this caller or the block itself becomes two lines rather than three. The app has taken the first reading: `Fact` on the Account screen now draws its sentence only where a caller supplies one, and the address block above it still draws all three.
- The wording of `This version`, and of `no version on this copy`, which is what the block states where nothing names one at all. Both are local extensions in `apps/app/src/build-copy.ts`, marked as extensions where they are written.

**What is unchanged.**
The block is the same legend, figure and sentence shape the card draws around the address, at the same steps: `label` in `text.muted` over `titleMedium` in `text.primary`.
No new component, no new token, and no new colour.

**The crash screen is deliberately not changed.**
`apps/app/src/crash/crash-screen.tsx` still names the version code and the commit, out of `you/copy.ts`, because that surface is read by a maintainer holding a stack trace and the commit is exactly what such a reader needs.
So the two surfaces now say different things about the same build, on purpose, and `docs/design-requests/2026-09-01-the-app-could-not-start.md` records that screen's own reuse of the old wording.

## The row that opened the notices is gone

The captain's own words: "There's a bunch of useless information in there such as notices completely remove that we do not need to do that".

The screen drew a row reading `Third-party notices`, one press from a generated list of every package in the app's dependency tree, both bundled faces with the whole Open Font Licence, Google's mark and Open-Meteo.
The row, the screen behind it, its route and the generator that wrote it are all gone.

`component-sign-out.html` leaves this screen open to growing and the notices were the first thing it grew, so the card itself draws no row for them and nothing on it is falsified by their going.
What changes against the card is the shape of the screen: it drew one block, one row and a foot, and it now draws three blocks, one row and the same foot.

**What the system is being asked to settle.**

- Whether anything replaces the way in to a licence list, and where. Nothing does today, and `docs/licensing.md` records which obligation that leaves open.
- Whether a screen of three stated blocks in a run wants anything between them, since the card draws one block and never three.

## The screen states a credit under the version

Open-Meteo's numbers are published under CC BY 4.0, and the licence asks for the credit wherever they are shown.
The notices screen was the only surface in the app that named those terms, so taking it out took the credit with it, and one stated block here is the smallest thing that keeps the obligation met.

It draws a legend reading `Weather data`, a figure reading `Open-Meteo`, and a sentence under it reading `open-meteo.com, under CC BY 4.0`.
It is the third block on the screen and it stands under the version, because it is a property of the same copy: this build's weather comes from one place and says so.

**It is a stated block rather than a row**, because a row is a way through and there is nothing behind this one.
That is the system's own rule that a mark promising a destination is drawn only where the destination exists, rather than a decision taken here.

**What the system is being asked to settle.**

- Whether a data credit belongs on the Account screen at all. The alternative raised here was the city screen, which named Open-Meteo in the provenance sentence under its figures and named no licence, and that screen went on 6 September 2026, so the Account screen is now the only surface in the product that names Open-Meteo at all.
- The wording of all three lines. They are local extensions in `apps/app/src/attribution-copy.ts`, marked as extensions where they are written.
- Whether the credit reads as one of this copy's own facts, standing in the same block shape as the address and the version, or wants a shape of its own.
