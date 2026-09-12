# The commit the app states, and the build it stopped

Two internal builds errored 48 seconds in, at the `CONFIGURE_EXPO_UPDATES` phase, and the same thing caused both.
Measured 2026-09-13, from build records on the EAS project and from eas-cli 23.0.0's own source.

**Result: `extra.buildCommit` is no longer hashed, because the machine that starts a build cannot know it and the machine that runs it always does.**
`apps/app/fingerprint.config.js` removes that one field, and `apps/app/fingerprint-off-the-build-worker.test.ts` holds that line for every name declared on `NAMES_ONLY_A_BUILD_WORKER_SETS`.

## What the two machines were each hashing

`app.config.ts` asks for `runtimeVersion.policy: 'fingerprint'`, so the runtime version is a hash taken over the evaluated app config and the native inputs beside it.
Two machines take it.
The one that starts the build takes it and uploads it with the build, and the EAS worker takes it again once the source is unpacked; EAS errors the build where the two differ.

`extra.buildCommit` is `resolveBuildCommit()` in `apps/app/build-env.ts`, which reads `EAS_BUILD_GIT_COMMIT_HASH`.
eas-cli never sets that name on the machine that starts a build.
The string appears nowhere in eas-cli 23.0.0 at all, and the only environment the config evaluation is given is the build profile's own: `resolveRuntimeVersionAsync` hands `ctx.env` to `expoUpdatesCommandAsync`, which spawns `expo-updates runtimeversion:resolve` with `{ ...process.env, ...options.env }`, and `ctx.env` is the values from `eas.json` and the named EAS environment.
What eas-cli does read locally is the commit itself, `git rev-parse HEAD` through `getCommitHashAsync` in `build/vcs/clients/git.js`, and it sends it as build metadata.
That metadata is what the worker exports as `EAS_BUILD_GIT_COMMIT_HASH`.
It stops reading it under `EAS_NO_VCS`, which selects a client whose `getCommitHashAsync` answers nothing, and where `git rev-parse HEAD` fails, which is caught and answered the same way.

So the starting machine hashed a config with no commit in it, and the worker hashed one with the commit in it.

## The reproduction

Every recent internal build's fingerprint comes back out of a clean worktree by varying that one variable and nothing else.
Taken with `node apps/app/node_modules/expo-updates/bin/cli.js runtimeversion:resolve --platform android --workflow managed`, which is the command eas-cli itself runs.

| Build | Commit     | Fingerprint EAS recorded | What this worktree answers            |
| ----- | ---------- | ------------------------ | ------------------------------------- |
| 48    | `8f29e2ca` | `109d6914`               | `109d6914` with the variable unset    |
| 49    | `8f29e2ca` | `f7f927e4`               | `f7f927e4` with it set to `8f29e2ca…` |
| 53    | `c57f3d8a` | `06c4bc92`               | `06c4bc92` with it set to `c57f3d8a…` |
| 54    | `b83785ee` | `109d6914`               | `109d6914` with the variable unset    |
| 55    | `b83785ee` | `308fe3c0`               | `308fe3c0` with it set to `b83785ee…` |

Builds 48 and 54 are the two that errored, they are the two whose fingerprint is `109d6914`, and they are 42 commits apart, the one dated 4 September and the other 13 September.
One hash at two different commits is the tell: with the commit absent the fingerprint stops depending on the commit, which is the shape of the config the starting machine hashed both times.
Builds 49, 53 and 55 were started by something that had `EAS_BUILD_GIT_COMMIT_HASH` set when the app config was evaluated, and nothing recorded here says what that something was.
Two candidates fit.
The first is the workaround exported by hand on the starting machine, which is what was done for build 55.
The second is `pnpm eas workflow:run`, which the docblock above `FINGERPRINTED_EAS_COMMANDS` in `apps/app/scripts/generated-native-projects.ts` records as starting the pipeline on EAS, "where every reading is taken of one tree, so it cannot disagree with itself", so a build started that way agrees with the worker without anybody setting anything.
The build records cannot choose between them, because every build in the list names the same initiating actor either way.
So the intermittency is unexplained, and it no longer matters, because the fix takes the field out of the hash whichever machine starts the build.

## Why the one field, and not the whole `extra` block

`@expo/fingerprint` publishes an `ExpoConfigExtraSection` source skip that drops the whole `extra` block in one line, and it is deliberately not used.
`extra` carries three things: the EAS project id, the whole public environment, and the commit.
Only the commit is the one the worker knows and the starting machine does not, and a block nothing hashes is a block the next field added to it escapes through in silence, which is the same shape of fault as the one being fixed.

The narrow way to say it is `fileHookTransform`, a supported key of `fingerprint.config.js`.
The hook is handed each source before it is hashed, and the evaluated app config arrives whole as one JSON string rather than in chunks, per `createContentsHashResultsAsync` in `@expo/fingerprint/build/hash/Hash.js`, which is what makes a field of it something a hook can name.
It parses that string, deletes the one key and hands back the rest.

Two literals live in that file that are declared elsewhere: `@expo/fingerprint`'s own id for the config source, and this app's own name for the field.
Neither can be imported, because Node loads `fingerprint.config.js` with no transpiler.
Neither needs a comparison to hold it either, because the test takes the real fingerprint rather than a copy of the rule: an upstream rename or a drift from `BUILD_COMMIT_EXTRA_KEY` stops the removal, so the two machines hash different configs again and the test goes red rather than a build doing so.

The Account screen is unaffected.
The hook rewrites the copy being hashed and nothing else, so the manifest `app.config.ts` produces still carries `extra.buildCommit` and `buildCommitIn` still reads it.

## What it was also costing

The fingerprint depended on the commit, so every commit minted a runtime version no other build shared.
That is visible in the table: four distinct fingerprints across five builds, where the one repeat is the pair of runs the commit was absent from and every build that carried a commit took a fingerprint of its own.
An installed build could therefore never be offered a JavaScript update, and the `get_android_build` step in `.eas/workflows/internal-android.yml` could only ever match a build made at the identical commit, which is the one case nobody runs it for.
With the commit out of the hash the runtime version is one figure across commits that change no native input, which is what "updates, not rebuilds, for JavaScript" needs to be true.

## What proved it

Build 57, cut from a clean tree on a developer machine with nothing set by hand.
It passed `CONFIGURE_EXPO_UPDATES`, which is the phase that used to error, and its fingerprint is `79612937`, which is the figure both machines answered.
The build service records that build at commit `039d084d`, which is its own record of what it built rather than a reference into this repository: this branch was rebased, so no such object is reachable here.
The work it proves is the commit on this branch whose subject is `fix(app): keep the build commit out of the EAS fingerprint`, named that way because a hash written down here goes stale the next time the branch is rebased or amended.

The commit still reaches the screen.
`assets/app.config` inside that APK is the embedded copy `Constants.expoConfig` is read from on a launch that is running no update, and it carries `buildCommit: 039d084d6a69606c1dee50f5e5bf8ae2e059ddc5`, which is that commit in full.
