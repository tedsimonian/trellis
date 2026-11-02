# 0068 — The app's identity and build environment are fixed

The reasoning that used to sit in comments in `apps/app/app.config.ts`, `build-env.ts`,
`index.ts`, `fingerprint.config.js`, `metro.config.js`, `eas.json`, `tsconfig.json` and the three
`.d.ts` files lives here. The code keeps a one-line fact or a pointer to this record.

## The ids are permanent

`APP_ID`, `SLUG`, `EXPO_ACCOUNT` and `EAS_PROJECT_ID` never change.

- EAS stamps `APP_ID` into the Android upload keystore on the first build. The Google OAuth client
  that allows sign-in names `APP_ID` together with that keystore's SHA-1. Changing the id breaks
  the key and the OAuth client together.
- `SLUG` is part of the EAS project's identity.
- `EXPO_ACCOUNT` is named, not taken from whoever is logged in. A build from a second machine or a
  token then cannot create a second project with a second signing key.
- `EAS_PROJECT_ID` is written by hand, because `eas init` cannot write it into a dynamic config. A
  different id means a different keystore, and Google stops accepting sign-in.
- `EAS_UPDATE_URL` is built from the project id, so it moves with the project. Which updates a build
  is offered is set by the channel in `eas.json`.
- `SCHEME` reopens the development client. Native sign-in uses no redirect: Play Services returns
  the ID token in process.
- `SPLASH_MARK_DP` is 192 because Android wants a splash icon to fit a 192 dp circle inside 288 dp.
  `splash-mark.png` is cropped to that circle. iOS takes the same figure.
- EAS owns the Android version code (`appVersionSource: remote`).

## The runtime version is a fingerprint

`runtimeVersion.policy` is `fingerprint`. Native code is generated from `app.config.ts` and its
dependencies, not checked in. The fingerprint is the one runtime version that notices when that
derivation changes. An SDK bump or a new native module gives a runtime version a stale build cannot
claim, so an update never reaches a binary that cannot run it.

### `extra.buildCommit` leaves the hash

Two machines compute the fingerprint: the one that starts a build and the EAS worker. EAS compares
the two at `CONFIGURE_EXPO_UPDATES` and fails the build if they differ.

`extra.buildCommit` is read from `EAS_BUILD_GIT_COMMIT_HASH`. EAS sets that on its workers only, so
the two machines would hash different configs. `fingerprint.config.js` removes that one field from
the hashed config and nothing else.

`@expo/fingerprint` has an `ExpoConfigExtraSection` skip that drops all of `extra`. It is not used.
`extra` also holds the EAS project id and the public environment, and a block nothing hashes lets
the next field added to it escape in silence.

The config is parsed as JSON, not edited as text, so a value that happens to contain the field name
cannot be removed. A throw is right: the source is JSON by construction, and a silent pass would
bring the fault back at random.

`fingerprint.config.js` runs in Node with no transpiler, so it cannot import
`BUILD_COMMIT_EXTRA_KEY` from `src/device/build-identity.ts`. It holds a copy. If the copy drifts,
the removal stops working, the two machines disagree again, and EAS fails the build. That is how a
drift shows.

`resolveBuildCommit` answers null off a worker, and the Account screen says so. It does not read the
repository env files. A commit is a fact about the build, and a name a developer could set would
publish a commit no build was made from.

## Plugins left out or left bare

- `@react-native-google-signin/google-signin` is not listed. Without Firebase its plugin only adds
  the iOS URL scheme, and it refuses to run without an `iosUrlScheme` from an iOS OAuth client. iOS
  is deferred, so none exists. Android needs nothing from it. Add the plugin with the iOS client.
- `expo-brightness` is not listed. Its plugin adds the Android `WRITE_SETTINGS` permission. The app
  only reads brightness, and only on iOS. Asking for a permission to change brightness in order to
  never change it is a prompt the product could not justify.
