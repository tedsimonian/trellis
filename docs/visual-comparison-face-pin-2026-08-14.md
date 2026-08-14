# What pinning the sans face moved

`pnpm shots compare` was measuring itself.
Neither side of a pair names a file for its text, so each resolved a family name against whatever this machine has installed, and the two landed on two different faces.
`tools/visual-harness/src/pinned-face.ts` closes that by serving one committed file to both pages.

This is the measurement of what closing it did, taken on 2026-08-14 on `develop` at `ba1c03c`.
It is evidence, not a threshold: nothing in `tools/visual-harness/src/thresholds.ts` was touched, and `docs/visual-comparison-2026-08-14.md` is still where the three thresholds come from.

## How it was taken

Two whole runs on one machine within an hour of each other, on the same commit, with nothing else changed.

```
pnpm shots proto --out shots-before   # the wiring stashed out
pnpm shots app   --out shots-before
pnpm shots compare --out shots-before

pnpm shots proto --out shots-after    # the wiring restored
pnpm shots app   --out shots-after
pnpm shots compare --out shots-after
```

The committed baseline in `tools/visual-harness/baseline` was refreshed from the second run, and a comparison that reads it rather than a freshly captured prototype reproduces every figure below exactly.

## The face, measured on four strings

Ink extents off the pictures themselves, at steps both sides declare identically, on the same pair of surfaces the finding used.
The prototype's `onboarding-2` against the app's `onboarding-grow`, in the light palette.

| String                 | Step                    | Before, prototype | Before, app | Before ratio | After, prototype | After, app | After ratio |
| ---------------------- | ----------------------- | ----------------- | ----------- | ------------ | ---------------- | ---------- | ----------- |
| `Where will you grow?` | `actionTitle` 28/34/700 | 325 x 28          | 275 x 26    | 0.85         | 254 x 27         | 253 x 27   | 1.00        |
| `In a greenhouse`      | `titleMedium` 17/23/600 | 151 x 18          | 126 x 15    | 0.83         | 118 x 15         | 118 x 15   | 1.00        |
| `Indoors`              | `titleMedium` 17/23/600 | 70 x 14           | 60 x 12     | 0.86         | 56 x 12          | 55 x 12    | 0.98        |
| `2 OF 7`               | `labelSmall` 12/15/700  | 47 x 9            | 41 x 9      | 0.87         | 39 x 9           | 39 x 9     | 1.00        |

Every ink height agrees after the pin and three of the four disagreed before it.
The widths are within one pixel, which is the sub-pixel rounding of one glyph edge rather than a difference.

## The serif is the control, and it did not move

`The garden` on `garden-index`, in the light palette, which is a display step and therefore the bundled serif on both sides.

|           | Before                          | After                           |
| --------- | ------------------------------- | ------------------------------- |
| Prototype | 124 x 24 at x 20..143, y 44..67 | 124 x 24 at x 20..143, y 44..67 |
| App       | 125 x 24 at x 20..144, y 44..67 | 125 x 24 at x 20..144, y 44..67 |

Identical, glyph run for glyph run.
That is the point of the control: the pin reaches the sans and nothing else.

## Every judged pair, before and after

Sorted by how far the shape score moved.

