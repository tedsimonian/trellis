# Three chrome heights, measured off the pictures

`docs/visual-comparison-register-regions-2026-08-14.md` named three differences the divergence register had been hiding once it started judging regions instead of whole pictures.
This is the measurement of what fixing them did, taken on 2026-08-15.

Every figure below is a row of ink counted off a 412 by 760 capture, over columns 20 to 392, which is the screen gutter at both edges.
The app side was captured twice from the same tree, once with the fix stashed out and once with it in, so no picture on either side was taken against a different commit.
The prototype side is `pnpm shots proto` over `data/trellis-app-prototype/pulled`, which carries the escape route's own head inset as of the design push of 2026-08-15.

## How it was taken

```
pnpm shots proto --out <before> --surface tasks,diary,you,garden-space,onboarding-1,onboarding-2,onboarding-4,onboarding-5,onboarding-6,onboarding-7,plants
pnpm shots app   --out <before> --surface tasks,diary,you,garden,onboarding-live,onboarding-time,onboarding-question-1,onboarding-grow,onboarding-facing,onboarding-purpose,onboarding-shortlist,onboarding-plants,onboarding-town,onboarding-greenhouse
pnpm shots app   --out <after>  --surface <the same fourteen>
```

## 1. The tab bar

The app stood the current-tab mark in the flex column.
`.tabbar button::before` in `ds-shared.css` hangs it off the top edge at `position: absolute; top: 0`, so it costs neither its own 2dp nor the column's 4dp gap.
Standing it in the column cost both, which is the 6dp.

| Screen   | Bar hairline, before | After   | Drawing |
| -------- | -------------------- | ------- | ------- |
| `tasks`  | 670                  | **676** | 676     |
| `garden` | 670                  | **676** | 676     |
| `diary`  | 670                  | **676** | 676     |
| `you`    | 670                  | **676** | 676     |

Identical in both palettes on all four.
The mark itself moved with it: rows 679 and 680 before, rows 677 and 678 after, which is where the drawing puts it, and columns 45 to 66 on both sides.

## 2. The Diary's title

The Diary draws its own head rather than the shared `AppBar`, and it had drifted onto the sm step where `.appbar` draws the 2xs step.

| Band              | Before  | After     | Drawing |
| ----------------- | ------- | --------- | ------- |
| The title         | 52-75   | **44-67** | 44-67   |
| The line under it | 86-99   | 74-87     | 72-84   |
| The month strip   | 115-137 | 103-125   | 100-124 |

Identical in both palettes.
Four of the eight rows the line under the title had been out by were a spacing step between it and the title that `.appbar` does not draw; the remaining two are the type step.
The design system sets that line at 13px with the line height left to inherit, and no token step is that pair, so the app draws `bodyMedium` at 15 on 22 and the two rows are the difference between the two boxes.
That is the same gap four other cards already carry and it is the card's rather than the app's.

## 3. Onboarding's title

`Question` gave every title it drew `space.sm` on top.
Reading all nine titles in `scenario-onboarding.html` and the prototype's own nine: a title first in its block takes `margin: 0`, a title under a 40dp glyph takes `12px 0 0`, and a title under a label line takes `8px 0 0`.

The two list screens are top-anchored, so the whole 12 shows:

| Screen                 | Title, before | After       | Drawing |
| ---------------------- | ------------- | ----------- | ------- |
| `onboarding-shortlist` | 126-146       | **114-134** | 114-134 |
| `onboarding-plants`    | 126-152       | **114-140** | 114-140 |

The four centred screens carry the same margin inside a centred block, so half of it shows:

| Screen               | First ink, before | After   | Drawing |
| -------------------- | ----------------- | ------- | ------- |
| `onboarding-grow`    | 290               | **284** | 284     |
| `onboarding-facing`  | 150               | **144** | 144     |
| `onboarding-purpose` | 203               | **197** | 197     |
| `onboarding-time`    | 209               | **215** | 215     |

`onboarding-time` moved the other way because it had the gap twice: the glyph carried `marginBottom: space.sm` of its own as well as the title's, so its block stood 12dp taller than the drawing's and the centred stage put it 6dp high.
The glyph is drawn bare now, the way step 1 already drew its own.

All eight figures are identical in both palettes.

## What is still different, and why it is not fixed here

**`onboarding-live` is 2dp low**: 234 against the drawing's 232, before and after.
The title's own margin is right there and always was; the 2dp is the block being 4dp shorter than the drawing's, because the line under the title takes `space.sm` in the app and the drawing gives that one screen 16.

**The line under the title on the two list screens is 4dp low**: rows 160 to 175 against 156 to 171.
Same cause, the other way: those two screens give it 8.

That is one unconditional margin with the same shape as the title's, and the nine drawings do not agree on what it should be: step 1 draws 16, the four centred questions and step 6 draw 12, and the two list screens draw 8.
Six of the nine draw the 12 the app draws everywhere.
Choosing between them is the design system's to settle, the way it settled the title inset on 2026-08-15, so it is reported rather than guessed at.

## The register's own seams

Four constants in `tools/visual-harness/src/divergences.ts` were measurements of the differences above, so all four were re-measured rather than left saying what is no longer true.

| Constant               | Was | Is  |
| ---------------------- | --- | --- |
| `TAB_BAR_TOP`          | 670 | 676 |
| `DIARY_TITLE_FOOT`     | 76  | 68  |
| `SHORTLIST_TITLE_FOOT` | 147 | 135 |
| `PLANTS_TITLE_FOOT`    | 164 | 141 |

Each is still the first row below the band its entry is about that neither side draws in.
No threshold was touched, no entry was widened, and no entry gained or lost its authority.

## The checked-in prototype pictures

`tools/visual-harness/baseline` held the escape route at the 8dp head the design system corrected on 2026-08-15, so a run against it would have judged a correct app against a drawing that no longer exists.
`plants.light.proto.png` and `plants.dark.proto.png` are refreshed from the fresh pull and nothing else is.
That the rest are untouched is measured rather than assumed: a fresh `pnpm shots proto` over the same eleven surfaces reproduces the checked-in picture byte for byte on nine of them.
The tenth is `onboarding-4`, which differs by 1,845 samples in rows 295 to 364 and nowhere else, over the compass rings.
The prototype's own source differs from its pre-push copy in one line and that line is the escape route's padding, so the compass is a capture that does not settle to the same pixels rather than a drawing that changed, and it is left alone.
