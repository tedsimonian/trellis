# The garden family, re-judged over the whole picture

18 August 2026.
The run behind the divergence register's note that four garden entries were removed.

## What this settles

Pull request 145 excused `garden-index`, `garden-space`, `garden-allotment` and `garden-allotment-quiets` over everything between the status strip and the tab bar, which is 85 per cent of each picture.
Its stated ground was that the app carries three curated crops where the prototype's garden names thirteen.

That ground expired on 12 August 2026.
`apps/app/src/generated/crop-catalogue.ts` was added that day by pull request 61, it holds every curated record, and `apps/app/src/garden/use-restore.ts` hands the app whichever of them the gardener's own garden plants.
So the fixture could have planted the prototype's crops for six days before the exemption was written on the ground that it could not.

The fixture now plants them.
The four entries are gone and the four pairs are judged whole again.

## The instrument was changed first, and both sides were re-photographed

**Chrome was antialiasing the two sides differently, so no colour figure in this comparison was evidence about colour.**
Chrome picks text antialiasing per page: the prototype is a plain document and gets LCD subpixel rendering, and the app is composited by `react-native-web` and gets greyscale.
Every glyph edge on the two sides was therefore coloured differently before either side had drawn anything wrong.
Measured elsewhere on 2026-08-18 by photographing the prototype against itself, same page and same browser: that pair scored colour 0.727 where it can only be 1.000.

`tools/visual-harness/src/chrome.ts` now starts the browser with `--disable-lcd-text`, through the `CHROME_DEVTOOLS_AXI_CHROME_ARGS` variable `runOnce` already forwards.

**The checked-in prototype baseline had to be re-photographed with it, and this change does that.**
`compare --capture app` re-takes the app side only and reads the prototype side from `tools/visual-harness/baseline`, which was photographed with subpixel text on.
Measured here: with the flag on the app side alone, `garden.light` scored colour 0.922 where the same pair scores 1.000 once both sides carry the flag.
So the one-line change on its own makes the colour term worse rather than better, and the two have to move together.
`pnpm shots baseline` rewrote 36 of the 38 paired prototype pictures; every one of them got smaller, which is what dropping the colour fringing off a glyph edge does to a PNG.

**What it changed, measured on this run.**
Shape moved by at most 0.002 on any garden pair.
The clean demonstration is the part of these pictures that is the same on both sides: the two `garden` pairs are judged only over the status strip and the tab bar, and they went from shape 0.999 and colour 1.000 to **1.000 and 1.000, with the difference map reading `nowhere`**.
The residual disagreement over identical chrome was entirely antialiasing.

Every figure below is taken with the flag on and against the refreshed baseline, on all three columns.

## The figures, all ten garden pairs

Captured with `pnpm shots compare --capture app`, output directory emptied first, at 412 by 812 in both palettes.
The floors are shape 0.86 and colour 0.90, from `tools/visual-harness/src/thresholds.ts`.

Three columns, because two of them are needed to say what moved.
**Before** is the repository as pull request 145 left it: the old fixture with the exemption in force.
**Control** is the old fixture with the exemption removed and nothing else changed.
**After** is the corrected fixture with the exemption removed.
Nothing in the app moved between any two of the three.

| Pair                            | Before, judged 15% | Control, judged 100% | After, judged 100% |
| ------------------------------- | ------------------ | -------------------- | ------------------ |
| `garden-index` light            | 1.000 / 1.000      | 0.699 / 0.943        | **0.693 / 0.952**  |
| `garden-index` dark             | 1.000 / 1.000      | 0.665 / 0.976        | **0.660 / 0.978**  |
| `garden-space` light            | 1.000 / 0.999      | 0.696 / 0.501        | **0.698 / 0.508**  |
| `garden-space` dark             | 0.999 / 0.999      | 0.634 / 0.785        | **0.636 / 0.789**  |
| `garden-allotment` light        | 0.999 / 0.996      | 0.666 / 0.630        | **0.662 / 0.616**  |
| `garden-allotment` dark         | 0.998 / 1.000      | 0.624 / 0.795        | **0.620 / 0.780**  |
| `garden-allotment-quiets` light | 0.993 / 0.997      | 0.660 / 0.631        | **0.656 / 0.617**  |
| `garden-allotment-quiets` dark  | 0.991 / 1.000      | 0.617 / 0.805        | **0.614 / 0.789**  |
| `garden` light                  | 1.000 / 1.000      | 1.000 / 1.000        | 1.000 / 1.000      |
| `garden` dark                   | 1.000 / 1.000      | 1.000 / 1.000        | 1.000 / 1.000      |

