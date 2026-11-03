# 0079 — A baseline key that matches no function fails

This amends `decisions/0075`. It said a move or a rename should be followed by
`pnpm complexity:save`, but nothing made that happen.

## What happened

Splitting `generate.ts` and `navigation.tsx` left 24 keys in `tools/audit/complexity-baseline.json`
that matched no function. The check passed. The functions at their new paths were not in
the baseline, so nothing held them to a score.

## What was chosen

`pnpm complexity:check` fails when a baseline key matches no function. It lists the keys
and says to run `pnpm complexity:save`. A move or a rename now has to re-save.

## What it rules out

- **Dropping a stale key silently.** The move would pass, and the function at its new
  path would stay unwatched.
