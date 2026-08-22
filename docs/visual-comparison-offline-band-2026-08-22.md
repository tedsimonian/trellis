# The offline band the harness put on every picture

22 August 2026.
The run that took a false band off every app capture, and the re-measurement of every divergence-register entry that could have been read off a picture carrying it.

## What was wrong

The app asks one host whether anything answers, and on a phone that host is the Supabase address the bundle carries.
A page this harness serves cannot make that request: it is another origin, so the browser refuses it before it leaves and the app correctly reports that there is no signal here.
So the app was right and the picture was wrong, and every capture of the Tasks screen and of the Diary carried a band across the top of it reading "No signal here. This is what I knew on Saturday."

`apps/app/src/use-reachability.harness.ts` is the cure, and it states nothing.
It asks the host that served the page, which is the one true thing this environment can be asked about the network, through the same `probeHost` and the same timeout the phone uses.
A run whose dev server has gone still draws the band, because by then the band is true.

## How it was taken

Two captures of the app side at `fc48e82` on `develop`, one with the stand-in and one without, into two directories neither of which was cleared.

```
pnpm shots app --surface tasks,diary,diary-filed,season-sheet,task-detail,task-detail-expanded,day-frost,notice-offline --out <before> --port 19016
pnpm shots app --out <after> --port 19016
```

The prototype side is the committed baseline in `tools/visual-harness/baseline`, so both readings are of the same app pictures against the same drawings.
Every figure below came out of the harness's own `compare` over those two directories, with `DIVERGENCES` untouched between the two readings.
Nothing in `tools/visual-harness/src/thresholds.ts` was touched, and no register entry was edited before or during the measurement.

## Which entries could have been affected, and which could not

The band is drawn on two screens and no others.
`apps/app/src/screens/tasks-screen.tsx` and `apps/app/src/screens/diary-screen.tsx` are the only two files in the app that draw `NoticeStrip`, so a surface that is neither the Tasks screen nor the Diary could not have carried it whatever the probe answered.

That splits the eleven entries in two.

| Entry                  | Screen under it        | Could the band be in its picture |
| ---------------------- | ---------------------- | -------------------------------- |
| `tasks`                | Tasks                  | Yes, and it was                  |
| `diary`                | Diary                  | Yes, and it was                  |
| `diary-filed`          | Diary                  | Yes, and it was                  |
| `season-sheet`         | Tasks, under the sheet | Yes, and it was covered          |
| `task-detail`          | Task detail            | No                               |
| `task-detail-expanded` | Task detail            | No                               |
| `garden`               | Garden                 | No                               |
| `garden-purpose`       | Garden, a space        | No                               |
| `onboarding-shortlist` | Onboarding             | No                               |
| `onboarding-plants`    | Onboarding             | No                               |
| `signin`               | Sign-in                | No                               |

The four in the first group were re-measured off pictures rather than reasoned about, and so were the two task detail pairs, because both are reached by pressing a card on a Tasks screen that carried the band and a press onto a moved card is a real way to photograph the wrong thing.
The five onboarding, garden and sign-in entries were left: none of those screens draws the strip at all, three of them have no season on the device, and the sign-in one has no session.

## Entry by entry

Scores are the pair's own, over what the register left judgeable, and `inside` is what the excused region scores on its own.
Both palettes are stated because an entry can be stale in one and not the other.

| Entry                  | Palette | Judged shape, before and after | The excused region on its own, shape | The same region, colour |
| ---------------------- | ------- | ------------------------------ | ------------------------------------ | ----------------------- |
| `tasks`                | light   | 0.999 to 0.999                 | 0.538 to 0.588                       | 0.715 to 0.785          |
| `tasks`                | dark    | 1.000 to 1.000                 | 0.534 to 0.588                       | 0.894 to 0.938          |
| `diary`                | light   | 0.986 to 0.986                 | 0.655 to 0.696                       | 0.952 to 0.999          |
| `diary`                | dark    | 0.981 to 0.981                 | 0.645 to 0.689                       | 0.962 to 1.000          |
| `diary-filed`          | light   | 0.986 to 0.986                 | 0.642 to 0.669                       | 0.951 to 0.999          |
| `diary-filed`          | dark    | 0.981 to 0.981                 | 0.631 to 0.661                       | 0.961 to 1.000          |
| `season-sheet`         | light   | 1.000 to 1.000                 | 0.630 to 0.630                       | 0.972 to 0.972          |
| `season-sheet`         | dark    | 1.000 to 1.000                 | 0.698 to 0.698                       | 0.990 to 0.990          |
| `task-detail`          | light   | 0.925 to 0.925                 | 0.590 to 0.590                       | 0.999 to 0.999          |
| `task-detail`          | dark    | 0.922 to 0.922                 | 0.583 to 0.583                       | 1.000 to 1.000          |
| `task-detail-expanded` | light   | 0.925 to 0.925                 | 0.525 to 0.525                       | 0.999 to 0.999          |
| `task-detail-expanded` | dark    | 0.922 to 0.922                 | 0.515 to 0.515                       | 1.000 to 1.000          |

Every entry was `matches` before and `matches` after, and not one of the twelve readings was stale on either side.
The share each entry takes out of its picture did not move either: 85 per cent on `tasks`, 81 on the two diary entries, 96 on `season-sheet` and 80 on the two task detail ones.

## Where the two captures actually differ

