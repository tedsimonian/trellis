# 0029 — A step's note sits above its buttons

A step's note now sits in the foot, the first thing above the buttons, spaced by the foot's own
gap. Before, it was the first thing in the stage, where it touched the icon or title below it.
`FlowScreen` in `apps/app/src/screens/onboarding-screen.tsx` puts it there.

The note today is "This one stays as you set it." It is about committing an answer, so it goes
beside the button that commits it.

## What it rules out

The title lands in the same place on every step, as
[The title lands in the same place on every step](https://github.com/tedsimonian/trellis/issues/526)
set. A note never pushes it down, so nothing goes back into the stage above the question.

## What it costs

The gardener reads the note last, after the question. A long note makes the foot taller and the
stage shorter. On the town step the keyboard lifts the foot, and the note goes up with it.

[Where a step's note sits](https://github.com/tedsimonian/trellis/issues/550) drew this and two
other takes, and the pick is recorded there.
