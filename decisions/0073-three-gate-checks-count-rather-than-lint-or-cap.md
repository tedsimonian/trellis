# 0073 — Three gate checks count rather than lint or cap

`tools/cycles`, `tools/tiers` and `tools/copy-fit` each do a job a more usual tool would
claim. This says why none of them is that tool. `decisions/0003` and `decisions/0008`
cover the shape the cycles check holds the phone app to.

## Why a type-only import counts

A type-only import compiles away, so a loop made of them breaks nothing today. It breaks
the day someone writes `import { type Foo }` inline instead, or drops the `type` keyword,
or a bundler stops eliding. Nothing in the gate would notice, because the thing keeping
the eleven loops the check was written for harmless was
`@typescript-eslint/consistent-type-imports` with `fixStyle: 'separate-type-imports'`: a
style setting doing safety work by accident. `tools/cycles` looks at no import kind. Every
edge counts.

## Why the cycles check is not an ESLint rule

`eslint-plugin-import-x` ships `import-x/no-cycle`. It cannot do this job, and no option
changes that. It returns early on any import declaration whose specifiers are all
type-only, and filters those edges out of the traversal. Pointed at the eleven cycles at
`maxDepth: '∞'`, it reported zero. It also needs a module resolver the repository does not
have, because `@trellis/*` resolves through each package's `exports` map and `apps/app`
imports without extensions.

A rule that reports zero on every cycle is worse than no rule, because it reads as proof.
The gate gets a step that counts every edge instead: about two seconds, against a lint run
of around 45.

## Why the tiers are counted, not declared

A tier is the longest path from a package down to a package with no `@trellis`
dependency. Counted that way, "a package may only depend on a tier below its own" cannot
be broken: it is how the number is arrived at. What can be broken is the shape itself, so
the counted tiers are written to `TIERS.md` and the check fails when the file and the
dependencies disagree. A change that lifts a package out of its tier changes that file,
and review accepts or rejects it. A list typed in by hand would have gone stale against
the first package that moved.

`apps/*` and `packages/*` are the tiered graph, and `TIERS.md` holds only those. `tools/*`
run at build time, nothing ships them, and no tiered package depends on one. They are read
so that a cycle or a reach into an app is caught wherever it is written.

## Why a declared dependency nothing imports is a failure

The tier is counted from what a package declares, so a declaration with no import behind
it counts a tier the code has not earned, and a package can sit a tier too high for as
long as nobody looks. It is also an edge a bundler still has to consider. Declaring the
imports and nothing else keeps the counted graph and the real one the same graph.

## Why copy fit is not a runtime cap

A cap enforced where copy is written or read throws at the gardener rather than at the
developer: one over-long card would abort a promotion pass or take down the day screen,
and copy that fits when stored can still overflow when a notification re-renders it under
the recipient's units. Slot values have no ceiling the product controls, and the fixed
text does. `tools/copy-fit` governs the half that is ours, on files on disk, before
anything ships.

## What this rules out

- Replacing the cycles check with `import-x/no-cycle`.
- Skipping type-only edges.
- A hand-typed tier list.
- Tolerating a declared `@trellis` dependency nothing imports.
- Capping a card's copy where it is rendered.
