# 0069 — EAS takes plaintext values and refuses a dirty tree

The reasoning that used to sit in comments in `apps/app/scripts/push-eas-env.ts`,
`apps/app/scripts/eas.ts` and `apps/app/scripts/generated-native-projects.ts` lives here.

## The EAS environments

`pnpm app:env:push` copies the public half of the repository's env files up to EAS. Neither file is
in git, so an EAS worker cannot read one.

- `.env` fills `development` and `preview`. `.env.production` fills `production` alone.
- `development` is what the development client reads. `preview` is what the `internal` profile
  reads. They are separate so a value that differs later has somewhere to differ.
- `preview` is the one name in the product that matches no build, and this repository cannot rename
  it. An EAS environment is a store of values, not a build. EAS gives every project `development`,
  `preview` and `production`, and a fourth is an Enterprise or Production plan feature this project
  does not use. `eas.json` is where each profile names its environment.
- A build fails when its environment is empty, because `app.config.ts` validates the environment
  before it returns a config. An environment that is never used still has to be filled.
- `production` reads `.env.production` and nothing else, as `decisions/0068` describes. A production
  value that is missing is skipped, not filled in from `.env`. That keeps the separation honest the
  day the two files stop agreeing.
- A value the contract marks optional and the file lacks is skipped and picked up on the next run.
  `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID` is one for development. The production half is filled in
  over several sittings. A skip message names the file to add the line to, because both files carry
  the same names and the file is the only way to tell which is short.
- Production is pushed second, so a production half that is not ready cannot stop the development
  half going up.
- `eas env:set` is create-or-update, so running the push twice is harmless. It is one call per
  environment, so a failure names the environment that refused.
- `src/device/env-contract.ts` is the allow list. The schema strips everything else, so a secret in
  the same file cannot travel with the public values.

## The visibility is plaintext

Every value goes up as `plaintext`, in every environment, production included. All of them ship
inside the installed app. Marking them `secret` would hide them from the person maintaining the
project and not from anybody holding the app. It would also stop EAS printing them back, which is
how a wrong value gets spotted. Do not change it to `secret` or `sensitive`.

The values that are genuinely secret are not in the allow list at all. It holds only the Supabase
address, its publishable key and the Google client identifiers.

## A project that is gone stops the push

The push overwrites what EAS holds. Pushing a dead Supabase project's address replaces a working
environment with one nothing answers on. Neither env file is in git, so nothing merged can fix the
copy on somebody's machine. The check is a guard, not a fix.

- Both halves are asked before either is written, so the refusal lands before anything reaches EAS.
- A value that names no Supabase project is left alone. `projectRefIn` answers null for it, and that
  is the check having nothing to say.

## `pnpm eas` is the only way in

`eas` must run in `apps/app`, where `eas.json` and the Expo config are. `pnpm eas` is the one way in
so the guard cannot be walked around. `eas` is found on the PATH, because it is installed globally
and is not a dependency. `push-eas-env.ts` reaches it the same way. The script is CommonJS under
`tsx`, because the package declares no module type. So `__dirname` is defined and a top-level `await`
is a syntax error, which is why `main` ends in `.catch`. A refusal is one line and an exit code.

## Generated native folders block a publish

`expo prebuild` writes `android` and `ios`. `apps/app/.gitignore` keeps them out of git, because
`app.config.ts` is the source of truth for the native side and a copy in git drifts. So the archive
EAS is sent never holds one, while the working tree this machine reads a fingerprint from can.
`runtimeVersion.policy` is `fingerprint`. That is a publish under a reading of something EAS never
saw. The guard refuses it whatever today's arithmetic makes of it.

`ios` is in the list although iOS is deferred, because `expo prebuild` with no `--platform` writes
both and the fingerprint reads both.

### Today's arithmetic makes nothing of it

`@expo/fingerprint` resolves the project as managed because the native directory is gitignored. A
managed project has `android/**/*` appended to its ignore paths, so the directory hashes to null and
contributes nothing. A null-hash source still appears in a fingerprint diff and is skipped by the
hasher. It can be the only line of a diff and not be what moved the runtime version.

So a diff that names the directory did not differ there. Something hashed on one side and absent on
the other did. There are two candidates:

- `extra.buildCommit`, which `fingerprint.config.js` takes out of the hash. See `decisions/0068`.
- `app.config.ts` builds the Expo config from the repository `.env`, which is gitignored and reaches
  no worker. On EAS the same values come from the `preview` environment. `pnpm app:env:push` keeps
  the two the same.

### Which commands

- `build` is refused. EAS recomputes the fingerprint on the worker, compares it with the one sent
  from here, and fails the build when they differ.
- `update` is refused too, and is the reason the list is not just `build`. Nothing recomputes an
  update's runtime version, so it publishes under whatever this machine read. Every installed app
  that disagrees never sees it.
- Every other command publishes nothing. Refusing `eas credentials` because a directory exists would
  cost more than the fault.

### Nothing is deleted

Running a prebuild to read the config it produces is reasonable. A publish command that deleted that
work would be a worse surprise than the one it prevents. The refusal says what is in the way and
what removes it, and the person decides. `easRefusal` is pure, so the rule runs without a filesystem
and without EAS.

## What this rules out

- Marking the public values `secret` or `sensitive`.
- A fourth EAS environment.
- Filling a missing production value from `.env`.
- A wrapper that deletes the generated folders for the person.
