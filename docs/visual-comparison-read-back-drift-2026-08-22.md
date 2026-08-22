# Why `onboarding-read-back` drifted, and what is still open on it

A scout report, taken into the repository on 22 August 2026 because the register of
known-wrong surfaces in `tools/visual-harness/README.md` cites it as the evidence
behind two entries and evidence a reader cannot reach is not evidence.

**Read section 1 and 2 as history.** They describe a defect in the read-back's
figures table that pull request #247 has since fixed: one component now draws that
table and it draws its furniture. What is still live is section 5, the question of
how a measurement is marked out, and the note at the end about the verdict's
promise. Both are with the captain under hold key `onboarding-readback-figures-table`.

Everything below is the report as it was written, unchanged.

---

# Why `onboarding-read-back.light` drifts

A scout report on the one drifting pair the design audit did not account for.

Written 22 August 2026, against `origin/develop` at `792dd33`, re-measured at that tip.
Read-only against the design project: four `DesignSync` reads, no write.
The app was patched five times inside a disposable worktree to run controlled experiments, and every patch was reverted; nothing is committed and no pull request exists.

## The short answer

**Both sides are wrong, in different ways, and neither explanation on its own accounts for the 0.851.**

The audit's sentence about this pair was "the app is in feet and inches because the garden is in Minneapolis and the United States default is imperial; the prototype is in metres. Nobody would call it wrong. Leave it."
That is true and it is not the whole cause.
Hidden underneath the unit difference is a **real app defect that the audit did not see and no walkthrough has ever reported**: the read-back's figures table drops the design system's own `table.data` furniture.

Three things are settled by the evidence.

1. **The app draws no rule between the read-back's rows.** `ds-shared.css` puts `border-bottom: 1px solid var(--border-hairline)` on every `table.data td`, `scenario-four-questions.html` draws this screen with `<table class="data">` inside its phone specimen, and the frozen prototype draws all five rules. The app draws none. It also halves the cell's vertical padding, from the class's 8px to `space['2xs']`, which is 4. The result is a card 55dp shorter than the drawing of it.
2. **The app's own `apps/app/src/ui/figures-table.tsx` already draws that hairline and that padding for the same class.** So this is not the app disagreeing with the design system on principle; it is one screen having hand-rolled a second copy of a component that already exists and having lost half of it.
3. **The prototype is stale in a seventh place too, and in the ordinary way.** It draws the table at the card's own 14px documentation literal where the token scale's nearest step is `bodyMedium` at 15/22. Measured on five independent strings, every prototype string is 6.3 to 7.3 per cent narrower than the app's, against the 7.14 per cent that 15 over 14 predicts. Under the repository's standing rule that the scale beats a card literal, the app is right and the prototype is behind.

And one thing is **not settled and belongs to the captain**: the card marks a measurement with `<b>`, which is weight, and draws the whole table in `text.primary`.
The app marks it with ink instead, drawing the row name in `text.secondary` and the figure in `text.primary` at one weight throughout.
That is the standing `onboarding-readback-figures-table` question, now measured rather than suspected, and I have registered it as a hold rather than guessing.

**The pair must not be re-baselined as it stands.**
A re-baseline against the app would freeze the missing hairline as correct, and it is the only place in the whole comparison where the product's figures table is judged against a drawing of it at all: on `task-detail`, the register excuses everything from the instruction down, which is exactly where that table sits.

## How to reproduce

```
$ git fetch origin develop && git checkout -B scout/read-back-drift origin/develop
$ git log --oneline -1
792dd33 docs: reconcile the agent documents with what develop actually holds (#244)

$ pnpm shots app --surface onboarding-read-back --out <fresh dir> --port 8791 --face-port 8792
onboarding-read-back.light  17.6s  reach 13.4s (1 look) · drawn 0.3s (1 look) · still 0.7s (0 changes)
onboarding-read-back.dark   10.3s  reach  5.9s (1 look) · drawn 0.4s (1 look) · still 0.8s (0 changes)

$ pnpm shots compare --surface onboarding-read-back --out <same dir>
onboarding-read-back.light   412  shape 0.851  colour 0.952  cells  23%  judged 100%  drifted   rows 204 to 756
onboarding-read-back.dark    412  shape 0.866  colour 0.995  cells  17%  judged 100%  matches   rows 204 to 756
```

