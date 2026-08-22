# The stale-weather band the harness put on every fixture picture

22 August 2026.
The run that took a second false band off every fixture-garden capture, and the re-measurement of the three divergence-register entries that could be read off a picture the change moves.

It is the same day's companion to `docs/visual-comparison-offline-band-2026-08-22.md`, which took the first band off that morning and named this one as the thing it did not fix.

## What was wrong

Every fixture garden pins its season to `HARNESS_TODAY`, which is 15 April 2027, so that two runs photograph the same garden.
The app read the wall clock for what today is.
So `noticeFor` compared a forecast eight months ahead of today against today and correctly reported that the weather had not been checked since, and every fixture surface headed itself with "I have not been able to check your weather since Thursday. This is what I knew then."

The app was right and the picture was wrong, which is exactly the fault the offline band was and in exactly the same strip: a true statement about an environment the picture is not supposed to be showing.
It is a fixture disagreeing with the clock rather than a probe that cannot leave the page.

## The cure, and what it does not do

`apps/app/src/use-clock.harness.ts` is a stand-in for the clock, in the shape pull request #253 established at `apps/app/src/use-reachability.harness.ts`.

It states nothing the environment cannot support.
A surface that names a fixture garden reads `HARNESS_CLOCK`, which is the instant that garden is already drawn at, so the day, the diary, the season sheet and the Garden tab are reading one clock rather than two.
A surface that names no fixture garden keeps the real clock, the real foreground signal and the real day turn, so a genuinely stale forecast still draws the band, because by then the band is true.
The answer is still reached through `createClock` rather than around it, so a screen that subscribes to the clock here subscribes to exactly what it would on a phone.

The shared piece lives where all three edges reach it, which is the other half of the pattern #253 set with `probe-host.ts`.
`apps/app/src/garden/harness-garden-asked.ts` is the one place that says which fixture was asked for, read by the garden's stand-in, the season store's and the clock's.
It has to sit outside all three: under the harness flag the garden's stand-in reaches the real `use-garden.ts`, which reaches the clock, which resolves back to the clock's stand-in, so a clock stand-in that read the flag off the garden's own would close that ring and take the flag's key through the temporal dead zone at module load.

Nothing about the product's behaviour outside the harness build changes, and that is established three ways rather than asserted.
`apps/app/src/use-clock.ts` is untouched, so a build that never resolves a stand-in is byte for byte the build it was.
`metro.config.js` swaps a `x.harness.ts` in for the `x.ts` beside it only under `TRELLIS_VISUAL_HARNESS`, which the visual harness sets and no app script, no EAS profile and no CI job does.
`apps/app/harness-inertness.test.ts` refuses any real module that names a stand-in, so nothing can reach one by import either; the new shared file is a real module, it names no stand-in, and nothing in the app names it.

## How it was taken

Two captures of the app side at `2e7bc8f` on `develop`, one with the stand-in in place and one with the file moved out of the tree, into two directories neither of which was cleared.

```
pnpm shots app --surface <every fixture surface, both controls, tasks, diary, season-sheet> --out <before> --port 19016
pnpm shots app --surface <the same list> --out <after> --port 19016
```

The prototype side is the committed baseline in `tools/visual-harness/baseline`, so both readings are of the same app pictures against the same drawings.
Every figure below came out of the harness's own `comparePair`, `measurePair` and `scoreInside` over those two directories, with `DIVERGENCES` untouched between the two readings.
Nothing in `tools/visual-harness/src/thresholds.ts` was touched, and no register entry was edited before or during the measurement.

## Which entries could be affected, and which could not

The stand-in changes what a surface reads only where that surface names a fixture garden.
Eighteen of the eighty-odd app surfaces do.
Of the eleven divergence-register entries, three stand on one: `diary-filed`, `task-detail` and `task-detail-expanded`, all three on the `sowing` fixture.
Pull request #253 had already predicted exactly those three.

| Entry                  | Fixture garden under it | Could the clock move its picture |
| ---------------------- | ----------------------- | -------------------------------- |
| `diary-filed`          | `sowing`                | Yes, and it did                  |
| `task-detail`          | `sowing`                | Yes, and it did                  |
| `task-detail-expanded` | `sowing`                | Yes, and it did                  |
| `tasks`                | None, the seeded season | No                               |
| `diary`                | None, the seeded season | No                               |
| `season-sheet`         | None, the seeded season | No                               |
| `garden`               | None, the seeded season | No                               |
| `garden-purpose`       | None                    | No                               |
| `onboarding-shortlist` | None                    | No                               |
| `onboarding-plants`    | None                    | No                               |
| `signin`               | None                    | No                               |

The three in the first group were re-read off pictures rather than reasoned about, and `tasks`, `diary` and `season-sheet` were read again beside them as the check on the second column: all three stand on the seeded season, so all three had to come out identical.
They did.

