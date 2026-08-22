# The shortlist and the season sheet, at the foot of the frame

19 August 2026.
The run behind the last two bands in the divergence register that ended at the edge of the picture.

## What this settles

`docs/visual-comparison-plant-list-seam-2026-08-19.md` gave the plant list a second measured seam and named two bands still running to `DEVICE_HEIGHT`: `onboarding-shortlist` and `season-sheet`.
Both are measured here, in both palettes, off the pictures the comparison reads.

They do not get the same answer, and that is the finding.

**The shortlist has the plant list's foot and is seamed at it.**
The strip the phone reserves at the foot is left clear by a rule on both sides, so it is judged now and the share judged went from 17 to 20 per cent.

**The season sheet has no such strip and is not seamed.**
A sheet is drawn over the home bar, so those 24 rows are inside the sheet's own scrolling body on both sides rather than under it: the drawing files a job row across them, and the app would too on a longer season.
Its band keeps the foot of the frame, and the frame edge is now a measurement rather than the place a band stopped for want of a seam.

A third answer fell out of the same reading.
The two task detail bands also end at `DEVICE_HEIGHT`, which neither the plant list run nor this task named, and they are the season sheet's case on a screen that scrolls.
All three are now listed in `MEASURED_TO_THE_FRAME_EDGE` in `divergences.test.ts`, so a fourth fails the build until somebody measures it.

## How it was taken

One capture of the app side, read before and after, at `b55ca00` on `develop`.

```
pnpm shots compare --surface onboarding-shortlist,season-sheet --out <dir> --capture app --port 19036 --face-port 4362
pnpm shots compare --surface onboarding-shortlist,season-sheet --out <dir>          # again with the new seam
```

The prototype side is the committed baseline in `tools/visual-harness/baseline`, so both readings are of the same two pictures against the same two.
No picture was retaken between them.

Two more captures were taken to answer questions the pair could not answer on its own, and neither is part of any comparison.
`season-sheet-garden` is the same sheet over a longer season, which is what settles whether the app's empty foot is a rule or this season's length.
`task-detail` and `task-detail-expanded` were read to check the two bands nobody had named.

The block ledgers and the candidate scores were read off the pictures with throwaway scripts over the harness's own `comparePair`, `measurePair`, `scoreInside` and `readRaster`.
Nothing in `tools/visual-harness/src/thresholds.ts` was touched and no entry was added.

## The shortlist, block by block

Rows holding any pixel that is not the row's own ground colour, read off all four pictures.
The two palettes gave identical figures, so one table covers both.

| Block                           | The drawing         | The app        |
| ------------------------------- | ------------------- | -------------- |
| Back control                    | 42 to 57            | 42 to 57       |
| Progress bar, `7 of 7`          | 72 to 81            | 72 to 81       |
| Title                           | 114 to 134          | 114 to 134     |
| The line under it, one          | 156 to 171          | **160 to 175** |
| The line under it, two          | 181 to 196          | **185 to 200** |
| The line under it, three        | 206 to 221          | **210 to 225** |
| Crop card one                   | 242 to 357          | 246 to 365     |
| Crop card two                   | 366 to 481          | 374 to 493     |
| Crop card three                 | 490 to 605          | none           |
| Crop card four                  | 614 to 729          | none           |
| The rule over the escape route  | 746                 | 518            |
| The escape route                | 777 to 787, clipped | 549 to 563     |
| The line under the escape route | none                | 588 to 601     |
| The control that ends the flow  | none                | 708 to 771     |
| Home bar strip                  | nothing             | nothing        |

**The last row is the seam.**
Neither side draws a pixel in rows 788 to 811 in either palette, and neither does so by accident.

The drawing's own home bar is opaque and clips whatever runs under it: the escape route's descenders are cut off at row 787, which is where `.homebar` begins.
The app pays the same strip in `OnboardingFrame`, and it pays it whether or not the screen pins a control down there.
A screen with a pinned foot pays it in the foot's own padding, `useFootPadding(tokens.space.md)`, which is why the control that ends this flow stops at row 771 with 40 clear under it.
A screen without one pays it on the page, which is what stops the plant list one screen later.

So `RESERVED_FOOT_TOP` is the same seam on both onboarding screens, and it is `DEVICE_HEIGHT - HOME_BAR_STRIP`, which is 788.
It was `PLANTS_LIST_FOOT` until this run; one fact carrying two names would have been the first thing to drift.

