# 0027 — A first garden asks its name last

A first garden now has a seventh phase, Its name, after the containers. It is the naming screen
the `another-space` flow already had, not a second one. `apps/app/src/model/steps.ts` holds it.

## Why last

The field starts filled with the name Trellis would give the space anyway, built from the
containers. That name does not exist until the containers are described, so the question cannot
come before them.

## A name is never forced

A gardener who presses finish without typing keeps that built name. So does one who clears the
field: a blank name falls back to it. This is what a first garden got before, when it had no
naming step at all.

## What this changes in 0025

`decisions/0025` made the containers screen the last one, carrying the finish button. The naming
screen is last now and carries it. The containers screen shows Next instead, which stays off until
every container is described, so a garden still cannot finish with one left undescribed.

The `setting.up.reached` event counts phases by number, so a first garden can now reach step 7.
