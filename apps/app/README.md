# @trellis/app

The phone app a gardener holds. It signs them in, asks the questions that make a garden, and draws
the day the task engine decided. It declares Android and iOS, and only Android is built.

## What it does

`apps/app/index.ts` registers the root component and `apps/app/src/app.tsx` is the tree behind it.
`apps/app/src/navigation.tsx` holds the four tabs a signed-in gardener moves between: Tasks, Garden,
Diary and You, each one a stack of screens from `apps/app/src/screens/`. The native side is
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
a word more than one feature reads lives in `apps/app/src/model/`; what only one feature reads stays
with that feature. The shared directories are `model/`, `ui/`, `layout/`, `device/`, `crash/`,
`analytics/`, `backend/`, `generated/`, `account/` and `store/`. All but the last two are leaves:
they hold what the features read and read none of them back. `screens/` and the `src/` root compose
them all, and no directory reads a root file back. Every other directory is a feature, and two
features may import each other one way round but never both; `decisions/0008`, `decisions/0010` and
`decisions/0011` say what that leaves alone. Check a change with `pnpm gate`.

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
5. For the real app with no Metro, run
   `pnpm eas workflow:run .eas/workflows/internal-android.yml --ref main`. Nothing starts this on
   its own. It fingerprints the native project, looks for an `internal` build already carrying that
   fingerprint, and builds a new APK only when there is none. Where one exists it publishes to the
   `internal` update branch instead, and the APK already on the phone takes the change as an update.
6. Keep the `--ref`. Without it EAS packages the local project directory and builds that, so an
   uncommitted experiment is what gets built.
7. The store shape needs no step here. `apps/app/.eas/workflows/production-android.yml` starts itself on a
   push to `main` and makes an app bundle or publishes to the `production` update branch. Nothing
   submits the bundle.