Shape first, colour second.
`garden` is unchanged in all three columns: its own entry is about the seeded garden holding one space, which is still true, so it is still judged over the 15 per cent the two strips take.

**Eight pairs now fail shape and six of the eight fail colour.**
`garden-index` is the only one that passes colour, at 0.952 and 0.978.

**The correction moved the measure by less than a hundredth.**
Shape moved by at most 0.006 between control and after, and downward on six of the eight.
That is the finding worth keeping: what those four pairs were failing on was never the crops.
The old exemption's sentence was true about the fixture and false about the shortfall, and the exemption was 85 per cent of the picture wide either way.

## What the corrected fixture draws

Every claim below is off the pictures in the run, and each is checkable against the prototype's own markup in `Trellis App.dc.html`.

- **Back beds** now holds two lettuce seedlings in bed one, one sown radish in bed two and two tomato seedlings in the porch pots, which is the scene `garden-plot.html` draws and the five plants its carousel counts.
  The app's chip row reads `Lettuce 2` and `Radish sown`, word for word the prototype's first two chips.
- **The allotment's three asking containers** now hold two growing lettuce in bed four, two radish seedlings in bed seven and four sown squash across the cold frame, which is the prototype's two rosettes, two seedlings and four sown marks.
- **The index** now names the crops the prototype names on five of its eight rows.
- **Seven of the prototype's crops are still uncurated** and each is stood in for by the curated crop of the nearest silhouette, named in a comment beside it: onions, asparagus and leeks by spring onion, potatoes by carrot, strawberries by spinach, rhubarb by chard, and chillies by sweet pepper.
  Six are on quiet allotment containers, where the app draws no crop name at all and the prototype draws a flat container icon with no plants in it, so the substitution is close to invisible.
  The seventh is the greenhouse row of the index, which now reads `6 pots · sweet pepper` where the prototype reads `6 pots · peppers, chillies`.

That last one is the whole of what is left of the exemption's stated ground: one crop, on one row, of one surface.
One word on one row is not a region worth blanking a screen for, and a band wide enough to cover that row on both sides would cover the row under it as well, so no narrowed entry was written.
It is recorded here instead, which is where a difference nobody has decided about belongs.

## What each pair now fails on

Nothing below was fixed in this change, by instruction.
Three of them are already sitting with the captain as open questions and are named as such.

### `garden-space`, shape 0.698 light and 0.636 dark

| What differs                                                                                         | Whose it is                                                                                                                                                                                                    |
| ---------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The meta line wraps to two lines and pushes everything under it about 45 rows down                   | The design card. `garden-plot.html` draws no back control on this screen, so its own line has 372dp of room where the app has 261dp. Recorded in `docs/design-requests/2026-08-15-what-the-back-beds-hold.md`. |
| `7 h sun` against the card's `6 h sun`                                                               | The fixture. `sun_hours_estimate` is 7 in `garden.test-helper.ts` and no space overrides it.                                                                                                                   |
| The pots are drawn as rounded rectangles 72 wide where the prototype draws a tapered terracotta body | The app, unresolved.                                                                                                                                                                                           |
| The sun sits at the centre of the arc where the prototype puts it at `cx 215.76`                     | The app, unresolved.                                                                                                                                                                                           |
| The beds sit 2 units higher in the app's own scene coordinates                                       | The app, unresolved.                                                                                                                                                                                           |
| A status ring around bed one that the prototype does not draw                                        | Neither. `garden-plot.html` draws the ring and the prototype dropped it.                                                                                                                                       |
| The card is a support job with a window bar where the prototype's is a frost job with a status line  | The fixture, and it is the next correction available. See below.                                                                                                                                               |

### `garden-allotment`, shape 0.662 light and 0.620 dark

