# 0003 — Coupling is a boundary, not a score

## The question

Nothing in the gate measures coupling. `fallow audit` measures per-function
complexity, dead code, duplication and styling, and that is the only fallow
command the gate calls. Fallow can measure coupling: `fallow health
--file-scores` emits fan-in, fan-out and a maintainability index for every file,
`fallow health --targets` ranks files by complexity, coupling, churn and dead
code, and `--type-coupling` measures public-signature coupling.

Four hard boundaries landed first. `generate:check` counts the package tiers
from the `package.json` files and fails on a cycle, an undeclared import, a
declared-but-unimported dependency, a sideways tier move or a dependency on an
app. `cycles:check` fails on any file-level import cycle, counting type-only
edges. `dead:check` fails on an export nothing outside its own file names. The
`/pure` rule refuses a Node builtin in any file a `./pure` export reaches.

So: does a coupling _score_ catch anything those four miss, and if it does, at
what number?

## What we found

**The score ranks the repo and finds nothing wrong with it.** 509 of 582 files
were scored. Average maintainability is 90.4, which fallow calls good; the worst
file in the repo is 80.8 and fallow's own count of low-maintainability files is
zero. Fan-in runs p50 2, p90 6, p95 11, p99 32. Fan-out runs p50 3, p90 9,
p95 13, p99 24.

**Every refactoring target is a false positive or a coverage finding.** There
are seven. Two are `untested risk` — a coverage signal, not a coupling one, and
tests are a different question. The other five all say _split this high-impact
file_, and the files are 23, 43, 62, 176 and 253 lines. `garden/garden.ts` is
three accessors over a `Season`; splitting twenty-three lines across eight
importers makes the codebase worse, not better. `task-engine/confidence.ts` is
one exported function and three private helpers. The 253-line one is
`day/calendar.ts`, whose 42 dependents are the same finding the knowledge graph
raised about `calendarDay` and the map already ruled correct: a branded date
type working as intended.

**No fan-in threshold fires on anything wrong.** The four highest are
`design-tokens` at 96, `theme.tsx` at 61, `garden/copy.ts` at 45 and
`day/calendar.ts` at 42. The first and the fourth are the two findings this map
already checked against source and rejected. The second is the theme context,
and an app has one. The third is the file that
[#470](https://github.com/tedsimonian/trellis/issues/470) deliberately turned
into a leaf: a closed ticket on this map raised that number on purpose, because
a widely imported leaf is the shape that has no cycles in it. A threshold at 40
flags four files and is wrong about all four. A threshold at 97 never fires.
Fan-out is the same story upside down: 76 is `navigation.tsx`, which is a route
table, and the next three are the app root and two screens.

**The score is blind to the one coupling fact that is absolute.** A synthetic
runtime cycle moves fallow's `circular_dep_count` to 1. The same cycle written
with `import type` leaves it at 0. That is the identical blind spot that got
`import-x/no-cycle` rejected in #470, and `cycles:check` catches both.

**There is no coupling threshold to configure.** Fallow's config carries
`maxCyclomatic`, `maxCognitive`, `maxCrap` and `maxUnitSize` and nothing for
fan-in, fan-out or maintainability. Gating on a coupling number means a new tool
that parses `--file-scores --format json` and applies a number we invented.
`--type-coupling` cannot run here at all: it needs a `fallow-type-aware` sidecar
binary beside the fallow executable, and fallow deliberately refuses to look in
`node_modules` or on `PATH` for it.

**The generated files are not scored.** `apps/app/src/generated/crop-catalogue.ts`
is 18,823 lines and `seeded-season.ts` is 6,305, the two largest files in the
repo. Neither appears in the file scores, because both are data literals with no
functions in them and a maintainability index is computed from functions. The
worry was that any file-level score would rank them at the top. The opposite is
true: this one cannot see them.

## The decision

**Coupling is governed by boundaries, not by a score.** No eighth gate step, no
threshold, no new tool.

**What holds coupling is the four rules that already run.** Package coupling is
the tier rule in `generate:check`: a package may only depend downward, may not
depend on an app, must declare what it imports and import what it declares.
File coupling is `cycles:check`: no import cycle, type-only edges counted.
Surface is `dead:check`: an export nothing else names is not surface. Bundle
reach is the `/pure` rule in `eslint.config.mjs`.

**`fallow health` stays a tool you run, not a gate that runs you.** It is worth
three seconds when you want to know where the weight sits before a refactor. It
is not worth a number nobody can defend.

## What we refused

**A fan-in ceiling.** Every candidate number either flags files this map has
already ruled correct or flags nothing. A rule whose first four hits are all
wrong teaches people to route around it.

**A fan-out ceiling.** The top of the list is a route table, an app root and two
screens. A screen imports what it draws.

**A maintainability floor.** The worst file in the repo scores 80.8 against an
average of 90.4, and fallow itself reports no low-maintainability file. A floor
under 81 never fires; a floor over it fires on a reducer hook that reads fine.

**Excluding the generated files from a coupling measure.** There was nothing to
exclude them from. They carry no functions, so the score never looked at them.

**Treating `--targets` as a lead generator the way the knowledge graph was.** The
graph earned that by finding two true things out of five. `--targets` found
seven and none of them.
