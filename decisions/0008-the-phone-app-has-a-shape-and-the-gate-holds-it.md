# 0008 — The phone app has a shape and the gate holds it

## The question

`apps/app/src` held 48 loose files at its root beside the named directories, and the
directories imported each other in every direction. Nothing said where a file belonged, so
nothing could say a file was in the wrong place.

What shape, and what holds it?

## What we found

Two thirds of the app was in directories no rule described. Measured at the start, 27
pairs of directories imported each other both ways. `ui/`, which is supposed to hold what
every feature draws with, held 65 imports of a feature: `day/card` six times,
`garden/questions` three, `day/frost` three, and twenty-six reaches into a feature's
`copy.ts`.

The entanglement was not evenly spread. `garden/` and `onboarding/` were one feature
wearing two names: 29 import lines one way and 6 the other, and that is after the shared
types had been taken out of both. A gardener adding a container mid-season walks the same
questions the setup flow asks.

Most crossings were one or two symbols rather than tangles. A type, a constant, a word.

## The decision

**Five directories and one rule each.**

`model/` holds what more than one feature reads: a type, a constant, a small function over
them. It imports no feature. A type only one feature reads stays with that feature.

`ui/` holds presentation that knows nothing about a feature. A component that needs a
feature's words or a feature's shapes is that feature's component and lives there.
`ui/copy.ts` holds words that belong to a control rather than to a feature.

A **feature** is every other directory under `apps/app/src`. Two features may import each
other one way round. Both ways means neither can be read on its own, and that is refused.
Which direction survives is a judgement, so the check names the crossings and leaves the
choice.

`screens/` and the files at `src/` root compose the features, so they reach into all of
them.

**`tools/cycles` holds it**, beside the import-cycle check that was already there. It
builds one file graph and asks two more questions of it, so the rule costs no new step and
no new walk. Every directory is a feature unless `SHARED` or `COMPOSES` names it, so a
directory added tomorrow gets the rule without anyone remembering to add it. A name in
`SHARED`, `COMPOSES` or `LEAVES` that matches no directory holding a source file fails the
check, so a rename cannot leave a rule silently checking nothing.

## What this rules out

**ESLint.** `decisions/0003` and the `no-cycle` note in `tools/cycles/README.md` cover why
it cannot see a cycle. For the directory rule the reason is different and simpler: a flat
config block that sets `no-restricted-imports` replaces the whole option array for the
files it names, so a `ui/**` block would silently switch off `NO_UNRINGED_PRESSABLE` and
the other design bans that `ui/` is the main consumer of. That is invariant 5, and it is a
trap that stays green.

**A rule over `layout/`, `device/`, `account/`, `crash/` and `generated/`.** They are
shared, but none of them is a leaf: `account/` reads `you/` and `removal/`, `device/` reads
the shell, `crash/` reads `read-build-identity.ts`. Twelve two-way pairs remain and every
one of them is with one of these, with `ui/`, with `screens/` or with the shell. Naming a
rule that is already broken puts a check in the gate that has to be skipped on its first
run, which is the failure `decisions/0004` refused for the complexity step.

**A rule over the shell.** `season/use-forecast-refresh.ts` reads `use-season.tsx` and
`app.tsx` reads `season/use-forecast-refresh.ts`. That is a React context and the thirty
hooks that consume it, not a tangle. Twenty of the 31 crossings into `garden/` are
`navigation.tsx` naming a screen's route. A ban there would be a ban on composition.

A shared directory reading a file at `src/` root is not a crossing either, because a root
file is not a feature. Nine exist: three in `ui/`, four in `device/`, one in `account/` and
one in `crash/`, reaching `ambient-scheme.ts`, `notice.ts`, `use-theme-cross-fade.ts`,
`use-unit-preferences.ts` and `read-build-identity.ts`.

**Splitting `ui/` into `ui/<feature>/`.** `ui/garden/` existed and was the shape being
argued against: it put eight garden components one directory away from garden, so both the
feature and the shared directory had to be read to follow one screen. It dissolved.

## What it cost

`screens/tasks-screen.tsx` got busier. Taking the season sheet out of `useDay` and the
rest notice out of `day/state.ts` put two hook calls and a prop into that screen:
`TasksScreen` is 6 cyclomatic with 6 hooks, and `DayView` carries 10 props. `fallow`
reports both and the gate grandfathers them. That screen is where this refactor put its
cost, and it is the next thing to look at.