**The head seam does not move.**
`SHORTLIST_TITLE_FOOT` is row 135, the first row below a title both sides draw in the same 21 rows, and everything under it is what the entry's own sentence is about: the line beneath the title names the gardener's zone and the month they are starting in, and the list under that is another list.
Judging that line would be judging the difference the entry exists to excuse, which is the opposite of what the plant list run did.
There, the entry's sentence was about the crops and the band had taken the list's head with them; here the sentence names the line under the title in as many words.

## What the measure did to the shortlist

Every candidate scored over the same two pairs.
`judged` is the share of the picture the register leaves, which is the figure the run prints on every line.

Each score is written light and then dark, because a seam that only agrees in one palette is not a seam.

| Excused band                                           | Judged  | Shape               | Colour              | Cells drifted   | Verdict     |
| ------------------------------------------------------ | ------- | ------------------- | ------------------- | --------------- | ----------- |
| `band(82, 788)`, the title excused too                 | 13%     | 0.981 and 0.980     | 1.000 and 1.000     | 2% and 2%       | matches     |
| `band(135, 812)`, before                               | 17%     | 0.897 and 0.898     | 1.000 and 1.000     | 11% and 11%     | matches     |
| **`band(135, 788)`, the foot seam, taken**             | **20%** | **0.900 and 0.900** | **1.000 and 1.000** | **11% and 11%** | **matches** |
| `band(226, 788)`, the line under the title too         | 31%     | 0.746 and 0.743     | 1.000 and 0.999     | 32% and 32%     | drifted     |
| `band(242, 788)`, that and the gap over the first card | 33%     | 0.745 and 0.742     | 1.000 and 0.999     | 33% and 33%     | drifted     |
| nothing excused                                        | 100%    | 0.560 and 0.559     | 0.741 and 0.976     | 62% and 53%     | drifted     |

**The first row of that table is why the rule is never to choose a seam by its score.**
Excusing the title as well as the list takes the shortlist to shape 0.981, which is the best number on the table, by taking the one block both sides draw the same out of the judgement.
A seam is a fact about two drawings, and that one is a fact about nothing.

**The two candidates below the taken one judge the difference the entry exists to excuse**, which is the line naming another zone and another month, so both are refused on the entry's own sentence rather than on their scores.
Their scores say the same thing anyway: the pair drifts, at 0.746 and 0.745, and the drift is the words.

**The taken seam moved the shape by three thousandths and the share judged by three points.**

```
before  onboarding-shortlist.light  412  shape 0.897  colour 1.000  cells  11%  judged  17%  matches  rows 108 to 136 across columns 16 to 284 at the top
after   onboarding-shortlist.light  412  shape 0.900  colour 1.000  cells  11%  judged  20%  matches  rows 108 to 792 across columns 16 to 340
after   onboarding-shortlist.dark   412  shape 0.900  colour 1.000  cells  11%  judged  20%  matches  rows 108 to 792 across columns 16 to 340
```

The score went up rather than down, and it went up because the 24 rows added to the judgement are the same canvas on both sides.
That is a smaller claim than the plant list's was: the plant list gained a block of content it had never looked at, and this gains a strip whose being empty is the thing worth checking.
It is still worth having, for the reason the plant list run gave: a band that ends at the edge of the picture has one seam and needs two, and the missing one was excusing the strip along with the crops.

## Where the shortlist's drift is

Cells that fell through the cell floor, by cell row, over the taken region.
Both palettes gave the same rows.

| Rows       | Drifted cells   | What is there                                                |
| ---------- | --------------- | ------------------------------------------------------------ |
| 108 to 136 | 16 to 67 of 103 | The title, which counts the shortlist: `Four` against `Two`. |
| 788 to 792 | 67 to 68 of 103 | The window reaching across the foot seam.                    |

The title was already the whole of the drift before this change, and it is the same 11 per cent of cells after it.
It differs because the two gardens are different places, in the same way the plant list's counts do, and it is judged for the same reason.

**The second row is the measure rather than the screen.**
Structural similarity is taken over an 11 by 11 window, so a pixel on row 788 sees rows 783 to 793, and the drawing's escape route is drawn right up to row 787 where the app's canvas is empty.
The plant list saw the same thing at 6 to 8 cells of 103, because a card boundary sits against its seam where a full line of type sits against this one.
No picture is wrong about the app because of it, and moving the seam down to clear the window would be choosing a figure rather than measuring one.