- `expo-secure-store` is listed for Android. The plugin points the backup and data-extraction rules
  at the module's own XML, which keeps the keystore-backed entries out of Auto Backup and ADB
  backup. Face ID is refused, because the app never passes `requireAuthentication` and an unused
  permission string still has to be explained to a store reviewer. See `src/backend/session-store.ts`.
- `expo-status-bar` and `expo-navigation-bar` are asked for as hidden in config as well as at run
  time. The config writes the flag into the Android theme, which each package reads before the
  engine starts. Without it the phone draws its navigation over the splash and removes it when the
  first screen arrives. `src/ui/system-bars.tsx` hides them once JavaScript has mounted.
- `expo-notifications` has no options. The options are an Android icon, colour and sound, and the
  design system publishes none. The three channels are created at first launch. The phone and the
  server read one table, `NOTIFICATION_CHANNELS` in `@trellis/domain`, and a second copy in config
  could disagree with it.
- The Android adaptive icon has three layers. A launcher masks the icon and animates the two colour
  layers against each other. The trellis is the background and may be clipped. The leaf is the
  foreground and stays in the safe zone. `backgroundColor` is set as well as `backgroundImage`,
  because Expo writes an `iconBackground` colour either way and its default is white.

## The React Compiler is one flag

`experiments.reactCompiler` is the whole switch on SDK 57. Expo passes it to Metro, `@expo/metro-config`
turns it into the `supportsReactCompiler` Babel caller flag, and `babel-preset-expo` adds the
compiler plugin. So there is no `babel.config.js`, and the drawing layer holds no hand-written
`useMemo`, `useCallback` or `React.memo`. The compiler skips `node_modules` and honours a
`use no memo` directive. `babel-caller.d.ts` declares the caller fields Expo reads, because
`@types/babel__core` lists only the four `supports*` flags Babel defines. Only fields something here
reads are declared.

## The build environment

- The repository keeps `.env` and `.env.production` at its root. Expo loads `.env` from the project
  directory, which here is `apps/app`, so `build-env.ts` reads the root files itself.
- `resolveBuildEnv` parses `.env` and lays the real environment over it. It does not load the file
  into `process.env`. `.env` also holds credentials for other tools, and loading them would change
  which account the Expo and EAS command line tools sign in as.
- Zod strips what it does not declare, so `resolveBuildEnv` is both the validation and the barrier:
  only declared public values reach `extra`.
- `resolveProductionEnv` reads `.env.production` alone. Neither `.env` nor `process.env` is merged
  under it, so a shell export cannot reach production. That guarantee is weak: one database exists,
  both files and all three EAS environments name it. The separation is kept because it leaves the
  two halves somewhere to diverge, and something that would show it.
- With no `.env.production` there is no repository, which is the EAS worker, and values arrive as
  EAS variables. So `process.env` is read.
- A production value not yet recorded is left out. The file is filled in over several sittings. A
  value that is present but malformed still fails.
- `app.config.ts` and `build-env.ts` import with a `.ts` extension. Expo transpiles `app.config.ts`
  and lets Node resolve its imports, and Node resolves a path exactly as written. Under `src/` Metro
  resolves, so the extension is not used there. `allowImportingTsExtensions` in `tsconfig.json` is
  safe because nothing in the project emits JavaScript.

## The app loads on demand

`index.ts` loads `./src/app` and `./src/account/google-auth` with `require` inside `loadTheApp`.
This is not style.

With static imports, every module body under the app would run before React exists. Any one throwing
would end the launch with no screen and no message. An error boundary does not help, because a
boundary needs React.

A `try` around static imports does not help either. ECMAScript hoists every `import` above the first
statement, and both bundlers keep that:

- `expo/internal/babel-preset` with Metro's caller emits
  `var _app=_interopRequireDefault(require("./app"));` before the `try`.