## Entry by entry

Scores are the pair's own, over what the register left judgeable, and `inside` is what the excused region scores on its own.
Both palettes are stated because an entry can be stale in one and not the other.

| Entry                  | Palette | Judged shape, before and after | Judged colour  | The excused region, shape | The same region, colour |
| ---------------------- | ------- | ------------------------------ | -------------- | ------------------------- | ----------------------- |
| `diary-filed`          | light   | 0.986 to 0.986                 | 0.999 to 0.999 | 0.669 to 0.657            | 0.999 to 0.999          |
| `diary-filed`          | dark    | 0.981 to 0.981                 | 0.999 to 0.999 | 0.661 to 0.648            | 1.000 to 1.000          |
| `task-detail`          | light   | 0.925 to 0.922                 | 0.999 to 0.999 | 0.590 to 0.590            | 0.999 to 0.999          |
| `task-detail`          | dark    | 0.921 to 0.917                 | 0.999 to 0.999 | 0.583 to 0.583            | 1.000 to 1.000          |
| `task-detail-expanded` | light   | 0.925 to 0.922                 | 0.999 to 0.999 | 0.525 to 0.525            | 0.999 to 0.999          |
| `task-detail-expanded` | dark    | 0.921 to 0.917                 | 0.999 to 0.999 | 0.515 to 0.515            | 1.000 to 1.000          |
| `tasks`                | light   | 0.999 to 0.999                 | 1.000 to 1.000 | 0.588 to 0.588            | 0.785 to 0.785          |
| `tasks`                | dark    | 1.000 to 1.000                 | 0.998 to 0.998 | 0.588 to 0.588            | 0.938 to 0.938          |
| `diary`                | light   | 0.986 to 0.986                 | 0.999 to 0.999 | 0.696 to 0.696            | 0.999 to 0.999          |
| `diary`                | dark    | 0.981 to 0.981                 | 0.999 to 0.999 | 0.689 to 0.689            | 1.000 to 1.000          |
| `season-sheet`         | light   | 1.000 to 1.000                 | 1.000 to 1.000 | 0.630 to 0.630            | 0.972 to 0.972          |
| `season-sheet`         | dark    | 1.000 to 1.000                 | 1.000 to 1.000 | 0.698 to 0.698            | 0.990 to 0.990          |

Every entry was `matches` before and `matches` after, and not one of the twelve readings was stale on either side.
The share each entry takes out of its picture did not move either: 81 per cent excused on `diary-filed` and on `diary`, 80 on the two task detail entries, 85 on `tasks` and 96 on `season-sheet`.

## Where the two captures actually differ

Rows holding any pixel that changed between the two app pictures, read off the same files the table above was measured from.
Both palettes gave the same figures on every surface, so one column covers both.

| Surface                   | Fixture garden       | Rows differing | First and last row | What moved                                        |
| ------------------------- | -------------------- | -------------- | ------------------ | ------------------------------------------------- |
| `day-late`                | `status-late`        | 236            | 227 to 512         | The band, and the card under it moved up          |
| `day-frost`               | `status-frost`       | 291            | 201 to 539         | The same                                          |
| `day-heat`                | `status-heat`        | 294            | 195 to 545         | The same                                          |
| `day-closing`             | `status-closing`     | 290            | 195 to 545         | The same                                          |
| `day-routine`             | `status-routine`     | 290            | 195 to 545         | The same                                          |
| `day-unconfirmed`         | `status-unconfirmed` | 366            | 235 to 624         | The same                                          |
| `day-resting`             | `resting`            | 201            | 290 to 515         | The same, on a day that releases nothing          |
| `season-sheet-garden`     | `prototype`          | 148            | 55 to 811          | The date, the week counter and every when-label   |
| `task-detail`             | `sowing`             | 12             | 128 to 139         | The window bar's notch, which has stopped walking |
| `task-detail-expanded`    | `sowing`             | 12             | 128 to 139         | The same                                          |
| `diary-filed`             | `sowing`             | 80             | 103 to 271         | The month strip, the chapter and the entry's date |
| `garden-index`            | `prototype`          | 0              | none               | Nothing at all                                    |
| `garden-space`            | `prototype`          | 0              | none               | Nothing at all                                    |
| `garden-waiting`          | `waiting`            | 0              | none               | Nothing at all                                    |
| `garden-count`            | `prototype`          | 0              | none               | Nothing at all                                    |
| `garden-allotment`        | `prototype`          | 0              | none               | Nothing at all                                    |
| `garden-allotment-quiets` | `prototype`          | 0              | none               | Nothing at all                                    |
| `garden-crowded`          | `crowded`            | 0              | none               | Nothing at all                                    |
| `tasks`                   | None                 | 12             | 393 to 404         | The window bar's notch, still walking             |
| `diary`                   | None                 | 0              | none               | Nothing at all                                    |
| `season-sheet`            | None                 | 0              | none               | Nothing at all                                    |
| `notice-stale`            | None                 | 12             | 432 to 443         | The window bar's notch, still walking             |
| `notice-offline`          | None                 | 12             | 421 to 432         | The same                                          |

