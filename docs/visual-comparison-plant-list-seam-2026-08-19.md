# The plant list, split at a second seam

19 August 2026.
The run behind the second seam on the `onboarding-plants` entry in the divergence register.

## What this settles

The captain settled on 18 August 2026 that the plant list gets a second seam, rather than going on printing a verdict for a screen judged on a sixth of itself.

`onboarding-plants` was excused over `band(141, 812)`: from the first row below its title to the foot of the frame.
That band had one measured seam and one that was only the edge of the picture, so the pair was judged on 141 of 812 rows, which is 17 per cent.
Of those 141 rows, 114 are the onboarding chrome every onboarding screen draws and 27 are one title, so the run printed `shape 1.000 colour 1.000 matches nowhere` and the verdict was a verdict on one heading.

Both ends of the band are measured now.
The crop list starts under the first group's heading and stops at the strip the phone reserves at the foot, so the list's own head and that strip are judged, and the crops are what is excused.

## How it was taken

One capture of the app side, read twice, at `27e0993` on `develop`.

```
pnpm shots compare --surface onboarding-plants --out <dir> --capture app --port 19026 --face-port 4352
pnpm shots compare --surface onboarding-plants --out <dir>          # again with the new seams
```

The prototype side is the committed baseline in `tools/visual-harness/baseline`, so both readings are of the same two pictures against the same two.
No picture was retaken between them, and every figure below is reproducible from the register alone.

The block ledgers and the candidate scores were read off the same four pictures with throwaway scripts over the harness's own `comparePair`, `measurePair` and `readRaster`.
Nothing in `tools/visual-harness/src/thresholds.ts` was touched.

## Where the two sides draw, block by block

Rows holding any pixel that is not the canvas colour, read off all four pictures.
The two palettes gave identical figures, so one table covers both.

| Block                     | The drawing | The app        |
| ------------------------- | ----------- | -------------- |
| Back control              | 42 to 57    | 42 to 57       |
| Progress bar, `7 of 7`    | 72 to 81    | 72 to 81       |
| Title                     | 114 to 140  | 114 to 140     |
| The line counting it, one | 156 to 171  | **160 to 175** |
| The line counting it, two | 182 to 196  | **186 to 200** |
| First group's heading     | 225 to 233  | 224 to 232     |
| The crops                 | 244 to 787  | 245 to 787     |
| Home bar strip            | nothing     | nothing        |

Two seams come straight out of that ledger.

**The crop list's first row.**
The drawing's first card starts at row 244 and the app's at 245, and the heading above them ends at 233 and 232, so row 234 is the first row below the heading that neither side draws in.
That is `PLANTS_LIST_TOP`.

**The crop list's last row.**
Both sides stop drawing at row 787 in both palettes, which is not a coincidence: `.homebar` in the design system's `ds-shared.css` reserves 24dp at the foot of every screen, `safe-area.harness.tsx` hands the app the same figure, and `STRIP_CHROME` in `prototype.ts` empties the prototype's pill and keeps the strip.
So `PLANTS_LIST_FOOT` is `DEVICE_HEIGHT - HOME_BAR_STRIP`, which is 788, and the measurement agrees with the derivation rather than replacing it.

`HOME_BAR_STRIP` is new in `device.ts` and is the head strip's opposite number: the seam a screen with no tab bar has at its foot, in the way `TAB_BAR_TOP` is the seam a tabbed screen has.

## What the measure did

Every candidate scored over the same two pairs.
`judged` is the share of the picture the register leaves, which is the figure the run prints on every line.

| Excused band                                 | Judged  | Shape, light | Shape, dark | Colour    | Cells drifted | Verdict                     |
| -------------------------------------------- | ------- | ------------ | ----------- | --------- | ------------- | --------------------------- |
| `band(141, 812)`, before                     | 17%     | 1.000        | 1.000       | 1.000     | 0%            | matches                     |
| `band(141, 788)`, the foot seam alone        | 20%     | 0.999        | 0.999       | 1.000     | 0%            | matches                     |
| `band(202, 788)`, the counted line judged    | 28%     | 0.907        | 0.905       | 1.000     | 11%           | matches                     |
| **`band(234, 788)`, the head judged, taken** | **32%** | **0.907**    | **0.906**   | **1.000** | **12%**       | **matches**                 |
| `band(346, 788)`, the first card judged too  | 46%     | 0.859        | 0.865       | 0.999     | 20%           | drifted light, matches dark |
| nothing excused                              | 100%    | 0.690        | 0.707       | 0.880     | 46%           | drifted                     |

