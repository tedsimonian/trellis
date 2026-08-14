# Running full screen: what the design system has not drawn

Staged for hand-back to the design project.
Nothing here was written into the design system: firstmate owns every write to it.
Each item names the card it belongs beside, what the app does today, and why.

Raised 14 August 2026, on the captain's decision that the app runs full screen with both system bars hidden and revealed by a swipe.

## What the system draws today

Every screen card draws both bars, in `ds-shared.css`.

```css
.statusbar { height: 34px; ... }
.homebar   { height: 24px; ... }
.tabbar + .homebar { background: var(--bg-raised); }
```

So the system's own picture of a screen is 34dp of clock and battery over it, and 24dp of gesture pill under it, with the app's content between the two.
The captain's decision removes both, and the system has drawn no screen that way.

## 1. Nothing says whether a full-screen app keeps the top strip or reclaims it

**The app keeps it, and this is the one item that needs an answer rather than a note.**

With both bars hidden the top inset is whatever the display cutout reserves, and that is not one number.
A punch-hole phone still reports about 30 to 48dp.
A phone whose camera is under the display, which the captain's own inner screen is, reports nothing at all.
So without a floor the same screen sits against the glass on one handset and a third of an inch down on another, for a reason the gardener cannot see.

The app therefore keeps `.statusbar`'s own 34dp as a floor, in `apps/app/src/ui/screen-edges.ts`, and the phone's own figure stands wherever it is larger.
No figure is invented: it is the strip every screen card is already drawn under.

**What the system needs to settle:** whether that is right.
The argument for reclaiming it is that the captain asked for full screen to get the space back, and 34dp of empty canvas gives none of it back at the top.
The argument for keeping it is that a heading against the physical edge of the glass reads as a defect, and that every screen card is composed against that strip, so removing it re-spaces every screen the system has drawn.
The app took the second because it is the one that changes nothing the system has already decided.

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
