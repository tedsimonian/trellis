# 0009 — A pointer names a file, or it names nothing

`pointers:check` read `*.md` and `decisions/NNNN` and nothing else. A comment,
a README line or a migration header naming a source file went unchecked, so a
file move broke it in silence.

That was not theoretical. Across the seven pull requests behind `decisions/0008`,
stale source pointers were the most common escaped defect: fourteen of them, in
`AGENTS.md`, `GLOSSARY.md`, `apps/app/README.md`, `.env.example`,
`.env.production.example`, `app.config.ts`, `fingerprint.config.js`, a fonts
README and two migrations. Every one was caught after the fact, by a review
reading the diff, and none by the gate. Two of the fourteen needed a second
round because the first sweep matched only full `apps/app/src/...` paths and
missed the four written app-relative as `src/...`; one more needed a third,
because the sweep covered `.md`, `.mjs`, `.yml`, `.json` and `.example` but not
`.sql`.

## What counts as a pointer

The check now reads a second shape out of the same text it already reads. Two
choices make it usable.

**It has to have a slash.** Measured against 930 tracked files, the slash shape
gives 516 hits and four that resolve to nothing, all four explicable. The bare
shape — `clock.ts`, `response.json`, `bignumber.js` — gives 179 hits and
seventeen that resolve to nothing, and every one of the seventeen is an ordinary
English word rather than a pointer. No rule separates a bare filename from
prose, so the bare shape is not read at all. A pointer written `clock.ts` is
unchecked, and that is the price.

**A path is resolved loosely, but only where it is unambiguous.** There is no
single base to resolve against, because this repository writes a pointer
relative to five different things: the repository root, the file's own
directory, a workspace root (`apps/app/scripts/push-eas-env.ts` names
`src/device/env-contract.ts`), a workspace `src/` (`apps/app/index.ts` names
`crash/build.ts`), and `data/` (a fixture names `fixtures/x.yaml` inside a
command line). Demanding a root-relative path fails 113 pointers that are
correct today. Allowing the file's own directory still fails 44.

So a candidate resolves if it is a tracked path, or resolves against the file's
directory, or is a path-aligned suffix of **exactly one** tracked file. Four
hits fail under that rule. The looseness is bounded by the uniqueness
requirement, and that requirement is what does the separating: every real
pointer in the repository is a suffix of exactly one file, and the one
ambiguous hit — `src/index.ts`, matching twenty — was the one that was not a
pointer at all.

## What it refuses to read

- **An import specifier.** `tools/cycles` resolves every import and fails on one
  it cannot follow, so an import is already covered. Any line carrying a `from`,
  a `require(` or a bare `import` is dropped before matching, which took the
  failures from 490 to 21.
- **`decisions/`, for a source path.** `AGENTS.md` rules that a record is a
  snapshot and its paths are never updated when a file moves. `0003` names
  `task-engine/confidence.ts` and `day/calendar.ts`, neither of which resolves.
  A record's _document_ pointers are still checked, because a document in this
  repository does not move.
- **A pattern file.** `.gitignore` and its siblings hold globs. A glob names
  nothing on its own.
- **A path through `dist/`.** A build output is never tracked, so a pointer to
  one can never resolve. `.fallowrc.json` and `apps/engine/build.ts` both name
  one on purpose.

A migration is read, though an applied one is otherwise never edited. The rule
holds its SQL, not its comments: what a migration says about where a file lives
is a claim about the repository today, and correcting it changes nothing a
database has already run. A record is refused for the opposite reason — its
paths are ruled to be a snapshot of when it was written, so a stale one there is
not stale at all.

Only a `.js` specifier is expanded, and only against `.ts` and `.tsx`, because
NodeNext writes the suffix of a TypeScript module that way and
`apps/app/metro.config.js` quotes one in prose. `.jsx` does not appear at all.
Every other extension is read only while a tracked file carries it: the set is a
curated list narrowed at run time to what `git ls-files` holds, so an extension
this repository has none of cannot turn a correct mention of somebody else's
file into a failure. `js` is exempt from that narrowing, because it earns its
place by expanding rather than by a tracked `.js` file existing.

## What was refused

- **Rewriting the repository to one base.** 113 correct pointers would have had
  to change to buy strictness the uniqueness rule already buys.
- **An allow-list.** Two hits were prose rather than pointers. Both were
  reworded, in `tools/dead-exports.ts` and `tools/codegen/README.md`, which is
  cheaper than a list that grows and is never pruned.
- **Reading the bare shape with an exception list.** The seventeen failures are
  words, and the list would have to hold every word anyone writes next.

## What it still misses

A pointer written bare. A pointer whose written suffix survives the move: the
file lands elsewhere, the suffix still names exactly one file, and the check
stays quiet while the reader is sent to the wrong place. And the cost the other
way, which the check reports rather than misses: a new file somewhere else takes
the same name, the suffix stops being unique, and a pointer that still names
something real fails until it is lengthened. The fourteen escapes behind
`decisions/0008` were all full paths, and all fourteen fail under this rule.
