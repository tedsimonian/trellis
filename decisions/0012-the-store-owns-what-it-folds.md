# 0012 — The store owns what it folds

`decisions/0011` left `store/` and `account/` outside the leaf rule. `store/` was the worse of the
two: twelve feature edges out, three of the five two-way pairs, and a note in `decisions/0010`
admitting that naming the directory had changed nothing about the dependency.

The seam looked like surgery and was not. `store/season.tsx` folded ten `with*` transforms from
`season/` into the wire season, while eleven `season/use-*` hooks read the store back. Reading the
ten showed that **nine already imported nothing but `model/` and `generated/`**. Only `replan.ts`
reached a feature, for `jobKey` — one line over a `Pick` of three fields.

So the transforms moved to `store/`, which is where the thing that applies them lives, and
`season/` kept the hooks that read it. `store/` now imports `model/`, `generated/`, `device/` and
`analytics/`, all leaves, and is a leaf itself. Two-way pairs went from five to two.

## What else moved, and why each did

- **`jobKey` and `JobIdentity` to `model/job-key.ts`.** Read from `day/`, `removal/`, `season/` and
  `store/`. It was in `day/day.ts` only because that is where it was first needed.
- **`isTheOnlyContainer` to `model/containers.ts`.** Three lines over a `GardenSpace`, and the one
  thing `withoutRemoved` needed from the 400 lines of `garden/containers.ts`.
- **`isTheOnlySpace` to `model/containers.ts`.** It went beside `isTheOnlyContainer` because the
  removal path and the fold have to agree on it.
- **`withoutRemoved` to `store/gone.ts`.** It is a transform the store applies, the same shape as
  the other ten, and the store was its only caller. `removal/gone.ts` held nothing else, so it went
  and `removal/ask.ts` and `removal/write.ts` read `model/containers.ts` instead.
- **`trimmedSeason` to `store/trim.ts`.** Pure, and read by `store/replan.ts` alone.
- **`record/provider.tsx` to `store/answers.tsx`.** `decisions/0010` named it as the same shape as
  the season store and left it alone, because moving it then would have carried a `record/answers`
  edge with it. `decisions/0011` moved that file to `model/answer-log.ts`, so the provider now
  imports no feature and the move is free. The app has two stores and they live together.

## What this does not settle

`account/` is the one shared directory that is not a leaf, and both remaining pairs are its:
`account` ↔ `you` (3 + 2) and `account` ↔ `removal` (1 + 5). It reads four feature edges and two
features read it back, which is a feature's behaviour. The `SHARED` label is the only reason the
both-ways rule does not report either pair. That is the next question, and it is not answered by
moving anything.