**The measure fell and the claim got stronger.**
Shape went from 1.000 to 0.907 while the share judged went from a sixth of the screen to a third, and the pair still matches.
A shape of 1.000 over the chrome every onboarding screen draws was not evidence about the plant list; 0.907 over the chrome, the line that counts the list and the first group's heading is.

**The run's own line changed from `nowhere` to a place.**

```
before  onboarding-plants.light  412  shape 1.000  colour 1.000  cells   0%  judged  17%  matches  nowhere
after   onboarding-plants.light  412  shape 0.907  colour 1.000  cells  12%  judged  32%  matches  rows 152 to 792 across columns 16 to 380
```

**The first card was left excused, and the split of the two palettes is why.**
Both lists happen to open on radish, so judging the first card as well takes the share judged to 46 per cent.
It also takes the light pair to 0.859 against a floor of 0.860 and leaves the dark one at 0.865, which is a verdict decided by antialiasing rather than by the app.
The agreement is a coincidence of two orderings rather than a fact about the two drawings, and a seam has to be the second thing.

## Where the new drift is

Cells that fell through the cell floor, by row band, over the taken region.
Both palettes again gave the same rows.

| Rows       | Drifted cells   | What is there                                    |
| ---------- | --------------- | ------------------------------------------------ |
| 152 to 176 | 87 to 90 of 103 | The first line of the line that counts the list. |
| 176 to 204 | 13 to 33 of 103 | Its second line, `Here they all are.`            |
| 220 to 236 | 29 to 35 of 103 | The first group's heading and its count.         |
| 788 to 792 | 6 to 8 of 103   | The window bleeding across the foot seam.        |

**The 4dp under the title is now inside the judgement, and it is why the first band is nearly the full width.**
The title's ink ends at row 140 on both sides and the line under it starts at 156 in the drawing and 160 in the app, so the two lines barely overlap and almost every cell in that band drifts.
The app puts `space.sm` under every title it draws and the drawing puts 8 under this one alone, so the app is on the spacing scale and the drawing is the odd one, which is the design system's to settle rather than the app's to follow.
The onboarding drift report of 18 August 2026 found it by hand and recorded that it "sits four rows below the seam" and had never been reported.
It is reported now.

The rest of that drift is the counts: `Forty crops ... zone 8b` against `Three crops ... zone 5a`, and `Already ticked · 3` against `Already ticked · 2`.
Those differ because the two gardens are different places, which is the same ground the entry excuses the crops on, and they are judged anyway on the captain's decision that the counts are worth looking at.
They cost about 0.09 of shape and they do not move the verdict.

## What is still excused, and why it is still earned

The crops, and nothing else on the screen.

The app plants what the curated catalogue holds for a Minneapolis zone 5a bed and the drawing plants its own forty for a Portland zone 8b one: 2 ticked, 1 fitting and 32 struggling of 35, against 3, 30 and 7 of 40, with the two ordered lists sharing one member.
Scored on its own the excused band reads shape 0.626 light and 0.644 dark, so it is not stale and it would sink the pair if it were judged.
The entry keeps its authority, pull request 61, because what is still excused is what that pull request decided; narrowing a band is a measurement rather than a new excuse, and no entry was added.

Two group headings are inside the excused band with the crops, because the two lists put them at different heights: the drawing's second heading is rows 591 to 599 and the app's is rows 482 to 490.
Only the first group's heading is in the same place on both sides, so only the first is judged.

## What this does not do

`onboarding-shortlist` and `season-sheet` still run their bands to `DEVICE_HEIGHT`, so each has one measured seam and one frame edge.
Neither has been measured here, and the sheet is the one where the foot may genuinely be part of what differs, because the two sheets stand at different heights over the screen.
The shortlist also carries a control at its foot whose label counts the gardener's own ticks, so its foot seam is a question of its own rather than the same 24 rows.
