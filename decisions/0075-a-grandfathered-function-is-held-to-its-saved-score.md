# 0075 — A grandfathered function is held to its saved score

This amends 0004, which named a hole: under `new-only`, a function already over the line
can get worse and the audit stays quiet. It said a saved baseline compared per run would
close it, and left that to another ticket. This is that ticket.

## What happened

`askIfFinished` was cyclomatic 10 when 0004 was written. On the same pinned fallow it was
cyclomatic 18 by the time anyone looked. Functions at cyclomatic 5 or more went from 227
to 246 in the same stretch. Nothing failed, because `fallow audit` reports an inherited
finding and passes.

## What was chosen

`pnpm complexity:check` runs in the gate, straight after `audit:check`, and in CI. It scores
every function with `fallow health` and compares each one to `tools/audit/complexity-baseline.json`.
A baselined function fails if its cyclomatic or its cognitive score is above the saved one.

The baseline holds every function at cyclomatic 5 or more, which is the real bar 0004
found. It is keyed by file path and function name, not by line, so an edit above a function
does not move it. Two functions with one name in one file share a key and the worse score
is held.

A baseline key that matches no function also fails the check, and names the keys. A move
or a rename leaves one behind, and it would otherwise hold nothing while the function
at its new path went unwatched. `pnpm complexity:save` clears it.

A function not in the baseline is not this check's business. The audit already refuses a
new function that reaches cyclomatic 5.

`pnpm complexity:save` rewrites the file. Run it when a baselined function was moved or
renamed, and when a refactor lowered scores. A diff that raises a number in that file is a
function made worse on purpose, and a reviewer should see it as one.

## What it rules out

- **`gate = "all"`.** Still refused for the reason in 0004: it fails a PR for code it did not
  write.
- **fallow's own baseline.** `--health-baseline` suppresses a finding by identity. A
  function that was in the baseline and got worse is still in it, so it hides the case this
  record exists for.
- **A ratchet that fails on improvement.** A function that gets simpler passes without a
  re-save, so its saved score stays higher than its real one until someone runs
  `complexity:save`. Until then it can climb back to the old number unseen.
- **A line-count cap.** `max-lines` on a file is a separate question and is not decided here.
