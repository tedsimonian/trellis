# @trellis/app

The phone app a gardener holds. It asks the questions that make a garden, signs them in to keep it, and draws
the day the task engine decided. It declares Android and iOS, and only Android is built.

## What it does

`apps/app/index.ts` registers the root component and `apps/app/src/app.tsx` is the tree behind it.
`apps/app/src/navigation.tsx` holds the four tabs a signed-in gardener moves between: Tasks, Garden,
Diary and You, each one a stack of screens from `apps/app/src/screens/`. The Tasks, Garden and You stacks, the root stack, the tab bar
and the param lists live in `apps/app/src/screens/routes/`. The native side is
`apps/app/app.config.ts` alone: `android` and `ios` are generated from it rather than kept in git.

```
pnpm app:start        serve a bundle to a development build on the phone
pnpm eas <arguments>  run eas in apps/app, with one guard in front of it
pnpm app:env:push     copy the public environment up to EAS
```

`apps/app/eas.json` declares these three build profiles, all of them Android only.

| Profile       | What it makes                                               |
| ------------- | ----------------------------------------------------------- |
| `development` | A development client APK, which reads its bundle from Metro |
| `internal`    | The real app as an APK, which a maintainer installs by hand |
| `production`  | The store shape, an app bundle a phone cannot sideload      |

## Contributing

Screens live in `apps/app/src/screens/` and the surfaces they share in `apps/app/src/ui/`. A
component reaching for a feature's words or shapes lives with that feature, and a word belonging to
a control goes in `apps/app/src/ui/copy.ts`. Every colour and size comes from
`@trellis/design-tokens`, whose README says where a control takes its `Pressable` from and a surface
its width. Prose a gardener reads belongs in the files `eslint.config.mjs` names. A type, a table or
a word more than one feature reads lives in `apps/app/src/model/`. The shared directories are
`model/`, `ui/`, `layout/`, `device/`, `crash/`, `analytics/`, `backend/`, `store/` and `generated/`
(written by `pnpm generate`, never by hand). Each is read by the features and reads none of them
back. `screens/` and the `src/` root compose them all, and no directory reads a root file back.
Every other directory is a feature, which may group files in sub-folders, and `tools/cycles` treats
them as one feature. No two directories may import each other both ways; `decisions/0008` to `decisions/0013` say how that was reached. Check a change with `pnpm gate`.

## Putting the app on a phone

1. Install `eas` globally. `apps/app/scripts/eas.ts` resolves it off the PATH and never out of
   `node_modules`, and so does `apps/app/scripts/push-eas-env.ts`.
2. Run `pnpm app:env:push`. It reads `.env` and `.env.production` at the repository root and fills
   the `development`, `preview` and `production` EAS environments. Nothing else fills them, and
   `apps/app/app.config.ts` validates the environment before it returns a config, so a build whose
   environment is empty fails outright. A new public value goes in
   `apps/app/src/device/env-contract.ts` and reaches a build only once this has run.
3. Delete `apps/app/android` and `apps/app/ios` if either is on disk. `pnpm eas build` and
   `pnpm eas update` refuse to run while one is there and print the command that removes it. No
   other `eas` command is refused.
4. For a development client, run `pnpm eas build --profile development --platform android`. Install
   the APK, then run `pnpm app:start` and open the app. It reads its bundle from Metro on the same
   network, so the terminal has to stay up.
5. For the real app with no Metro, run `pnpm eas build --profile internal --platform android` and
   install the APK by hand. Nothing starts this on its own, and nothing else here produces an
   installable copy of the real app. This command and the ones in step 6 package this working tree
   rather than a commit, so commit first or an uncommitted experiment is what ships.
6. A change to JavaScript alone needs no build.
   `pnpm eas build:list --profile internal --limit 1 --status finished` names the most recent
   finished `internal` build, and you confirm that is the copy installed on the phone. Then
   `pnpm eas fingerprint:compare --build-id <id> --environment preview` says whether this tree
   still matches it. Where it does, `pnpm eas update --branch internal --environment preview`
   reaches that APK, reading the same environment the comparison did. Where it does not, the native
   side moved and only step 5 reaches it.
7. The store shape is `pnpm eas build --profile production --platform android`, an app bundle a
   phone cannot sideload. Nothing submits it. `decisions/0014` says why no pipeline starts any of
   this.