## The season sheet, block by block

The same reading, off all four pictures, and again the two palettes gave identical figures.

| Block                                | The drawing | The app        |
| ------------------------------------ | ----------- | -------------- |
| Status bar strip                     | nothing     | nothing        |
| The day's date, under the scrim      | 38 to 73    | **46 to 81**   |
| The day's pips                       | 86 to 89    | **102 to 105** |
| The kicker over the day's first card | 101 to 109  | **116 to 124** |
| The weather notice                   | none        | 169 to 230     |
| The sheet's own surface, first row   | 146         | **293**        |
| Sheet title, `Your first season`     | 176 to 191  | 323 to 338     |
| The counted line under it            | 206 to 219  | 354 to 367     |
| The first month heading              | 258 to 266  | 404 to 412     |
| The last row the sheet files         | 793 to 803  | 740 to 750     |
| The sheet's own surface, last row    | 811         | 811            |

**Nothing below the status strip stands in the same rows on the two sides**, which is what the entry has said since pull request 50 and what this ledger confirms block by block.

The two sheets are different heights because a sheet is as tall as its season, capped at `layout.sheetMaxHeightShare`.
The drawing's season is 20 things and its sheet is 666 rows of 812, which is 0.820 and is exactly the cap.
The app's is eight things and its sheet is 519 rows, which is 0.639 and is under it.

**The foot of this screen is not a reserved strip and cannot be seamed as one.**
Both sides paint the sheet's own surface the whole way to row 811, so the 24 rows `RESERVED_FOOT_TOP` names on every other screen are inside the sheet here rather than under it.
The drawing files a job row across rows 793 to 803, `Net the brassicas · WK OF 11`, drawn in full rather than clipped, because the sheet is over the home bar.
The app draws nothing there, and that is this season's length rather than a rule: `season-sheet-garden` is the same sheet over a garden of eight spaces, and it draws a divider at row 795 and starts another row at 809, in both palettes.

So a seam at 788 would be a line across the middle of one region rather than the place two drawings stop.
It would report the excused difference as drift on the day it was drawn, and it would go on doing so with the sign flipped the moment the seeded season grew.
That is the same fault the plant list run refused when it left the first crop card excused: the two lists agreed there by accident, and here the two sheets disagree there by accident.

## What the measure did to the season sheet

| Excused band                                                     | Judged | Shape               | Colour              | Cells drifted | Verdict     |
| ---------------------------------------------------------------- | ------ | ------------------- | ------------------- | ------------- | ----------- |
| **`band(34, 812)`, kept**                                        | **4%** | **1.000 and 1.000** | **1.000 and 1.000** | **0% and 0%** | **matches** |
| `band(34, 788)`, the plant list's foot seam applied here         | 7%     | 0.880 and 0.882     | 1.000 and 1.000     | 13% and 13%   | matches     |
| `band(146, 812)`, the drawing's sheet excused                    | 18%    | 0.752 and 0.765     | 0.926 and 0.970     | 43% and 31%   | drifted     |
| `band(34, 146)` and `band(293, 812)`, each sheet where it stands | 22%    | 0.684 and 0.747     | 0.694 and 0.742     | 58% and 47%   | drifted     |
| nothing excused                                                  | 100%   | 0.571 and 0.646     | 0.891 and 0.923     | 61% and 47%   | drifted     |

**Four per cent is a verdict on 34 blank rows and it is the honest one**, which is an uncomfortable sentence to write and is the point of writing it down.

The foot seam is refused on the evidence above rather than on its score, and its score is worth publishing because it is the trap: it takes the share judged from 4 per cent to 7 and drops the shape from 1.000 to 0.880, which reads like the plant list's result and is not.
Every one of the 13 per cent of cells it drifts is the drawing's own job row: 8 of 103 at rows 788 to 791 and 47 to 50 of 103 on each cell row from 792 to 807, the same figures in both palettes.
That is the difference the entry already excuses, reappearing in a strip that is not a strip.

The two candidates that judge part of a sheet fail for a plainer reason.
`band(146, 812)` judges the scrimmed day above the drawing's sheet, which is a different day: the drift it reports is rows 36 to 148, and it is the `tasks` entry's own excused difference read through this screen's entry.
Excusing each sheet where it stands is worse still, because the rows between the two sheet tops are the drawing's sheet against the app's scrimmed day, and a band excuses the same rows on both sides or it is not a band.

