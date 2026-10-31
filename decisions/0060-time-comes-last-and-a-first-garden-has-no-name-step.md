# 0060 — Time comes last and a first garden has no name step

This amends `decisions/0025` and `decisions/0057`, and reverses `decisions/0027`.

## Time is the last step

A first garden now asks in this order: where you are, your space, sunlight, your plants, your
containers, your time. Six phases. `apps/app/src/model/steps.ts` holds them.

`decisions/0025` put time before the plants so it could cap what a gardener is shown as realistic.
The plant list does not read time: `apps/app/src/garden/facts.ts` passes `minutesAWeek: null`. Time
only sets the weekly task cap in the task engine. Nothing before it needs the answer, so it can
sit next to the finish button, where it reads as how much of this the gardener wants each week.

## The time step

The time step is the last screen, so it carries the finish button and the full garden picture
(`decisions/0057`). It is the inline amount control, laid out in rows: the
amount with its fewer and more buttons, then Minutes and Hours side by side, then Every day and
Every week side by side. The note sits under the control, above the fold.

The finish button stays off until the answer is set. The time step always has one, so the button is
live at once.

## No name step on a first garden

A first garden no longer asks for a space name. The space is named "My garden" and the gardener
renames it in the space's settings. Adding another space still asks for a name.

## A saved draft

The step order changed, so a half-finished setup saved under the old order would resume on the
wrong screen: one saved at the old time step would open on the last step with no plants yet. The
draft key moves to `trellis.setup-draft.v3`, so no older draft reads. The gardener starts setup
again once.

## What this rules out

Time cannot cap the plant list unless the list is made to read it first. If it is, time moves back
before the plants and this record is reversed.