That reproduces walkthrough ten and the 21 August audit to three decimal places.
The ready window on `develop` is already 600 seconds (`RENDER_TIMEOUT_MS` and `SERVER_START_TIMEOUT_MS` in `tools/visual-harness/src/app-web.ts:160` and `:212`), so the brief's warning about 300 is out of date; both captures ran first time.

**The dark half is not a passing pair.**
It carries the same difference in the same box, rows 204 to 756, and scores 0.866 against a floor of 0.860 (`STRUCTURE_FLOOR` in `tools/visual-harness/src/thresholds.ts`).
The light and dark halves are one difference, six thousandths apart on the threshold.
Treating dark as clean and light as drifted is an artefact of where the floor happens to sit.

## Where the difference is

`scoreInside` over five bands of the same pair, using the harness's own measure:

| Band                                             | light shape | dark shape |
| ------------------------------------------------ | ----------- | ---------- |
| the whole picture                                | 0.851       | 0.866      |
| rows 0 to 203, the back control and the step bar | **1.000**   | **1.000**  |
| rows 204 to 540, the card                        | **0.649**   | **0.685**  |
| rows 540 to 640, the empty ground under it       | **1.000**   | **1.000**  |
| rows 640 to 812, the two controls                | 0.982       | 0.981      |

The chrome is perfect on both sides, the ground under the card is perfect, and the two controls are within two hundredths.
**The card is the entire difference**, and the 0.982 on the controls is one row of subpixel offset on the word `Change something`.

## What differs inside the card, figure by figure

All figures are pixel rows and columns off the two 412 by 812 captures, light palette, measured with a scanline over the card's own fill colour.
Prototype is `tools/visual-harness/baseline/onboarding-3-read-back.light.proto.png`.
App is the capture above.

| Element                       | Prototype                                                        | App on develop                                       |
| ----------------------------- | ---------------------------------------------------------------- | ---------------------------------------------------- |
| card box                      | rows 207 to 531, 325 tall                                        | rows 234 to 503, **270 tall**                        |
| card box, horizontally        | x 18 to 393 with its shadow                                      | x 20 to 391                                          |
| card content column           | x 40 to 374                                                      | x 40 to 374, **identical**                           |
| heading `Here is what I have` | ink rows 226 to 240, x 41 to 203                                 | ink rows 252 to 266, x 41 to 203, **identical size** |
| row text, ink tops            | 259, 297, 334, 371, 408                                          | 290, 320, 350, 380, 410                              |
| row pitch                     | **37dp**                                                         | **30dp**                                             |
| rules between rows            | **five**, at rows 284, 321, 358, 395, 433, x 40 to 374           | **none**                                             |
| rule colour                   | rgb(224, 214, 198), which is `border.hairline` `#E0D6C6` exactly | absent                                               |
| row name column starts        | x **52**                                                         | x **40**                                             |
| answer column starts          | x **226**                                                        | x **213**                                            |
| verdict line                  | ink rows 451, 473, 498, **three lines**                          | ink rows 448, 470, **two lines**                     |
| verdict line pitch            | 22dp                                                             | 22dp, **identical**                                  |

The card's own content box, its heading step and its verdict line pitch already agree exactly.
Everything that disagrees is the table between them.

### 1. The row hairline. The app is wrong.

`ds-shared.css`, in the block that also declares `.panel` and `pre.code`:

```css
table.data {
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
}
table.data th,
table.data td {
  text-align: left;
  padding: 8px 12px;
  border-bottom: 1px solid var(--border-hairline);
  vertical-align: top;
}
```

`scenario-four-questions.html` draws this screen, inside a real `.phone-shell`, as:

```html
<div class="card ruled growth">
  <h5 class="t-titleLarge">Here is what I have</h5>
  <div class="scroller">
    <table class="data">
      <tbody>
        <tr>
          <td>Two raised beds</td>
          <td class="num"><b>1.5 m</b> by <b>0.6 m</b></td>
        </tr>
        <tr>
          <td>Soil depth</td>
          <td class="num"><b>35 cm</b></td>
        </tr>
        <tr>
          <td>Growing area</td>
          <td class="num"><b>0.9 m&sup2;</b> each</td>
        </tr>
        <tr>
          <td>Shaded from</td>
          <td>one side</td>
        </tr>
        <tr>
          <td>Overhead</td>
          <td>open sky</td>
        </tr>
      </tbody>
    </table>
  </div>
  <p class="caption" style="margin-top:12px">Deep enough for everything on your list. ...</p>
</div>
```

So the card asks for a hairline under all five rows, the last one included, and the prototype draws all five.
The app draws none, at `apps/app/src/screens/onboarding/space.tsx:77`.

The app's own second implementation of the same class draws it, at `apps/app/src/ui/figures-table.tsx:99`:

```ts
// A hairline under every row, which is the whole of the table's furniture.
// `table.data td` draws it under each cell and nothing draws a vertical.
row: {
  borderBottomColor: color('border.hairline', scheme),
  borderBottomWidth: tokens.border.hairline,
  flexDirection: 'row',
  gap: tokens.space.sm,
  paddingVertical: tokens.space.xs,
},
```

**The colour term proves it rather than merely suggesting it.**
Adding the hairline moved the light pair's colour score from 0.952 to **0.999**, and the pixels I added read rgb(224, 214, 198) in light and rgb(45, 41, 35) in dark, which are `border.hairline` `#E0D6C6` and `#2d2923` from `tokens.json` to the digit, and which are byte for byte what the prototype draws in those rows.
The missing hairline was the whole of the pair's colour difference.
That is not something a stale prototype could produce.

### 2. The cell's vertical padding. The app is wrong.

`table.data td` is `padding: 8px 12px`, and 8 is `space.xs`.
`space.tsx:81` writes `paddingVertical: tokens.space['2xs']`, which is 4.
`figures-table.tsx:104` writes `paddingVertical: tokens.space.xs`, which is 8.

The measured pitch confirms the arithmetic.
`bodyMedium` is 15 over 22, so `22 + 4 + 4 = 30`, and the app's measured pitch is exactly 30.
With the class's own padding and its hairline it is `22 + 8 + 8 + 1 = 39`.
The prototype's 37 is `20.3 + 8 + 8 + 1`, where 20.3 is 14px at the `1.45` line height `.screen` sets.

### 3. The type step. The prototype is stale, in the ordinary way.

Five strings appear word for word on both sides, so their widths are directly comparable.

| String            | Prototype width | App width | Ratio |
| ----------------- | --------------- | --------- | ----- |
| `Two raised beds` | 102 px          | 109 px    | 1.069 |
| `Soil depth`      | 62 px           | 66 px     | 1.065 |
| `Growing area`    | 82 px           | 88 px     | 1.073 |
| `Shaded from`     | 80 px           | 85 px     | 1.063 |
| `Overhead`        | 59 px           | 63 px     | 1.068 |

15 over 14 is 1.0714.
Both sides are served the same pinned Roboto variable face out of one file (`tools/visual-harness/src/pinned-face.ts`), so face substitution is ruled out by construction; this is a font size difference and nothing else.

`table.data { font-size: 14px }` is a documentation literal, and the token type scale publishes no 14px step.
`bodyMedium` is 15 over 22 and its usage string reads "Secondary prose and card bodies".
`AGENTS.md` states the rule outright: "Where the card and the scale disagree, the scale wins."
So the app is right here and the prototype is behind, and a perfectly conformant app will always draw a 39dp row against the prototype's 37.

### 4. The cell's horizontal padding. Open, and the app is at least self-consistent.

`table.data td` is `padding: 8px 12px`, so in a browser the first column's text is inset 12 from the table edge and the second column's text is inset 12 from its own column box.
The prototype draws exactly that: names at x 52 where the heading is at x 41, and answers at x 226.
Both app implementations read the 12 as an inter-column gap instead, `gap: tokens.space.sm`, and inset neither cell, so names sit at x 40 and answers at x 213.