Rows holding any pixel that changed between the two app pictures, read off the same files the table above was measured from.
Both palettes gave the same figures, so one column covers both.

| Surface                | Rows differing | First and last row | What moved                               |
| ---------------------- | -------------- | ------------------ | ---------------------------------------- |
| `tasks`                | 279            | 184 to 500         | The band, and the card under it moved up |
| `diary`                | 123            | 135 to 327         | The same                                 |
| `diary-filed`          | 150            | 135 to 370         | The same, with one entry filed           |
| `season-sheet`         | 0              | none               | Nothing at all                           |
| `task-detail`          | 12             | 128 to 139         | The window bar's notch                   |
| `task-detail-expanded` | 12             | 128 to 139         | The window bar's notch                   |
| `notice-offline`       | 12             | 421 to 432         | The window bar's notch                   |
| `day-frost`            | 74             | 201 to 471         | One band exchanged for another           |

Three of those rows want a sentence each.

`season-sheet` did not move by a pixel, in either palette.
The sheet is drawn over the whole screen and the band is under it, so that entry was never read off a picture carrying one and the two figures above it are the same number twice rather than a measurement that happened to agree.

The three twelve-row differences are the window bar's notch and not this change.
`instantWithinDay` carries the phone's own time of day onto the day being shown, so the notch walks along its track through the local day, which is the whole of what pull request #248 removed two register entries over: rows 128 to 140 is exactly the band those entries covered.
The two captures were taken twenty minutes apart, so the notch stands a few pixels apart in them.
Nothing in this change touches it, and the judged scores on both pairs are identical to three places across the move.

`notice-offline` is the control.
It is the one surface that asks for the offline band by name, through `apps/app/src/notice.harness.ts`, and it still draws it: the only rows that moved on it are the same notch.
So the stand-in took the band off the pictures that were never meant to have one and left it on the picture that was.

## Did any entry change meaning

No.
No seam moved, no sentence stopped being true, and no region became stale.

Every seam sits above where the band was drawn, and the row figures prove it rather than assert it: on `tasks` the first row that moved is 184 and the entry's own seams are 34 and 728, and on both diary entries the first row that moved is 135 where the seams are 68 and 728.
So the band was inside the excused region on every picture that carried one, and no entry was ever judging a region that held it.

What did change is what those excused regions were hiding.
Taking the band off moved `tasks` from 0.538 to 0.588 and `diary` from 0.655 to 0.696 on their own regions, and took the diary's colour inside from 0.95 to 1.00, which is the app and the drawing agreeing better once the app stops drawing a block the drawing has no answer for.
None of that reached a verdict, because none of it was being judged.
It would have if any of the four had ever been narrowed to a band around the top of the screen, and the re-baselining this unblocks is the other place it would have mattered: a reference refreshed off yesterday's pictures would have frozen the band in as correct.

## What this did not fix

**On a fixture garden the app still heads itself with a band, and it is now the stale-weather one.**
`day-frost` traded "No signal here. This is what I knew on Thursday." for "I have not been able to check your weather since Thursday. This is what I knew then.", and so did the other five status surfaces, `day-resting`, and every other surface standing on a fixture whose season is April 2027.

The cause is not the network.
A fixture pins its season to `HARNESS_TODAY`, which is 15 April 2027, and the app reads the real clock for what today is, so `noticeFor` compares a forecast eight months ahead of today against today and correctly reports that the weather has not been checked since.
It is the same shape of fault as the offline band, in the same strip, and it is a fixture disagreeing with the clock rather than a probe that cannot leave the page.

It is not folded in here because it is not small.
The cure is a stand-in for the clock that answers `HARNESS_CLOCK` wherever a surface names a fixture garden, which is reachable through the Metro seam even though pull request #248 recorded it as out of reach of the harness's own injection point.
Doing it would move `diary-filed`, whose register entry says in as many words that the book files against the real date, and both task detail pairs, whose window bar notch would stop walking.
So it wants its own measurement and its own authority.

None of the six status surfaces is judged against anything, so neither the register nor the exit code sees this.
A reviewer reading one of those pictures does.

## The guard against a stale exemption still fires

Proved the way pull request #248 proved it, by planting one and taking it out again.

A twelfth entry was added over `band(0, STATUS_BAR_STRIP)` on `tasks`, which is the strip at the head that both sides leave empty, and the run was made again over the same pictures:

```
tasks.light at 412: PLANTED FOR THE GUARD PROOF. ... [part of the picture, 4% of it, on pull request #1] STALE: this region now agrees
tasks.dark  at 412: PLANTED FOR THE GUARD PROOF. ... [part of the picture, 4% of it, on pull request #1] STALE: this region now agrees

Nothing drifted.
This run could not do its job, which fails it whatever --gate says.
```

Exit 1, on a run where nothing drifted, which is `runCouldNotDoItsJob` reading `staleEntries`.
The entry was then removed and the register is byte for byte what it was.
Nothing in `staleEntries`, `runCouldNotDoItsJob` or `register.ts` was touched by this change.

## The whole comparison, after

```
48 pairs judged, 40 of them matching.
4 pairs the register excused whole.
46 surfaces photographed with no counterpart to judge them against.
8 pairs drifted. This is a report rather than a gate, so that did not fail the run.
```

Exit 0.
The eight that drifted are `garden-index`, `garden-space`, `garden-allotment` and `onboarding-read-back`, each in both palettes, and not one of those screens draws the strip at all, so this change neither caused them nor cleared them.
