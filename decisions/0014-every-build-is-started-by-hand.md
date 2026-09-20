# 0014 — Every build is started by hand

`apps/app/.eas/workflows/` held two EAS workflows. `production-android.yml` started itself on every
push to `main`; `internal-android.yml` waited on `pnpm eas workflow:run`. Both are gone. Every build
is now a command a person types.

## Neither one ran

`production-android.yml` last fired on 18 August 2026. Every merge to `main` since then shipped
nothing, and nothing said so. `internal-android.yml` was never registered with EAS at all, so the
command the README gave for it could not work:

    [GraphQL] Failed to read "/.eas/workflows/internal-android.yml"

EAS resolves a workflow path from the repository root while the files sat under `apps/app/`, so the
CLI sent a path that names nothing. The fix is a base directory on the Expo GitHub connection, set
in the Expo dashboard and nowhere in this repository. That is the second half of why they are gone:
a pipeline whose repair lives outside the repository is a pipeline this repository cannot hold.

## A build costs money and a merge is not a reason to spend it

The per-merge build was the real objection. Trellis has one gardener on one handset, and a build
started because a refactor landed is a build nobody asked for. Wanting a copy of the app is a thing
a person knows and a push to `main` does not.

## What was lost with them, and what replaces it

`internal-android.yml` did one thing worth keeping: it fingerprinted the project, looked for an
`internal` build already carrying that fingerprint, and published a free update instead of building
when it found one. That arithmetic is still available, as two commands in step 6 of
`apps/app/README.md` rather than a pipeline: `eas build:list` names the most recent finished
`internal` build, which the person confirms is the copy on the phone, and
`eas fingerprint:compare --build-id` says whether this tree still matches it.

The judgement it automated — is this change JavaScript alone? — is now the person's, and the
comparison is what they read to make it.

## What this rules out

No merge produces an artefact. Nothing reaches a phone that somebody did not send there. A
regression on `main` is found when the next build is asked for, not before, and that is the accepted
cost: there are no tests either, and `pnpm gate` is what stands between a merge and a mistake.