The app's own column boxes are otherwise correct.
Two equal flex shares with a 12dp gap inside a 334dp content column put the second box at x 214, and the browser's proportional split puts it at x 214 as well.
So the only thing moving the text is the 12dp cell padding.

This is part of the same open question as 5 below, because it is the same class, the same component and the same reviewer.

### 5. How a measurement is marked out. Open, and it belongs to the captain.

Sampled ink, light palette:

| String               | Prototype                                 | App                                                 |
| -------------------- | ----------------------------------------- | --------------------------------------------------- |
| `Soil depth`         | rgb(25, 23, 21), `text.primary`           | rgb(82, 77, 70), `text.secondary`                   |
| the figure beside it | rgb(25, 23, 21), `text.primary`, **bold** | rgb(25, 23, 21), `text.primary`, **regular weight** |
| `Overhead`           | `text.primary`                            | `text.secondary`                                    |
| `open sky`           | `text.primary`                            | `text.secondary`                                    |

The dark palette reads the same way: the prototype puts both cells at `#f1eadf`, and the app puts the row name at `#bdb5a9`.

The card explains both halves.
`table.data` sets no colour at all, so inside `.screen`, which sets `color: var(--text-primary)`, every cell inherits primary ink.
The mark is `<b>`, which inside `table.data` is the browser's own bold at weight 700, and a zoomed crop of `Soil depth  35 cm` shows the prototype's figure plainly bolder than its row name while the app's is the same weight throughout.

**A second card draws the same table the same way.**
`timeline-task-detail.html` writes its figures as `<tr><td>How deep</td><td class="num"><b>13 mm</b></td></tr>`, with no colour rule and the same `<b>`.
So two independent cards specify primary ink in both cells with the figure marked by weight, and the app's `FiguresTable` disagrees with both, at `figures-table.tsx:70` and `:88`.

The app's reasoning is written down and it is not silly.
`figures-table.tsx:65` says "Primary ink is what marks it out of the row, which is the treatment the shared stylesheet gives `b` inside its own prose: the ink comes up and the step stays where it is. A weight nobody declared would be a step this system does not carry."
The first half of that is half right: `.caption b` really does raise the ink, but it also sets `font-weight: 600`, so even the rule the app cites moves the weight.
The second half is a genuine gap.
The type scale has no 15 over 22 at weight 600; the nearest is `titleSmall` at 15 over 21 weight 600, whose usage string names the label on a secondary control.
Following the card literally therefore needs a step the system does not publish, which is a design-system extension and the captain's call.

Registered as hold key `onboarding-readback-figures-table`, which is the key the 21 August audit already used for this question.

### 6. The words. Neither side is wrong; the fixture and the drawing describe different gardens.

| Row          | Prototype                                                                                          | App                                                                          |
| ------------ | -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| bed size     | `1.5 m` by `0.6 m`                                                                                 | `4.5 ft` by `3 ft`                                                           |
| soil depth   | `35 cm`                                                                                            | `10 in`                                                                      |
| growing area | `0.9 m²` each                                                                                      | `1.5 yd²` each                                                               |
| verdict      | "Deep enough for everything on your list. The deepest rooting one is the cherry tomato, at 31 cm." | "That is shallow for the deepest rooting crops. The cantaloupe wants 24 in." |

This is the harness fixture, and it says so itself at `apps/app/src/onboarding/use-onboarding.harness.ts:97`:

> **The bed those three indices draw is an imperial one**, because the table they index is chosen by the seeded garden's own country and that garden is in Minneapolis. ... Until 18 August 2026 this caption claimed a metric bed "deep enough for everything the shortlist offers", which was the bed the prototype draws rather than the bed this fixture shows.

The verdict's third line is what makes the prototype's card 22dp taller than a corrected app's would be, and because the card is vertically centred in the stage on both sides, that difference moves every row on the screen.
This is the same class of problem the 21 August reference report recorded as its item 3.4 for the garden pairs: the app's harness fixtures were cut to mirror the prototype, and where they no longer do, the pair differs before a pixel is compared.

