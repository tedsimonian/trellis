# 0085 — A grandfathered function is held to its saved length

This amends 0075, which left a length cap undecided.

## What happened

Six large units grew in one day while `complexity:check` passed: `useAnswering` went from 222
to 259 lines, `useAddPlanting` from 139 to 168, `useOnboarding` from 250 to 264. The check
holds cyclomatic and cognitive scores, and a function can grow long without raising either.

## What was chosen

`complexity:check` also holds each baselined function to its saved line count, and fails one
that grows. The baseline now saves `lines` beside the two scores.

A function not in the baseline fails if it runs over 80 lines. The baseline holds every
function at cyclomatic 5 or more, and every function already over 80 lines, so nothing fails
on the day this lands.

`createStyles` style factories are left out of both rules. They are one long object literal
and are not a place logic hides.

## What it rules out

- **`max-lines-per-function` and `max-lines` as lint errors.** The defaults fail 36 files today
  and need a long exemption list.
- **A cap on file length.** Not decided here.
- **A ratchet that fails on a shorter function.** As in 0075, a function that shrinks passes
  without a re-save.