| What differs                                                                        | Whose it is                                                                                                                                                                             |
| ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The shortlist scene carries a sky band and a sun, and is 246 rows against 197       | **Open with the captain.** `garden-scale.html` draws rung three as `332 by 176` with no sky; `plot.ts` holds the captain's own decision of 14 August that every scene is one fixed box. |
| The cold frame is drawn half width where the card draws it across the whole picture | The app. `SHAPE_BY_KIND` gives a `windowsill_tray` two of four columns and no card states a rule for it.                                                                                |
| One tall frost card pushes the second card and the quiet panel off the screen       | The fixture and the engine together: the fixture opens one frost job where the prototype writes two short cards.                                                                        |
| The frost card says `Cover the tomato tonight` on a container holding squash        | The fixture. `candidateOf` in `day/season.test-helper.ts` carries fixed template slots, so a harness card never names the crop of the planting it is about.                             |

### `garden-allotment-quiets`, shape 0.656 light and 0.614 dark

**This pair photographs the wrong state, and its figures say nothing about the quiet panel.**
Measured in this run: `garden-allotment.light.app.png` and `garden-allotment-quiets.light.app.png` are byte for byte the same file, and so are the two dark ones.
The same is true in the control run, so it is not something this change caused.

The surface presses the quiet panel's heading and then waits for `The strawberry row`, which is a search of the accessibility tree rather than of the visible screen, so the wait is satisfied by a row that is several hundred rows below the fold.
The picture is the top of the allotment screen either way.
`data/trellis-app-garden-drift/report.md` measured the same pair on 17 August with the app scrolled far down instead, so the capture has moved since and is now wrong in the other direction.

Until the surface scrolls to what it opened, this pair is `garden-allotment` judged against a different prototype picture.

### `garden-index`, shape 0.693 light and 0.660 dark

| What differs                                                                                                                                                                                                                                 | Whose it is                                                                                                                                                                                                                                  |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The allotment row reads `14 containers · spring onion, carrot, lettuce, cabbage, radish, winter squash, spinach, cherry tomato, swiss chard, basil, bush bean` and runs to five lines, where the prototype writes `14 containers · 3 asking` | The app. `metaOf` in `rows.ts` always names the crops; `garden-scale.html` shows both shapes and states no threshold. The corrected fixture makes this far more visible than three crops did, and it pushes the eighth space off the screen. |
| `8 spaces · 26 plantings` against `8 spaces · 45 plantings`                                                                                                                                                                                  | The fixture. 26 is the number of planting rows it holds and 45 is a figure the prototype states without drawing.                                                                                                                             |
| Kitchen sill above Porch step                                                                                                                                                                                                                | **Open with the captain.** The order of the asking rows.                                                                                                                                                                                     |
| The row pitch is 70 against 68, and the app bar is 48 rows against 42                                                                                                                                                                        | The app and the design card, unresolved, from `data/trellis-app-garden-drift/report.md`.                                                                                                                                                     |
| `BY SUN` on the Back beds row where the prototype writes `BY SAT`                                                                                                                                                                            | **The app, and it is a defect.** See below.                                                                                                                                                                                                  |

## One defect the exemption was hiding

`needOf` in `apps/app/src/garden/attention.ts:66` names the weekday of `task.window_end` itself.
`lastUsableDate` in `apps/app/src/day/window.ts:112` names the weekday of the instant one millisecond before it, and its own comment says why: "a window closing at midnight on Wednesday leaves the whole of Tuesday and none of Wednesday".

So one job is drawn two ways on two surfaces of the same app.
The Back beds job in the fixture closes at the start of Sunday 18 April 2027.
Its window bar on the space screen reads `WED 14` to `SAT 17`, the completion picker would offer Saturday as the day the window closed, and the garden index row says `BY SUN`.

The prototype's own row says `By Sat`, which agrees with the window bar and not with the row.

It is one day out wherever a garden row or a container ring names a weekday, which is every job that is neither late nor weather-forced, it is not new, and it was invisible for as long as the index was excused between its two strips.
It is left alone here because this change does not touch application code.

## How to reproduce

```
pnpm shots baseline
pnpm shots compare --capture app --out <empty dir> --surface garden,garden-index,garden-space,garden-allotment,garden-allotment-quiets
```

The baseline refresh is needed only once, and this change carries it, but re-photographing one side without the other is what the `--disable-lcd-text` note above warns against.

The control column is the same compare command with `apps/app/src/garden/harness-garden.ts` taken from `origin/develop` and the register as this change leaves it.
The before column is the same again with `tools/visual-harness/src/divergences.ts` also taken from `origin/develop`.