## The two task detail bands, which nobody had named

`task-detail` and `task-detail-expanded` are both excused `band(TASK_DETAIL_INSTRUCTION_TOP, DEVICE_HEIGHT)`, and neither run before this one had measured that foot.

They are the season sheet's case on a screen that scrolls.
Measured in both palettes on 2026-08-19: on `task-detail` the drawing's last answer, `I could not do this today`, is drawn at rows 777 to 787 with its descenders clipped by the home bar, and the app draws the same answer at rows 778 to 791 with its underline at 796 and 797, straight through the strip.
`task-detail-expanded` is the same again with both disclosures open: the drawing stops at row 787 and the app draws at rows 784 to 792 and again at 810 and 811, which is the last row of the frame.

Neither side leaves those rows clear, so there is no seam there either.
The app is not failing to pay the strip: `task-detail-screen.tsx` pays `useFootPadding(tokens.space.lg)` under its last row, which is the clear space `screen-edges.ts` was written for.
What that buys is a scroll that ends clear of the phone's navigation, and it says nothing about what is drawn while the screen is scrolled to the top, which is where every capture is taken.
The drawing models the same strip as an opaque bar that clips, and the app models it as an inset that content passes under, which is what edge-to-edge Android does.

Both bands are left alone.
Judging those rows would report each side's own words, which is exactly what the entries excuse.

## What is still excused, and why it is still earned

**The shortlist**: the line under the title, the crops, the escape route, and the control that ends the flow.
Scored on its own that band reads shape 0.478 light and 0.476 dark, so the entry is not stale.
The app offers two crops for a Minneapolis zone 5a bed starting in August and the drawing offers four for a Portland zone 8b one starting in April, the two ordered lists share one member, and the escape route under them therefore stands 228 rows apart.

**The season sheet**: everything below the status strip.
Scored on its own it reads shape 0.552 light and 0.631 dark, so that entry is not stale either.

Both keep their own authority, pull request 61 and pull request 50, because what is still excused is what those pull requests decided.
Narrowing a band is a measurement rather than a new excuse, and no entry was added.

## What this found and did not fix

Three differences turned up in the reading that are not the harness's to settle.
Each is named here and left alone.

**The 4dp under the shortlist's title is the plant list's, on a second screen.**
The title's ink ends at row 134 on both sides and the line under it starts at 156 in the drawing and 160 in the app.
`Question` in `apps/app/src/ui/onboarding.tsx` puts `space.sm` under every title it draws and the drawing puts 8 under this one, which is the same four rows the plant list run reported and the same argument: the app is on the spacing scale and the drawing is not.
The plant list run recorded it as the drawing being odd "under this one alone", and it is at least two.
It stays unreported by the comparison here, because on this screen it sits inside the line the entry excuses for its words.

**The drawing's step 7 pins no control and the app's does.**
The app draws the control that writes the garden at rows 708 to 771, pinned, and the drawing draws the end of its fourth crop card and the rule over its escape route there, then lets that route run under the home bar.
The same drawing pins two controls in the same place at the read-back step, clear of the strip, so the frame has a pinned foot and step 7 is not using it.
`OnboardingFrame` quotes that frame as the prototype's own, "a stage that scrolls over a foot that does not", and step 7 is the last step before anything is written, so something has to end it.
Which of the two moves is the card's to say, and this repository does not hold it.

**The day's own head stands 8 to 16 rows lower in the app than in the drawing.**
Measured on the `tasks` pair itself, in both palettes: the date is rows 38 to 73 in the drawing and 46 to 81 in the app, both 36 rows tall, and the pips under it are 86 to 89 against 102 to 105.
It is inside the `tasks` entry's own band and inside the season sheet's, so the comparison says nothing about it on either surface.
`date-header.tsx` cites `.day .bar` for the bar's minimum height and for its gap and cites nothing for `paddingVertical: tokens.space.sm`, which is the one figure in that block with no card behind it, so that is where to look first.
The diary had the same 8dp and it was the app's, which was settled on 2026-08-15.

## What this does not do

No band excuses more than it did.
No threshold moved, no entry was added, and the two entries that changed kept their authorities.

Every band in the register now ends at a measured row, and the three that end at the foot of the frame end there because that is where the two drawings end.
`divergences.test.ts` holds that list, so the next band written to the edge has to earn it.
