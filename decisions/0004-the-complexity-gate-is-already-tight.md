# 0004 — The complexity gate is already tight

## The question

`fallow audit` runs first in the gate. `.fallowrc.json` set no thresholds, so
every limit was a fallow default: cyclomatic 20, cognitive 15, CRAP 30, and
functions of 60 lines. `audit.gate` was unset too, so it was `new-only`: only a
finding a changeset introduces can fail, and anything already over a line is
grandfathered indefinitely.

Nobody had measured it. So the step could be holding nothing, or it could be
sitting on a backlog it quietly refuses to name.

## What we found

Whole repo, thresholds dropped to nothing so every function is reported:
**4,781 functions across 582 analysed files.** The functions sit in 509 of
those files. The other 73 hold none.

| default    | value    | functions over it | fails the gate |
| ---------- | -------- | ----------------- | -------------- |
| cyclomatic | 20       | 0                 | yes            |
| cognitive  | 15       | 0                 | yes            |
| unit size  | 60 lines | 33                | no             |
| CRAP       | 30.0     | 227               | yes            |

Three of the four defaults catch nothing at all here. CRAP is the only one that
ever fires, and it catches anything at cyclomatic 5 or more. Cyclomatic 20 and
cognitive 15 have nothing to catch in this repo. Unit size never fails the gate
anywhere.

The rows count what each limit reports, and only CRAP reports at exactly its
value: a function at CRAP 30.0 is listed. Cyclomatic, cognitive and unit size all
start strictly above theirs. So `deriveClimateCell` at cognitive 15 is a near
miss rather than a finding, and a function of exactly 60 lines is not one either;
counting unit size at-or-over would give 39 instead of 33.

The highest cyclomatic score anywhere is 14, on one function. The highest
cognitive score is 15, which is the threshold itself, on that same function.
Nothing is near the cyclomatic limit.

**The CRAP threshold is not measuring what its name says.** fallow has no
coverage file here, so it scores every function as untested. At zero coverage
CRAP reduces to CC² + CC, and that identity holds for all 4,781 functions with
no exceptions. So CRAP ≥ 30 is exactly cyclomatic ≥ 5. Both counts are 227.

The only limit doing any work is a four-branch rule wearing a coverage metric's
name.

How far over the 227 sit:

| cyclomatic | CRAP | functions |
| ---------- | ---- | --------- |
| 5          | 30   | 105       |
| 6          | 42   | 57        |
| 7          | 56   | 36        |
| 8          | 72   | 14        |
| 9          | 90   | 12        |
| 10         | 110  | 2         |
| 14         | 210  | 1         |

Seventy-one percent are at cyclomatic 5 or 6 — a function with four or five
branches. Three functions are complex enough that anyone would argue about them.

They do not cluster. 127 files hold the 227, and 89 of those hold exactly one.
The two heads are `packages/task-engine/src/generate.ts` with 24 and
`packages/crop-schema/src/lint.ts` with 20, and both are the same shape: a long
file of small sibling rules.

The gate bites harder than "no thresholds set" suggests. A throwaway commit
proved it. A new function with four branches fails `fallow audit` on CRAP. A new
function of 74 trivial lines does not: the audit prints `No issues` and never
names it. The large-functions list only appears once a CRAP finding has opened
the Complexity section, so on its own the length limit holds nothing and reports
nothing. That one refusal is live today against any changed file.

### Why generate.ts is safe

`packages/task-engine/src/generate.ts` is the largest hand-written file at 2,269
lines, and it holds 24 CRAP findings, more than any other file. It does not
clear every threshold. The point is the other one: **none of these limits
measures a file.** They all measure a function. Those 24 are the same
four-branch rule that 126 other files trip, not a verdict on a 2,269-line file.
They are grandfathered under `new-only`, and what is refused there is any change
that takes a function from under cyclomatic 5 to 5 or more, whether the change
writes the function or adds a branch to one already sitting at 4. The biggest
function in `generate.ts` is `pushFrostProtect` at 60 lines, and the worst score
in the file is cyclomatic 9, on `ruleHardenOff`. Twenty-two sibling rules behind
an eleven-line entry point is a shape no per-function limit can see, which here
is the right answer.

### Generated files

Zero of the 4,781 functions live under `generated/`.
`apps/app/src/generated/crop-catalogue.ts` is 18,823 lines and
`seeded-season.ts` is 6,305, and both are data — const arrays, no functions. So
complexity needs no generated-file exclusion and none was added. That settles the
question for complexity only. A measure that counts lines or symbols still has to
answer it for itself.

## The decision

**Nothing is tightened. The thresholds stay at the fallow defaults and the gate
stays `new-only`.**