- Expo resolves Metro's options to `experimentalImportSupport: true` and `inlineRequires: false`, so
  Metro's `import-export-plugin` runs and emits `var App = _$_IMPORT_DEFAULT('./app')` before the
  `try` as well.

A `require` is a statement and stays where it is written. The two module types are imported with
`import type`, which is erased, so they put no `require` above the `try`.

`./src/boot` is imported the ordinary way. It must stand before the app loads and reaches nothing
that talks to the phone. `crash/build.ts` defers its own read for the same reason.

`registerRootComponent` always registers something: the app where the load worked, and the screen
that says what stopped it where it did not. A launch that registers nothing is a splash and then
silence. `configureGoogleSignIn` runs here because Play Services must know which OAuth audience to
mint an ID token for, before the first frame.

## Metro resolves `.js` to `.ts`

`getDefaultConfig` already watches every workspace package and resolves pnpm symlinks. The one
addition is a resolver. Packages outside the app are written for Node's ESM resolver, so a local
import carries `.js` while the file is `.ts`. TypeScript understands that and Metro does not.
Without the resolver, importing `@trellis/domain` from a screen fails on `./generated/enums.js`.

A rewrite happens only when the `.ts` file exists, so a real `.js` file still resolves to itself.
The resolver calls `context.resolveRequest`, Metro's own bound resolver. Reading
`config.resolver.resolveRequest` would read the hook being installed, which Expo leaves null.
`originModulePath` is taken as present because Metro's context declares it so.

## Type files and the program

- `fonts.d.ts` and `images.d.ts` declare `*.ttf` and `*.png` as a number. Metro puts an asset in the
  binary and hands the module a registry id, not a path. `expo/types` covers stylesheets only, and
  the generated `expo-env.d.ts` is not in git, so a clean checkout must find these.
- `tsconfig.json` overrides the base for module settings only, because Metro is a bundler and not
  Node. The strictness flags are inherited so the repository's TypeScript bar is set once. The values
  match `expo/tsconfig.base`. `types: ["node"]` is there for `app.config.ts` and the EAS scripts.
- `expo-env.d.ts` is left out of `include` on purpose. Typed routes are off, so `expo start` deletes
  that file and strips its names from the list. The strip goes through `@expo/json-file`, which
  rewrites the whole file and drops every comment. Naming a file the tooling removes leaves the
  config dirty after every dev-server start. Set `EXPO_NO_TYPESCRIPT_SETUP=1` if a later Expo writes
  it anyway.
- `build-env.ts` is in `include` although `app.config.ts` reaches it, so the type-aware lint rules
  have it in a program.

## The three build profiles

`eas.json` has `development`, `internal` and `production`. Only `production` ships. It is the store
shape.

- `development` is the dev client a maintainer installs to attach to Metro.
- `internal` is the real app as an APK a maintainer installs by hand. It is the only route from this
  repository to an installable copy: `development` needs Metro on the same network and `production`
  is a bundle a phone cannot sideload.
- `internal` has no `developmentClient`, so it is the app and not a shell that fetches a bundle from
  a laptop. It has no `withoutCredentials`, so EAS signs it with the project keystore. That is the
  certificate the Android OAuth client names, and sign-in cannot work without it.
- `internal` reads the EAS environment `preview`. See `decisions/0069`.
- Each profile has its own channel. A channel is baked into the binary and linked to the update
  branch of its own name. Sharing `production`'s would land a store release on a maintainer's test
  build, and a fix published for a maintainer on every gardener.
- `autoIncrement` is on for `internal` and `production`. Both draw the one remote counter. Android
  refuses a version code at or under the one on the handset, and a reused code makes a crash report
  ambiguous.
- Nothing starts automatically. See `decisions/0014`.

## What this rules out

- A different id, slug, account or project id.
- The `extra` skip in the fingerprint.
- A static import of the app in `index.ts`.
- A `babel.config.js` for the React Compiler.
