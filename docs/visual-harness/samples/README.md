# Comparisons, as they came out

Pictures from runs of `tools/visual-harness`, kept so that the harness can be judged without running it.
Everything else it produces is regenerated on demand into `shots/`, which is not in git.

## Three from the first run

Six pictures from one run on 11 August 2026.

| Prototype                      | App                    | What the pair shows                                                                                                                                                                            |
| ------------------------------ | ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tasks.light.proto.png`        | `tasks.light.app.png`  | The season screen. Same job card, same primary and quiet pair. The app has no status bar, no day progress above the card, no home bar, and no season link under the pair.                      |
| `garden-index.light.proto.png` | `garden.light.app.png` | The Garden tab. The prototype is at the index of seven spaces; the seeded garden puts the app on a drawn space instead, so the pair is a comparison of two different rungs of the same ladder. |
| `you.dark.proto.png`           | `you.dark.app.png`     | The You tab in dark. The app has the three app settings and the account; the prototype has those plus the garden, the frost zone and how the product reaches you.                              |

The copy differs on the Tasks pair because the app reads the real clock and the prototype is fixed on Monday 13 April.
That is expected, and `../../../tools/visual-harness/README.md` says which differences the instrument can and cannot speak to.

## Four the harness could not reach until 12 August 2026

Sixteen pictures, four surfaces in two palettes on both sides, from one run on 12 August 2026.

These are the surfaces that sit two steps into the app, and every attempt at them failed until the harness stopped racing the app's own last commit.
They are kept because they are the evidence that it no longer does.

| Surface                   | What the pair shows                                                                                                                                                                                               |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `garden-allotment`        | One space of fourteen containers, with the drawing cut down to what is asking. The app draws one scene with a sky band and no words in it; the prototype labels each container inside the drawing.                |
| `garden-allotment-quiets` | The same space with the quiet containers disclosed. The app lists two of them above the fold; on the prototype the panel sits below the fold and the pair is the same rectangle as the one above it.              |
| `task-detail`             | One job in full, with every disclosure closed. The seeded day opens on a watering job, which has no figures table and no technique, so the app's picture is short of both against the prototype's sowing job.     |
| `task-detail-expanded`    | The same job with the reason behind it open. One disclosure against the prototype's two, for the same reason: a gardener told to water is not being asked to learn a technique the figure does not already state. |

Both sides are on their own day: the app is on the real clock and the prototype is fixed on Monday 13 April, so the two never carry the same words.
Compare the shape.

## Six statuses, from 16 August 2026

Twelve pictures, the six statuses `component-status-line.html` settles, each in both palettes, from one run.
There is no prototype side: the card states the six as a set rather than drawing a screen for each, so these are the app alone.

Each one is a garden built for its status in `apps/app/src/garden/harness-garden.ts`, so the day opens on exactly one card and the whole picture is that card.

| Surface           | What it shows                                                                                     |
| ----------------- | ------------------------------------------------------------------------------------------------- |
| `day-late`        | A window that closed during the day. Rust, the alert mark, and the sentence where the bar was.    |
| `day-frost`       | A night that kills. Blue, the flake, and the word, because the hue is shared with heat.           |
| `day-heat`        | A run of hot days. The same blue and the flame, which is the only thing that tells the two apart. |
| `day-closing`     | Three quarters of the window gone. Ochre and the clock, which used to draw the leaf.              |
| `day-routine`     | Work with the whole window still ahead of it. Green and the leaf.                                 |
| `day-unconfirmed` | A gap in the record. The dashed boundary, the question mark, and two answers.                     |

Every one is on 15 April 2027, which is the day the fixtures state.
