# 0011 — A shared directory reads no feature

`decisions/0010` left nine shared directories under `apps/app/src` with no rule over them. Only
`model/` and `ui/` were leaves. The other seven could import any feature, and three of the five
remaining two-way pairs sat behind that: `store/` against `season`, `record` and `removal`.

Measuring first turned a rule that looked expensive into one that was nearly free. Of those nine
and `analytics/`, which joins them here to make ten, **six already read no feature at all**, and
`ui/`'s three apparent feature imports were `../../assets/` paths a first pass mis-read. `crash/`
read exactly one and `backend/` read exactly one. So the leaf rule goes from two directories to
eight, and `account/` and `store/` are the only two left outside it.

## What moved

- **`record/answers.ts` became `model/answer-log.ts`.** The task answer log: a schema plus
  `completions` and `standingAnswers`, read by six feature directories and importing no feature.
  The README already said a type more than one feature reads lives in `model/`. It is not
  `model/answers.ts`, which holds the onboarding answers and is a different thing.
- **`analytics/` became shared.** Nine files of PostHog, installation identity, flags and events,
  reading only `device/` and `crash/`. It was a feature by default rather than by anything about
  it.
- **`sign-in/landing-note.ts` became `account/landing-note.ts`.** Read by `account/` and
  `removal/`, by neither of the two files in `sign-in/`. Moving it took three feature edges off
  `account/` at once.
- **`session/` folded into `backend/`.** Four files of Supabase auth token storage, imported by
  exactly one file, `backend/supabase.ts`, and importing nothing. It could not stay a feature once
  `backend/` was a leaf, and making it shared to fix that would have been a label rather than a
  reason. A directory with one consumer that is part of what that consumer is belongs inside it.
- **Three build words moved from `you/copy.ts` to `crash/copy.ts`.** `THIS_BUILD`, `buildLine` and
  `commitLine` were `crash/`'s single feature import, and `crash/crash-screen.tsx` was their only
  reader anywhere.

## What was refused

**A rule that shared data in a feature must move to a shared directory.** It was measured and it
does not hold. Counting modules that live in a feature, are read by two or more other feature or
shared directories, and import no other feature gives seven candidates — but the test passes
`day/card.ts`, whose `statusRole` calls four other `day/` modules and is day logic that two
features happen to call. A feature exposing a function to another feature is exactly what the
one-way import rule allows, and nothing mechanical separates it from infrastructure in the wrong
place. The four moves above are judgement, each argued from what the module is, and they are
recorded here rather than encoded.

It also fails on copy. `day/copy.ts` has 31 of its 66 exports read from outside `day/`, and
`model/words.ts` is sixteen lines holding one function. Shared vocabulary is normal and belongs
with the screen that speaks it; `copy:check` and the two allow-lists in `eslint.config.mjs` are
what govern it.

## What is left outside the rule

`account/` reads four feature edges — three into `you/` and one into `removal/` — and two features
read it back. It behaves like a feature, and the `SHARED` label is the only reason
`account` ↔ `you` and `account` ↔ `removal` are not reported by the both-ways rule that already
exists. `store/` reads twelve, ten of them the `season/` transforms it folds in against eleven
`season/use-*` hooks that read it back.

Neither is settled here, because both need work before a rule can name them, and naming a rule
already broken is what `decisions/0004` refused.
