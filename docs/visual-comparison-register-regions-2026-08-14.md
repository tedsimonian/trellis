# What the divergence register was hiding

`tools/visual-harness/src/divergences.ts` excused seven surfaces at 100 per cent of the picture.
A surface excused whole is a surface the instrument has never judged, and three of the defects in the visual difference inventory were found only because a person opened those pictures by hand.

This is the measurement of what naming a region instead did, taken on 2026-08-14 on `develop` at `7d35969`, which is the commit that pinned the sans face.
It is evidence rather than a threshold: nothing in `tools/visual-harness/src/thresholds.ts` was touched, and `docs/visual-comparison-2026-08-14.md` is still where the three thresholds come from.

## How it was taken

One capture of the app side, read twice.

```
pnpm shots app --out shots --port 19016 --face-port 4342
pnpm shots compare --out shots    # with the old register stashed out
pnpm shots compare --out shots    # with the new one restored
```

The prototype side is the committed baseline, which the face-pin pull request refreshed, so both readings are of the same 96 app pictures against the same 38 prototype pictures.
Every figure below is reproducible from the register alone: no picture was retaken between the two runs.

## What each of the seven now scores

The seven surfaces the register excused whole, judged for the first time.
`judged` is how much of the picture the register left, which is the figure the run now prints on every line.

| Pair                         | Before         | After, shape | After, colour | Judged | Verdict |
| ---------------------------- | -------------- | ------------ | ------------- | ------ | ------- |
| `tasks.light`                | nothing judged | 0.943        | 1.000         | 16%    | matches |
| `tasks.dark`                 | nothing judged | 0.961        | 0.998         | 16%    | matches |
| `diary.light`                | nothing judged | 0.899        | 0.998         | 22%    | matches |
| `diary.dark`                 | nothing judged | 0.909        | 0.999         | 22%    | matches |
| `diary-filed.light`          | nothing judged | 0.899        | 0.998         | 22%    | matches |
| `diary-filed.dark`           | nothing judged | 0.909        | 0.999         | 22%    | matches |
| `task-detail.light`          | nothing judged | 0.872        | 0.961         | 20%    | matches |
| `task-detail.dark`           | nothing judged | 0.871        | 0.956         | 20%    | matches |
| `task-detail-expanded.light` | nothing judged | 0.872        | 0.961         | 20%    | matches |
| `task-detail-expanded.dark`  | nothing judged | 0.871        | 0.956         | 20%    | matches |
| `onboarding-shortlist.light` | nothing judged | 0.874        | 0.987         | 19%    | matches |
| `onboarding-shortlist.dark`  | nothing judged | 0.872        | 0.989         | 19%    | matches |
| `season-sheet.light`         | nothing judged | 1.000        | 1.000         | 4%     | matches |
| `season-sheet.dark`          | nothing judged | 1.000        | 1.000         | 4%     | matches |

Every one of the fourteen clears both floors, and none of them clears them by much except the season sheet, which is the pair with almost nothing left to judge.
The share of cells that fell through the cell floor is 10 per cent on `tasks`, 13 to 14 on the diary, 15 on the shortlist and 19 on the task detail, and those cells are where the findings below are.

**The season sheet is the weak one and the run now says so on its own line.**
Four per cent of that picture is judged, because the two sheets stand at different heights and nothing under the head strip is in the same place on both sides.
A shape of 1.000 over a twentieth of a screen is not the same claim as a shape of 1.000 over the whole of one, which is why `judged` is now a column rather than a figure buried in the account of the exclusions.

## The three pairings that were wrong