Tightening cyclomatic or cognitive is theatre, and not because the tail is
empty. It is not: 29 functions are above cyclomatic 7, and 25 are above
cognitive 9. The reason is subsumption. Cyclomatic reports strictly above its
value, and CRAP fires at cyclomatic 5 or more. So a cyclomatic limit of 4 flags
exactly the 227 CRAP findings, and any higher limit flags a subset of them.
Every cyclomatic limit of 4 or more is covered, and those are the only settings
anyone would consider. Going below 4 does add findings: a limit of 3 adds the
348 functions at cyclomatic exactly 4. But that is refusing any function with
three branches, which is not a rule this repo wants.

Cognitive is the only one of the two that could add anything, and it adds almost
nothing. Of the 17 functions above cognitive 10, one is not already a CRAP
finding. Above cognitive 9 it is two. Both are low-branch, high-nesting
components. Set a cognitive limit of 5 and it flags
`packages/crop-schema/src/lint.ts` thirteen times and `generate.ts` nine: the
two long files of small sibling rules already argued to be correct.

So the gate's real bar is cyclomatic 5 whatever the other two numbers say. That
holds while there is no coverage file. With one, CRAP stops being a cyclomatic
proxy, a well-covered complex function can fall under 30, and the cyclomatic and
cognitive limits start to matter. Coverage is refused below rather than ruled
out; if it lands, measure these thresholds again.

`new-only` stays because the live rule is cyclomatic ≥ 5 and 227 functions are
over it. `gate = "all"` would fail any PR that touches any of 127 files, for code
that PR did not write. That is not a standard, it is a stop.

What that leaves is a floor on crossing the line, not a ratchet. A change that
takes any function to cyclomatic 5 or more is refused, new or not. A function
already over it can be made worse and the audit stays quiet: an edit taking one
from cyclomatic 7 to 10 passes, printed as an inherited finding. It is the
behaviour the repo already had. This record is what makes it chosen rather than
inherited.

That leaves a hole, and it is worth naming. 227 functions are already over the
line, and nothing stops any of them getting worse. `gate = "all"` is still not
the answer, for the reason above. The mechanism that would close it is a saved
health baseline compared per run. That is a different ticket and is not opened
here.

`audit.gate` is now written into `.fallowrc.json` as `new-only`. That was
already the default, so setting it changes no behaviour. It is written down
because this ticket was asked whether `new-only` is the right setting, and the
answer is yes. The config file is where that answer belongs, so the next reader
does not have to ask again.

The four thresholds get no such line, because this ticket did not choose them.
Three of them are not load-bearing. Cyclomatic adds nothing at any setting of 4
or above. Cognitive adds nothing from 11 up; a limit of 10 adds exactly one
function, `StageView` in `apps/app/src/screens/tasks-screen.tsx` at cyclomatic 4
and cognitive 11, and a limit of 9 adds two. One function is not a reason to set
a threshold. Unit size never fails the gate.

CRAP's value is load-bearing. At zero coverage it is what puts the bar at
cyclomatic 5. At 20 the bar would be 4, and at 42 it would be 6.

It stays unpinned anyway, because the verdict that matters cannot drift.
`ci.yml` pins `FALLOW_VERSION`, and the README tells a developer to install that
same version, so a default can only move behind a commit to `ci.yml`. A local
`pnpm gate` run against some other fallow is a convenience, not the authority.

## What we refused

**A whole-repo complexity step in the gate.** `fallow audit` is diff-scoped. CI
is covered: `ci.yml` passes an explicit `--base`, so a push to `main` audits the
files that merge brought in. The case where the audit inspects nothing is a
local `pnpm gate` run on a checkout with nothing ahead of the base, where it
prints `0 changed files` and passes. That is real, and adding `fallow health`
beside it to cover the gap was tempting. This measurement is what that step
would have found: a health score of 84.1, grade B, and 227 findings, every one of
them CRAP. `fallow health` exits 1 on this tree today, so the step would
fail on its first run until a threshold was raised above the backlog. That is the
same backlog the audit already grandfathers. The largest single penalty in the
score is hotspots, at 10.0, which is churn rather than complexity. A step that
can only ever re-report the CRAP backlog needs a threshold set above the backlog,
and a threshold set above what already exists catches nothing until something
drifts past it. It would be a step that passes for the same reason the current
one does.

**Feeding coverage to fallow.** Exact CRAP scores need a
`coverage-final.json`. It would cut 227 findings to a much smaller number and
make the metric mean what its name says. Writing tests is out of scope here.

**Refactoring the three complex functions.** `deriveClimateCell` at cyclomatic
14, `askIfFinished` at 10 and `backFrom` at 10 are the only ones worth an
argument. They are grandfathered, none is newly introduced, and rewriting working
code that nothing asked about is how a measurement ticket turns into a
refactoring ticket.
