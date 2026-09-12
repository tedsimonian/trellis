# Running full screen: what the design system has not drawn

**A record of what was asked on 14 August 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Staged for hand-back to the design project.
Nothing here was written into the design system: firstmate owns every write to it.
Each item names the card it belongs beside, what the app does today, and why.

Raised 14 August 2026, on the captain's decision that the app runs full screen with both system bars hidden and revealed by a swipe.
Item 1 was answered by the captain on 17 August 2026 and is recorded here rather than removed; items 2 to 4 were notes and needed no answer.

## What the system draws today

Every screen card draws both bars, in `ds-shared.css`.

```css
.statusbar { height: 34px; ... }
.homebar   { height: 24px; ... }
.tabbar + .homebar { background: var(--bg-raised); }
```

So the system's own picture of a screen is 34dp of clock and battery over it, and 24dp of gesture pill under it, with the app's content between the two.
The captain's decision removes both, and the system has drawn no screen that way.

## 1. Who keeps the top strip in a full-screen app

**Answered by the captain on 17 August 2026, and the answer is split by surface: the navigation rail reclaims the strip, and screen content keeps it.**

The captain hit the open half of this on a wide screen that day: "the side bar navigation does not reach all the way to the top. It has an approx 20px gap from the top of the side nav to the top of the screen, make sure it is the full height."

From `layout.bandMediumFrom` the bottom bar stands on its leading edge and becomes a rail.
Chrome on that edge sits beside the strip rather than under it, so a strip kept above the whole app is one the rail cannot get out of, and it stood 34dp down the glass with bare canvas over it.
The rail therefore reaches the top edge of the window, and the bottom edge as it already did.

**The scope of the answer is the rail and nothing else.**
The content region beside it still starts under the strip, every screen below `layout.bandMediumFrom` is unchanged, and no screen the design system has drawn is re-spaced.
Measured in the visual harness at 823 by 707, both palettes: 34px of canvas above the rail before, 0px after, with the content region beside it pixel for pixel identical and the 412dp capture identical whole.

The strip itself did not move; who pays it did.
It was the shell in `apps/app/src/app.tsx`, above the whole app.
It is now the surfaces that owe it: `HeadStrip` in the same file for the sign-in screen and onboarding, which are what the app draws when the four destinations are not on the screen at all, and `sceneStyle` on the tab navigator for the content region.
All three read `useHeadPadding` in `apps/app/src/ui/screen-edges.ts`, so there is still one strip and one floor under it.

**This is not the app disagreeing with a drawn card.**
`screens-at-every-width.html` draws all ten medium and wide specimens with `.statusbar` first and `nav.railnav` below it, so the card does put the rail under the strip.
That card draws a phone with its status bar showing, and the app hides both bars, which is a configuration the design system has never drawn.
That gap is what this item was raised for, and the captain has now closed it for the rail.

**What the system may still want to settle:** whether the content region keeps the strip in that configuration.
The app keeps it, for the reasons below, and nothing about the rail depends on the answer.

### What was recorded here before the answer

**The app keeps it, and this is the one item that needs an answer rather than a note.**

With both bars hidden the top inset is whatever the display cutout reserves, and that is not one number.
A punch-hole phone still reports about 30 to 48dp.
A phone whose camera is under the display, which the captain's own inner screen is, reports nothing at all.
So without a floor the same screen sits against the glass on one handset and a third of an inch down on another, for a reason the gardener cannot see.

The app therefore keeps `.statusbar`'s own 34dp as a floor, in `apps/app/src/ui/screen-edges.ts`, and the phone's own figure stands wherever it is larger.
No figure is invented: it is the strip every screen card is already drawn under.

The argument for reclaiming it is that the captain asked for full screen to get the space back, and 34dp of empty canvas gives none of it back at the top.
The argument for keeping it is that a heading against the physical edge of the glass reads as a defect, and that every screen card is composed against that strip, so removing it re-spaces every screen the system has drawn.
The app took the second because it is the one that changes nothing the system has already decided, and the answer above leaves that standing for screen content.

## 2. The foot needs no floor, and the reason is worth recording

The bottom is not symmetric with the top and should not be made so.

Under the tab bar, the tab bar itself is a band of `bg.raised` that now runs to the bottom edge, which is what the card already draws: `.tabbar + .homebar` paints the pill's strip in the tab bar's own colour, so the two were one band before the pill went.

Everywhere else, each surface keeps its own gap and adds whatever the phone reserved, which is `useFootPadding` in the same module.
Those gaps are 16 and 24dp, so with the bars hidden a sheet still ends 16dp clear of the glass and a pushed screen 24dp, which is the same order as the 24dp pill they replaced.

**No answer needed.** Recorded so the asymmetry is not read later as an oversight.

## 3. The reveal behaviour is settled, and not by anything the app asked for

Recorded because it was an open question and reading the platform closed it.

`setBehaviorAsync` and its whole family were deprecated to no-ops in SDK 55, so the behaviour cannot be configured through Expo at all.
It did not need to be.
React Native's own `Window.statusBarHide` sets `systemBarsBehavior` to `BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE` whenever edge-to-edge is on, which on SDK 36 is always, and `expo-navigation-bar`'s `Window.setNavigationBarHidden` sets the same thing unconditionally.

That is sticky immersive: a swipe brings the bars back over the content and they go again on their own, which is what the captain described.
Read off both sources rather than inferred, and worth re-reading on an SDK bump, because neither public API states it.

## 4. Every screen still carries its own way back, which was the condition

Hiding the navigation bar takes the system's back control away, and the captain's phone is on three-button navigation, so those buttons were the only visible one.
The condition the decision was recorded with is that every screen offers its own.

Checked, and every one does: the tab bar, the back control in each pushed screen's own bar, the chevron on the onboarding frame, and the scrim over both sheets.
All four are drawn by this product and none of them was ever the system's.