## The experiments, and the uncomfortable result

I patched the app five ways inside the worktree, captured and scored each, then reverted.
Every capture went into its own fresh directory; nothing was deleted.

| Variant            | What changed                                 | light shape | light colour | dark shape | dark colour |
| ------------------ | -------------------------------------------- | ----------- | ------------ | ---------- | ----------- |
| develop, `792dd33` | nothing                                      | **0.851**   | 0.952        | **0.866**  | 0.995       |
| A                  | hairline plus `paddingVertical: space.xs`    | 0.841       | **0.999**    | 0.861      | **0.999**   |
| B                  | A plus `paddingLeft: space.sm` on both cells | 0.842       | 0.999        | 0.861      | 0.999       |
| C                  | B plus `rows` margin dropped to 0            | 0.830       | 0.999        | 0.856      | 0.999       |
| D                  | C without the cell inset                     | 0.829       | 0.999        | 0.854      | 0.999       |

**The shape figure falls as the app gets more correct.**
That result is not noise and it is worth stating plainly, because anybody who fixes this and re-runs the comparison will see it and think they broke something.

Two things cause it, and both are measurable.

**The content difference forces a vertical offset that no furniture fix can remove.**
The app's verdict is two lines and the prototype's is three, so a corrected app's card is still about 18dp shorter, and both cards are centred, so every row lands off its counterpart.
On develop the app's five rows sit at +31, +23, +16, +9 and +2 rows from the prototype's; after the fix they sit at +8, +9, +11, +13 and +15.
The mean absolute offset barely moves, from 16.2 to 11.2, but the develop version happens to straddle the prototype's rows while the corrected one sits uniformly below them.

**A rule drawn in the wrong place costs a structural measure more than a rule not drawn at all.**
Five 335px-wide hairlines are strong edges, and once they exist they land 8 to 15 rows from the prototype's, which local structural similarity punishes harder than their absence.

**The right measurement shows the fix working.**
With each row registered on its own top, so the vertical offset is taken out, the name column, whose five strings are word for word identical on both sides, goes from a mean of 0.630 on develop to 0.703 with the cell inset added, and every one of the five rows improves:

```
develop   row1 0.559  row2 0.671  row3 0.620  row4 0.593  row5 0.706
variant B row1 0.591  row2 0.757  row3 0.690  row4 0.699  row5 0.777
```

That column never reaches 0.9 even so, and cannot, because of difference 3: every glyph in it is 7 per cent wider in the app than in the prototype.

**The conclusion the numbers force**: `pnpm shots compare` cannot arbitrate this pair in either direction while the two sides describe different gardens.
It reported drift for a real reason, and its own figure is the wrong instrument for deciding whether the reason has been dealt with.

## If the app is fixed, exactly what changes

One file, `apps/app/src/screens/onboarding/space.tsx`, in `createStyles`.
This is the minimal version, the one that leaves the two open questions untouched and only brings the read-back into line with the app's own `FiguresTable`:

```diff
     row: {
       alignItems: 'baseline',
+      borderBottomColor: color('border.hairline', scheme),
+      borderBottomWidth: tokens.border.hairline,
       flexDirection: 'row',
       gap: tokens.space.sm,
-      paddingVertical: tokens.space['2xs'],
+      paddingVertical: tokens.space.xs,
     },
```

`color` and `tokens` are already imported in that file, so nothing else moves.

Two consequences a follow-up task needs to know before it starts.

**The `rows` block's own margin is then double-counted.**
`space.tsx:89` carries `rows: { marginTop: tokens.space.xs }`, which was standing in for the padding the row did not have.
The card puts the table flush under the `h5` and lets the first cell's own 8px top padding be the whole gap.
Measured: the prototype's gap from heading ink to first row ink is 33dp; with the row padding added and the block margin left in place the app draws 42dp, and with the block margin dropped to zero it draws 34dp.
So the block margin should go when the row gains its own padding.

