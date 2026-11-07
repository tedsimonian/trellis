# 0084 — The audit is blind to a move between files

This amends `decisions/0007`. It stopped the audit seeing a whole-file rename as new code;
this stops it seeing a function that moved between files as new code.

## The question

`decisions/0007` made the audit blind to a whole-file rename. A function moved out
of a file that stays, into a new file, is not a rename. Git sees a changed file and
a new file, so the diff fed to fallow holds every line of the function as added, and
fallow reports the function as introduced.

Splitting `packages/crop-schema/src/lint.ts` by job is a run of pure moves. The
enum-coverage step alone reported five unchanged functions as new complexity:
`collectTopLevelEnums`, `checkUsedValues`, `checkDeclaredValues`,
`collectCollectionEnums` and `collectPartialProvenanceEnums`.

## The decision

**`tools/audit/src/moved-lines.ts` drops from the diff every added line that is
the same as a run of removed lines elsewhere in that diff.** `cli.ts` builds the
diff with zero context, passes it through `withoutMovedLines`, and hands the result
to fallow on `--diff-stdin`, as in 0007.

A run counts as moved when it matches a contiguous run of removed lines exactly and
holds at least twenty letters and digits. Twenty is the limit git's own
`--color-moved` uses. It keeps a run of closing braces and blank lines from
matching by accident.

A moved function that was edited in the move keeps its edited lines. fallow asks
whether the diff touched any line of a function, so the function is reported. A
new function has no removed twin and is reported.

## Why this method

`git diff -C` and `--find-copies-harder` detect a copy of a whole file. They do
not see a function that left a file that stays. `--color-moved` does see it, but
only paints it: it adds no machine-readable form that `--diff-stdin` can take.

Matching added lines to removed lines needs no git feature and no fallow flag. It
is a pure function over text, so it runs in plain Node and has a test.

## What it gives up

A line added in one place that is byte-identical to a line removed in another is
treated as moved, even if nobody meant to move it. For that to hide a finding, a
whole run of twenty letters and digits would have to be removed and re-added, and
the function it sits in would have to be otherwise untouched.

## What we refused

The same things 0007 refused, for the same reasons: rewriting moved code,
`fallow-ignore` suppressions, a re-saved baseline and raised thresholds.
