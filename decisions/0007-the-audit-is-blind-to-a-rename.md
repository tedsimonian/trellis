# 0007 — The audit is blind to a rename

## The question

`fallow audit` gates on `new-only`: a finding already in the base snapshot is
inherited and cannot fail the gate. That snapshot is keyed on the file path. Move
a file and every finding it carries arrives at a path the snapshot has never
seen, so all of them are attributed to the change that moved it.

Ticket #474 sorts `apps/app/src` into directories. Five pull requests, every one
of them a move.

## What we found

The first of the five moved 39 files and deliberately left 5 behind, because
those 5 were the ones carrying findings. That works once. It does not work for
the second, which moves `season.ts`, `calendar.ts` and `answers.ts` into a new
`model/`: those three are 161 of the 178 importers the directory exists for, and
holding them back leaves nothing to move.

Moving the six files reported three findings as introduced:

| function                            | cyclomatic | CRAP |
| ----------------------------------- | ---------- | ---- |
| `withContainerSize` in `season.ts`  | 7          | 56.0 |
| `ordinalDay` in `calendar.ts`       | 5          | 30.0 |
| `sunHoursAnswerFor` in `answers.ts` | 5          | 30.0 |

All three are in the base snapshot at their old paths. Git scores all six moves
as renames. Nothing about the code changed.

fallow has no rename flag. `--baseline-mode identity` says the opposite in its
own help: a function that moved "is reported as new", and the remedy offered is
to re-save the baseline after the refactor. A baseline re-saved by the same
change it is meant to judge judges nothing.

What fallow does have is `--diff-stdin`, which scopes findings to the lines a
diff touches. A rename-detected diff carries no lines for a file that only moved.

## The decision

**`tools/audit.ts` builds the diff with rename detection and hands it to fallow
on `--diff-stdin`.** It is `pnpm run audit:check`, the gate's first step, and
`ci.yml` runs the same script with the base it works out and `FALLOW_AUDIT_BIN`
set to the pinned version, so the two call sites cannot drift on anything but
the binary.

`--base` is still passed. The diff decides which lines count; `--base` decides
which files are looked at, and they have to agree on the same commit.

An untracked file is appended to that diff, one `git diff --no-index` against
`/dev/null` per file. `git diff <base>` emits no hunk for a file git does not
track, and a file with no hunk has every line-scoped finding in it filtered out.
Without this the local gate would pass on a new file the old step failed on, and
a developer would only hear about it from CI after the commit.

**The scoping is narrower than the file, not narrower than the function.**
A function made complex by an edit twelve lines below its declaration is still
caught: fallow anchors a complexity finding to the whole function and asks
whether the diff touched any of its lines, not whether it touched the line the
finding is reported on. Measured on a scratch edit to `liftedSeason`, which the
plain audit and the diff-scoped audit both report at cyclomatic 6. What the
diff-scoped run drops in that same measurement is `withContainerSize`, sitting
untouched two hundred lines up in the same file.

So what this gives up is a finding on a function no line of which the change
touched, in a file the change did touch. That is the definition of inherited, and
`new-only` was already not failing on it.

## What we refused

**Rewriting the three functions.** `ordinalDay` is eight lines and correct on
the teens. `sunHoursAnswerFor` is seven lines over two lookup tables.
`withContainerSize` spreads six optional fields, which is the shape of a
container, and the `x === null ? {} : { k: x }` idiom it uses appears sixteen
times in this repository. Rewriting working code to move a counter is how a move
becomes a refactor, and `decisions/0004` already refused it once.

**`// fallow-ignore-next-line complexity`.** Three suppressions in the second
pull request, more in the third and fourth, each one permanently hiding a real
finding under a reason that is not about the code.

**A saved health baseline.** `--baseline-mode count` matches per file, so a moved
file is a new file. `identity` matches per function name and path, and says in
its own help that a move reports as new. Neither sees a rename.

**Raising the thresholds.** `decisions/0004` measured them. CRAP 30 at zero
coverage is exactly cyclomatic 5, and it is the only limit in the set that fires
at all. Moving it to dodge a move would switch the step off.