**Do not fix it by adding a `borderBottom` to a hand-rolled row a second time.**
The real repair is that `apps/app/src/ui/figures-table.tsx` already is this component, and `space.tsx` reimplemented it because `TableFigure` models an answer as one figure plus one trailing qualifier, which cannot express `1.5 m` **by** `0.6 m`.
Widening `TableFigure` so the figure side is the read-back's own `AnswerRun[]`, then deleting the local `row`, `rowName`, `rowValue` and `rowValueMeasured` styles, removes the class of defect rather than this instance of it, and it puts the two open questions in one place where the captain's answer lands once.
`apps/app/src/screens/place-screen.tsx:137` is the third caller and gets the answer for free.

**No test changes are needed for the minimal fix.**
`apps/app/src/screens/onboarding/read-back.test.tsx` asserts the flex shares, the absence of a right flush, the marking ink and the single type step.
Nothing in it reads the border or the padding, so the fix lands green and the follow-up should add an assertion that the row carries `border.hairline` at `tokens.border.hairline`, in both palettes, the way `figures-table` should be covered too.

## What I could not settle

**Whether the figure is marked by weight or by ink**, and with it whether the row name sits in `text.primary` as both cards draw it or in `text.secondary` as both app implementations draw it, and whether the class's 12dp cell padding is per-cell padding or an inter-column gap.
These are one component's treatment and they need one answer.
What would settle it is a sentence from the captain plus, if the answer is weight, a published type step at 15 over 22 weight 600, because the scale does not carry one today.
Registered as hold `onboarding-readback-figures-table`.

**Whether the read-back's verdict should read the whole catalogue or the gardener's shortlist.**
The card writes "Deep enough for everything on **your list**", and `apps/app/src/onboarding/read-back.ts:210` reads every curated record instead, because at step 3.8 no list exists yet.
I did not chase this, because it changes no pixel of the drift and it is a copy question rather than a layout one.
Flagging it only because the two sentences make different promises, and somebody reading the card and the code side by side will notice.

## What I recommend

**Do not let `trellis-shots-baseline-on-the-app` re-baseline this pair yet.**
The missing hairline is a real defect, it is invisible to every other pair in the comparison, and a re-baseline makes it correct by definition.
`task-detail` is the only other surface where the product's figures table is drawn, and the register excuses everything from the instruction down (`tools/visual-harness/src/divergences.ts:318`), so that table has never been judged against a drawing of it at all.
This pair is the only place the comparison can see it.

**Order of work.** Fix the hairline and the padding first, because they need no decision from anybody. Then re-baseline. Then answer the marking-device question, because its answer changes the same lines again.

**Then retire the pair, do not keep chasing its score.**
Once the app draws the card's furniture, what is left between the two pictures is a metric bed against an imperial one and a two-line verdict against a three-line one, and the fixture's own comment says the prototype's bed is one no gardener can now describe.
Either re-cut the fixture against the card, which is the same work the reference report costed for the garden pairs, or excuse the card's interior with a register entry that names the unit difference and the verdict's line count and leaves the chrome, the controls and the card box judged.
The second is cheap, honest and available today.
The first is better and belongs with whatever settles the garden fixtures.

## Appendix: what was run

All from the worktree at `792dd33`.

- `pnpm shots app --surface onboarding-read-back --out <fresh dir> --port 8791 --face-port 8792`, five times, once per variant, each into its own `mktemp -d`.
- `pnpm shots compare --surface onboarding-read-back --out <same dir>`, five times.
- Scanline measurement of both rasters through `tools/visual-harness/src/raster.ts`, for the ink bands, the column runs, the rule rows and the sampled colours.
- `scoreInside` and `comparePair` from `tools/visual-harness/src/measure.ts`, for the band decomposition, the registration sweep and the per-row column scores.
- `DesignSync.list_files` and `DesignSync.get_file` on project `815381a1-3be3-429e-a89c-153cd81223b5`, for `ds-shared.css` (71,052 bytes), `scenario-four-questions.html` and `timeline-task-detail.html`. No write method was called.

The scratch scripts lived in `tools/visual-harness/scratch/`, untracked, and go with the worktree.
The one tracked file that was edited, `apps/app/src/screens/onboarding/space.tsx`, was restored with `git checkout --` and `git status --short` reports no tracked change.
