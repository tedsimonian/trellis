# Two captures of one commit, measured

29 August 2026.

The picture harness did not always answer with the same file twice.
Two runs of `pnpm shots` over one commit, on surfaces whose render path that commit does not touch, disagreed about six of them, and the set they disagreed about was not the same set from one run to the next.
That is a fault in the instrument rather than in the app, because an instrument that cannot repeat itself cannot say whether anything has changed.

This is the measurement behind it, the fix, and what is left.

## What was measured before the fix

`garden-index-foot` is the surface the fault is easiest to see on, because its eight index rows each carry a drawn thumbnail in a box with a 10px radius and `overflow: hidden`, so every row has a rounded clip for an edge to land on.

| How it was reached                     | What came back                          |
| -------------------------------------- | --------------------------------------- |
| Reached in dark and photographed there | one file, six times out of six          |
| Reached in light, switched to dark     | a second file, seven times out of nine  |
| Reversed palette order, dark first     | the dark picture joins the six          |
| Reversed palette order, light second   | a third file nothing else ever produced |

The two files differ at 47 pixels of 334 544, every one of them at x 20 or x 21, and none by more than 3 of 255.
Those two columns are the antialiased left edge of each row's thumbnail.
Under the reversed order the difference is 66 pixels in the same two columns, which is the fault moving with the palette order rather than going away.

## Why it is the instrument and not the app

The browser route photographs a surface in both palettes from one visit, so the first picture is taken off a page the browser has just painted and the second off that same page repainted in the other palette.
Every check the harness can put to the two pages agrees:

- the words read off the page, byte for byte,
- the router's own title,
- the geometry claim,
- the scroll offsets,
- every computed style, read back to four decimals,
- `document.getAnimations()`, which is 0 in both,
- the theme cross fade overlay, at `opacity: 0` with no animation left on it in both.

Four screenshots of either page, untouched, come back byte for byte identical, so the shutter itself is steady.
Resizing the viewport for real before the shutter, rather than to the size it already had, does not close it.
What differs is what the browser painted a moment earlier: it repaints by keeping the tiles it already has and painting the difference into them, and a handful of antialiased edge pixels carry over.

## The fix

`tools/visual-harness/src/repaint.ts`, called once per picture from `shutter` in `app-web.ts`, between the scroll and the wait that follows it.

The page is hidden and shown again with a forced layout read either side, then two frames are waited for.
`visibility` is the one property that changes what is on the screen and nothing about the layout, and the layout is read back either side of the toggle so the browser cannot fold the pair into no change at all.

The hide and the show are in one task.
Letting the browser paint a hidden frame and then showing the page again lets it restore what it had rather than paint from nothing: that variant put `garden-index-foot` back to a picture that depends on the palette order, in both palettes.
Repeating the synchronous pair twice changes nothing, so it is done once.
It costs 2 to 17 ms of the roughly 4 seconds a picture already takes, and the trace line reports the figure.

## What was measured after it

The five surfaces the fault was reported on, captured seven times from one commit.
Six of those runs photographed the five surfaces alone; the seventh was the whole-catalogue run below, so it reached them through a different sequence of visits.

| Picture                    | Distinct files across 7 runs |
| -------------------------- | ---------------------------- |
| `daily-message.light`      | 1                            |
| `daily-message.dark`       | 1                            |
| `garden-index.light`       | 1                            |
| `garden-index.dark`        | 1                            |
| `garden-index-foot.light`  | 1                            |
| `garden-index-foot.dark`   | 1                            |
| `garden-purpose.light`     | 1                            |
| `garden-purpose.dark`      | 1                            |
| `onboarding-purpose.light` | 1                            |
| `onboarding-purpose.dark`  | 1                            |

The whole catalogue then ran once against the frozen pictures: **142 pairs judged, 142 of them matching, nothing drifted.**

## What the fix moves in the frozen pictures

113 of the 142 fresh captures are byte for byte identical to the picture frozen beside them.
The 29 that are not fall into three groups, and only one of them is this fix.

**The carried raster, frozen in.** 23 pictures, each differing on an antialiased curve or a card edge.
Every one is at x 20 or 21, or on the two outer columns of a card, or on a rounded corner.
The largest is `onboarding-growing.dark` at 132 pixels of 334 544; the deepest is `signin-working.light` at a channel delta of 65, and all 22 of its pixels sit on the rounded corners of one control.
The frozen picture holds the carried state and the fresh capture holds the correct one.
Every one of the 23 scores shape 1.000, colour 1.000 and 0 per cent of cells, so the comparison already calls them matching.

**The diary skeleton.** 2 pictures, `diary-loading` in both palettes, at up to 27 756 pixels of 334 544 and a worst channel delta of 6, all of it inside y 147 to 314.
That is a separate residue and it is described below.

**A real app change against a stale frozen picture.** 4 pictures, `garden-purpose` and `onboarding-purpose` in both palettes, at 144 to 148 pixels and a worst channel delta of 209 to 234, with a tick mark at x 217 to 232 where the frozen picture has it at x 354 to 369.
That is `ChoiceButton` in `apps/app/src/ui/controls.tsx` as `e33a773` reworked it, against pictures last frozen in `ec62341`.
It reads the same before and after this fix, at shape 0.998 both times, so it is not the instrument.

**Nothing was re-baselined**, and the reason is the third group.
`pnpm shots baseline` refreezes everything or nothing, so a refresh taken to settle the first group would silently absorb the third, which is the one difference in the catalogue that is telling the truth about a change to the app.
The first group costs nothing while it stands: the comparison scores every one of the 23 at 1.000 and 1.000.

## What is left

**`onboarding-purpose` still depends on the palette order.**
Reversing `THEMES` in `device.ts` gives a different file, at 4 pixels of 334 544, one on the leading edge of each of the four choice controls, at y 368, 432, 496 and 560 and all at x 20, none by more than 6 of 255.
It is stable six runs out of six in the order the harness actually uses, and `THEMES` is fixed at light then dark, so nothing a run does reaches it.
It is not chased further because the only lever that closes it is the frame-separated repaint above, which reopens a larger difference on `garden-index-foot`.

**`diary-loading` does not reproduce at all, and the app is why.**
Three captures at one commit gave six distinct files, differing by up to 27 756 pixels of 334 544 at a worst channel delta of 6, always inside y 147 to 314, which is the skeleton block.
`Skeleton` in `apps/app/src/ui/skeleton.tsx` is an endless opacity pulse driven by a React Native `Animated.Value`, so it has no end state to settle at, it is not a Web Animation and `document.getAnimations()` cannot see it, and `movementAllowedOn` in `app-web.ts` already declares this the one surface where the shutter may open on a page that is still moving.
The shutter therefore catches the pulse at whatever phase it is at.

Two things follow, and neither is done here.
Nothing instrument-side can pin a JavaScript-driven animation without changing what is drawn, so this cannot be answered the way the carried raster was.
The harness's own idiom does hold an answer: `use-reduced-motion.ts` already decides whether the pulse runs at all, and a `*.harness.ts` stand-in beside `use-clock.harness.ts` and `use-theme.harness.ts` would pin it without touching a shipped surface.
That would change what those two pictures show, so it needs a refreeze of exactly two files, which `pnpm shots baseline` cannot give on its own while the third group above is outstanding.
It is written down rather than built for that reason.