| Pair                         | Before, shape | Before, colour | After, shape | After, colour | What changed                                                            |
| ---------------------------- | ------------- | -------------- | ------------ | ------------- | ----------------------------------------------------------------------- |
| `garden.light`               | 0.672         | 0.551          | 0.945        | 1.000         | The pairing is one space against one of eight, and had no entry at all. |
| `garden.dark`                | 0.657         | 0.723          | 0.961        | 1.000         | The same.                                                               |
| `onboarding-plants.light`    | 0.618         | 0.880          | 0.726        | 1.000         | The list length the shortlist is excused for, one screen later.         |
| `onboarding-plants.dark`     | 0.636         | 0.988          | 0.723        | 1.000         | The same.                                                               |
| `onboarding-read-back.light` | 0.663         | **0.425**      | 0.669        | 0.736         | The photograph plate the captain decided not to draw.                   |
| `onboarding-read-back.dark`  | 0.606         | 0.921          | 0.660        | 0.975         | The same.                                                               |
| `signin.light`               | 0.804         | 0.941          | not judged   | not judged    | The counterpart carries no authority, so the pair is excused whole.     |
| `signin.dark`                | 0.772         | 1.000          | not judged   | not judged    | The same.                                                               |

The worst colour number in the whole run was `onboarding-read-back.light` at 0.425, and it came out of a 372 by 150 photograph plate that `data/trellis-decisions/2026-08-12-catalogue-and-camera.md` already decided the app would never draw.
Excusing the plate takes that number to 0.736.
What is left is a real difference and is not excused: the app draws a figures table where the drawing draws three ticked facts, and it puts both controls at the screen foot rather than one inside the card.
That is the open `readback-controls` question the inventory registered with the captain, and it is why this pair still drifts at 0.669.

`garden` was taking two of the four worst scores in the run for a pairing `coverage.ts` already described in its own comment and the register never carried.

## What the run counts, before and after

|                                  | Before | After |
| -------------------------------- | ------ | ----- |
| Pairs judged                     | 32     | 44    |
| Of those, matching               | 2      | 18    |
| Pairs the register excused whole | 14     | 2     |
| Surfaces with no counterpart     | 33     | 33    |

The two still excused whole are `signin` in both palettes, and `divergences.test.ts` now fails on a third.

## The defects this surfaced

**One of the three the inventory found by hand is in a region that is now judged, and a second is now watched where it was not.**
The window bar legend on the task detail screen is the one: its drifted cells are `rows 72 to 164 across the full width`, which is the band holding the headline, the window bar and the legend, and the app still draws that legend at one end of the row in `text.secondary` where the card draws two items at both ends in the status ink.
The tab bar is the second: its own defect was fixed in pull request 106, and the bar is now judged on all four tabbed screens rather than on `you` alone, which is what caught the 6dp below.
The third, the day's progress row never marking where the gardener is, sits inside the day's own stack, which is excused as copy on the authority of the clock, so this change does not surface it and the ranked list is still where it lives.

**The app's tab bar is 6dp taller than the drawing's, on every tabbed screen and in both palettes.**
Its own hairline is row 670 where the drawing's is row 676.
That is the drifted box on `tasks` and on `garden`, which read `rows 668 to 688 across the full width at the foot`.

**The Diary's title sits 8dp below the drawing's.**
Rows 44 to 67 in the drawing and 52 to 75 in the app, in both palettes, with the same two words in the same step.
The `you` screen's head agrees to the pixel on the same two sides, so this is the Diary screen rather than the app's screens in general.

**Onboarding's title sits 12dp below one card and 20dp below another, and the two cards disagree with each other by 8dp.**
The app draws its title at row 126 on the shortlist and on the plants screen alike.
`onboarding-7` draws it at 114 and `scenario-plant-list.html` draws it at 106.
So the app is consistent with itself and the two drawings are not consistent with each other, which makes this a question for the design system before it is a defect in the app.
It is the whole of the drifted box on `onboarding-plants`, which reads `rows 100 to 164 across columns 16 to 372 at the top`.

## How many defects the register was hiding

Four, on the evidence of this run: the task detail legend, the tab bar's 6dp, the Diary's 8dp title, and onboarding's 12 and 20dp titles, which are one finding across two screens.
The first was already in the inventory because a person opened the picture by hand; the other three are new and no score would ever have found them, because a whole-picture entry produces no score at all.
The day's progress row is the one defect the inventory found on those seven surfaces that this change does not surface, and it is excused honestly: it is inside the day's own stack, which is a different day.