Five of those rows want a sentence each.

**The seven day surfaces are the change.**
Each one traded the band for the two hundred-odd rows under it moving up by the band's own height, which is what taking a block off the top of a stack looks like.
`day-frost` is the specimen: the first row that differs is 201, which is the top of the band's own card, and the last is 539, which is the foot of the frost card once it has moved up; above 201 the day's head, its weather line and its progress pips are byte for byte the same on both.

**The eight Garden tab surfaces did not move by a single pixel, and that is the proof the fix is narrow.**
`use-garden.harness.ts` already handed `gardenScreen` the fixture's own `HARNESS_TODAY` and `HARNESS_CLOCK` as arguments rather than reading a clock, so the Garden tab was the one place already right about the day.
The stand-in gives every other surface what that hook already had, and gives that hook nothing it did not have.

**`season-sheet-garden` changed more than the band.**
The sheet is drawn over the strip, so it never carried a band at all; what moved is the sheet's own arithmetic.
Before, the head read "Tue 25 May" and "week 5 of 26" and every row on the first screen of the sheet read `LATE`, because the app was measuring a fixture season against a real August.
After it reads "Thu 15 April" and "week 1 of 26", and the rows read `TODAY`, `BY SAT`, `BY SUN` and `BY TUE`, which is the ladder `season/sheet.ts` exists to pick from.
That surface has no register entry and no prototype counterpart, so nothing in the comparison sees it either way, but it is the clearest single picture of what the clock was costing.

**`diary-filed` files against the fixture's day now, and its register entry has been rewritten to say so.**
Before, the book held two chapters, `AUG` and `APR`, and the entry was filed under Sat 22 August because the day a job was done is read off the clock at the moment it is answered.
After, it holds one chapter, `APR`, and the entry is Thu 15 April.
The entry's own sentence said in as many words that the book files against the real date, so that sentence is now false and is replaced; the region, the seams and the verdict are untouched.

**The four twelve-row differences are the window bar's notch and only two of them are this change.**
On `task-detail` and `task-detail-expanded` the notch has stopped walking: `instantWithinDay` carries the time of day onto the day being shown, and that time of day is now the fixture's own rather than the hour the shutter went.
That is worth three thousandths of shape on both pairs, both still `matches`, and it takes the last clock dependence out of two pictures that pull request #248 had to delete two register entries over.
On `tasks`, `notice-stale` and `notice-offline` the notch is still walking, because none of the three names a fixture garden and all three therefore keep the real clock.
The two captures were taken about twenty minutes apart, which is the whole of the difference on those three, and their judged scores are identical to three places across it.

## Did any entry change meaning

One did, and it is `diary-filed`.
Its sentence claimed the entry is filed against the real date, which was a true statement about the old behaviour and is a false one about the new.
It is rewritten above the region rather than around it: the region, both seams and the authority are byte for byte what they were, and the verdict did not move.

The other two did not.
No seam moved on either task detail entry: the twelve rows that changed are 128 to 139, and the entry's own seam is at 164, so the notch is inside the excused region on both.
No region became stale anywhere, on either capture, in either palette.

## Keeping the control

`notice-stale` is the equivalent of `notice-offline`, and it already existed.
It is the one surface that asks for the stale-weather band by name, through `apps/app/src/notice.harness.ts`, which resolves the state off the `trellis.harness.notice.v1` mark and never off a season or a clock.
It names no fixture garden, so the stand-in leaves both its clock and its notice alone.

It still draws the band, on the real date, with the design system's due hue down the side of it: "I have not been able to check your weather since Saturday. This is what I knew then." over a Sat 22 August head.
The only rows that moved on it between the two captures are the same twelve of the notch.
So the stand-in took the band off the pictures that were never meant to have one and left it on the picture that was.

No control had to be added.

## The whole comparison, after

```
48 pairs judged, 40 of them matching.
4 pairs the register excused whole.
46 surfaces photographed with no counterpart to judge them against.
8 pairs drifted. This is a report rather than a gate, so that did not fail the run.
```

Exit 0.
The eight that drifted are `garden-index`, `garden-space`, `garden-allotment` and `onboarding-read-back`, each in both palettes.
Three of the four are Garden tab surfaces this change did not move by a single pixel, and the fourth is an onboarding screen that names no fixture garden at all, so this change neither caused them nor cleared them.
It is the same eight pull request #253 reported.

## Nothing was re-baselined

`pnpm shots baseline` needs the prototype source, which this machine does not have, and re-taking the reference pictures is the work this task unblocks rather than part of it.
`tools/visual-harness/baseline` is byte for byte what it was.