| Surface                         | Shape before | Shape after | Move   | Colour before | Colour after | Cells before | Cells after |
| ------------------------------- | ------------ | ----------- | ------ | ------------- | ------------ | ------------ | ----------- |
| `onboarding-time.light`         | 0.616        | 0.687       | +0.071 | 0.966         | 0.953        | 46%          | 39%         |
| `onboarding-time.dark`          | 0.616        | 0.687       | +0.071 | 0.995         | 0.994        | 44%          | 36%         |
| `you.dark`                      | 0.783        | 0.826       | +0.043 | 0.995         | 0.989        | 27%          | 23%         |
| `you.light`                     | 0.786        | 0.828       | +0.042 | 0.994         | 0.988        | 28%          | 23%         |
| `onboarding-facing.dark`        | 0.735        | 0.761       | +0.026 | 0.991         | 0.992        | 32%          | 29%         |
| `onboarding-facing.light`       | 0.735        | 0.760       | +0.025 | 0.956         | 0.958        | 35%          | 32%         |
| `onboarding-found.dark`         | 0.707        | 0.730       | +0.023 | 0.987         | 0.985        | 37%          | 34%         |
| `onboarding-found.light`        | 0.709        | 0.730       | +0.021 | 0.950         | 0.933        | 39%          | 37%         |
| `garden-index.dark`             | 0.625        | 0.645       | +0.020 | 0.959         | 0.962        | 50%          | 48%         |
| `garden-index.light`            | 0.654        | 0.673       | +0.019 | 0.920         | 0.926        | 50%          | 48%         |
| `onboarding-live.dark`          | 0.819        | 0.838       | +0.019 | 0.990         | 0.992        | 22%          | 18%         |
| `onboarding-live.light`         | 0.821        | 0.839       | +0.018 | 0.992         | 0.994        | 21%          | 18%         |
| `onboarding-read-back.dark`     | 0.568        | 0.585       | +0.017 | 0.916         | 0.915        | 59%          | 57%         |
| `onboarding-read-back.light`    | 0.624        | 0.641       | +0.017 | 0.399         | 0.387        | 68%          | 68%         |
| `garden-purpose.dark`           | 0.675        | 0.690       | +0.015 | 0.994         | 0.994        | 37%          | 36%         |
| `garden-purpose.light`          | 0.673        | 0.687       | +0.014 | 0.954         | 0.951        | 40%          | 38%         |
| `onboarding-purpose.light`      | 0.629        | 0.641       | +0.012 | 0.946         | 0.944        | 45%          | 44%         |
| `onboarding-purpose.dark`       | 0.631        | 0.643       | +0.012 | 0.991         | 0.991        | 43%          | 42%         |
| `signin.light`                  | 0.792        | 0.804       | +0.012 | 0.941         | 0.941        | 29%          | 27%         |
| `signin.dark`                   | 0.762        | 0.772       | +0.010 | 1.000         | 1.000        | 30%          | 28%         |
| `onboarding-grow.light`         | 0.767        | 0.776       | +0.009 | 0.946         | 0.946        | 30%          | 29%         |
| `onboarding-grow.dark`          | 0.769        | 0.778       | +0.009 | 0.989         | 0.989        | 27%          | 26%         |
| `garden-space.dark`             | 0.607        | 0.615       | +0.008 | 0.811         | 0.822        | 59%          | 58%         |
| `garden-space.light`            | 0.670        | 0.676       | +0.006 | 0.558         | 0.561        | 61%          | 61%         |
| `garden-allotment.light`        | 0.640        | 0.644       | +0.004 | 0.509         | 0.541        | 67%          | 66%         |
| `garden-allotment.dark`         | 0.603        | 0.604       | +0.001 | 0.725         | 0.728        | 60%          | 58%         |
| `garden-allotment-quiets.light` | 0.639        | 0.640       | +0.001 | 0.719         | 0.786        | 65%          | 61%         |
| `garden-allotment-quiets.dark`  | 0.604        | 0.604       | +0.000 | 0.768         | 0.770        | 54%          | 54%         |
| `garden.light`                  | 0.644        | 0.642       | -0.002 | 0.427         | 0.482        | 67%          | 64%         |
| `garden.dark`                   | 0.625        | 0.622       | -0.003 | 0.699         | 0.704        | 57%          | 57%         |
| `onboarding-plants.dark`        | 0.589        | 0.585       | -0.004 | 0.991         | 0.975        | 49%          | 51%         |
| `onboarding-plants.light`       | 0.576        | 0.571       | -0.005 | 0.945         | 0.746        | 53%          | 64%         |

Twenty-seven of the thirty-two went up, four went down and one did not move.

## What that says about the old numbers

**The most of it was font on the surfaces that are mostly words.**
`onboarding-time` moved furthest, +0.071 in both palettes, and it is a screen of three long banded choices and nothing else.
`you` is next at +0.043, and it is a list of rows of text.
`onboarding-facing`, `onboarding-found` and `onboarding-live` follow, and each is one heading, one sentence and a control.
On those five, a real share of what the old score called a difference was the two sides drawing the same words at two widths.

**The least of it was font on the surfaces that are mostly drawing.**
`garden-allotment` and `garden-allotment-quiets` moved by 0.001 or less, and `garden` and `garden-space` by under 0.01.
Those pictures are plot scenes, container tiles and plant glyphs, so almost none of their area is text and almost none of their old score was this.
Their difference was real before and is real now, which is what makes the Garden family the right place for the next round of work.

**Four went down, and all four are small.**
`garden.light` and `garden.dark` by 0.002 and 0.003, and `onboarding-plants` by 0.004 and 0.005.
A score going down is information rather than a regression: with the type metrics now agreeing, a block that used to be compared against a differently wrapped block is compared against the right one, and where the app and the prototype genuinely draw different content that lands as a cleaner disagreement.
`onboarding-plants` is the clearest case, and it is the pair the difference inventory already named as excused on the same grounds `onboarding-shortlist` is: the prototype draws forty crops and the app draws six.
Its colour score fell from 0.945 to 0.746 and its drifted cells rose from 53 to 64 per cent for the same reason, because colour is measured only where the shape agrees and the region where it agrees has changed.

## The thresholds were not touched, and nothing here says they should be

No figure in this run crosses either floor.
Every one of the thirty-two pairs was below the shape floor of 0.86 before and is below it after, so the verdict on every pair is unchanged and no pair passes or fails because of this.

The calibration behind those floors is also not undermined by it.
`docs/visual-comparison-2026-08-14.md` measures one product against itself, app surface against app surface, so both sides of every calibration pair were always drawn in one face.
Re-reading that calibration in the pinned face is worth doing before either floor is next argued about, but it is a separate change with its own evidence, which is why it is not in this one.
