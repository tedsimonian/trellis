# The commit the app states, and the build it stopped

Two internal builds errored 48 seconds in, at the `CONFIGURE_EXPO_UPDATES` phase, and the same thing caused both.
Measured 2026-09-13, from build records on the EAS project and from eas-cli 23.0.0's own source.

**Result: `extra.buildCommit` is no longer hashed, because the machine that starts a build cannot know it and the machine that runs it always does.**
`apps/app/fingerprint.config.js` removes that one field, and `apps/app/fingerprint-off-the-build-worker.test.ts` holds that line for every name declared on `NAMES_ONLY_A_BUILD_WORKER_SETS`.
That list is no longer the whole guard, and "The name nobody has declared yet" below is what took the guard off it.

## What the two machines were each hashing

`app.config.ts` asks for `runtimeVersion.policy: 'fingerprint'`, so the runtime version is a hash taken over the evaluated app config and the native inputs beside it.
Two machines take it.
The one that starts the build takes it and uploads it with the build, and the EAS worker takes it again once the source is unpacked; EAS errors the build where the two differ.

`extra.buildCommit` is `resolveBuildCommit()` in `apps/app/build-env.ts`, which reads `EAS_BUILD_GIT_COMMIT_HASH`.
eas-cli never sets that name on the machine that starts a build.
The string appears nowhere in eas-cli 23.0.0 at all: `resolveRuntimeVersionAsync` hands `ctx.env` to `expoUpdatesCommandAsync`, which spawns `expo-updates runtimeversion:resolve` with `{ ...process.env, ...options.env }`, and `ctx.env` is the values from `eas.json` and the named EAS environment.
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

## The name nobody has declared yet

Added 2026-09-13, after the fix above had landed.

**Result: the guard no longer rests on a list of names, and `apps/app/a-build-workers-environment.js` is what replaced one.**

The guard the fix shipped with holds `NAMES_ONLY_A_BUILD_WORKER_SETS` and nothing else.
Both `it.each` blocks in `apps/app/fingerprint-off-the-build-worker.test.ts` are parameterised on it, so it holds the line for exactly the names somebody has already thought of.
The next undeclared name falls straight through: put `EAS_BUILD_ID` into `extra` beside the commit, and both readings are taken with that variable at its ambient value, so the two hashes agree, the suite stays green, and the build is refused at `CONFIGURE_EXPO_UPDATES` the way it was refused for three weeks.

### Two candidates, and the one that was built

The first is to compare the reading against one taken with the build service's whole environment cleared away, so a name that moves the hash shows up without having been enumerated.
Read literally that is vacuous, because a developer machine has none of those names set to begin with and clearing them changes nothing.
Turned the other way up it is exactly right, and it is what was built: the way to stand in for a build worker without listing it is to make every name this machine does not set answer with a value, because that is what a worker is from here.

The second is to derive the list from the build service's own published one.
No such list is published in a form a check could read.
`https://docs.expo.dev/eas/environment-variables/usage/` names `CI`, `EAS_BUILD`, `EAS_BUILD_PLATFORM`, `EAS_BUILD_RUNNER`, `EAS_BUILD_ID`, `EAS_BUILD_PROFILE`, `EAS_BUILD_PROJECT_ID`, `EAS_BUILD_GIT_COMMIT_HASH`, `EAS_BUILD_NPM_CACHE_URL`, `EAS_BUILD_MAVEN_CACHE_URL`, `EAS_BUILD_COCOAPODS_CACHE_URL`, `EAS_BUILD_USERNAME`, `EAS_BUILD_WORKINGDIR` and three `EAS_BUILD_DISABLE_*` switches, in prose, and claims no completeness.
`https://docs.expo.dev/build-reference/variables/` names none of them at all, and neither page links a JSON, YAML, package export or endpoint enumerating them.
So deriving from it would mean scraping a documentation page, and a check in `.github/workflows/ci.yml` reads committed data and calls no service.
Transcribing the page into this repository instead is a hand-maintained list wearing a citation, it goes stale the day EAS adds a name, and it says nothing about the variables the worker's base image sets that are not named `EAS_*`.
That is the deterministic-source rule saying no rather than yes.

### What the stand-in does

`@expo/fingerprint` evaluates the app config in a child process of its own, per `getExpoConfigAsync` in `build/ExpoConfig.js`, which inherits the environment and so inherits `NODE_OPTIONS`.
So the stand-in is a `node --require` preload, and the reading asks for it by appending one flag.
Loaded, it puts a `process.env` in place that answers every name this machine does not set with the mark the reading handed it, followed by the name.
Take the fingerprint with it and without it, and any name that reaches the hash moves it and carries the mark that says which name it was.

It reports every one of those names present as well as answering it, through a `has` trap on the read trap's own condition, and describes them through a `getOwnPropertyDescriptor` trap on the same condition.
Without that the answers part company: `process.env.EAS_BUILD_ID` comes back stood in for while `'EAS_BUILD_ID' in process.env` comes back false, so a config that asked whether a name was there before reading it would take the developer machine's branch under both readings, the two hashes would agree, and the build would still be refused.
One condition across the three traps is what stops them disagreeing for a reader that reaches all three.

That condition cannot reach `Object.hasOwn` or `hasOwnProperty`, and no condition there could.
Both are builtins whose own frame names no file, so the reader check sees a caller from outside this repository whoever wrote the call, exactly as it does for `Object.keys`.
Nothing on the config's own path asks either question today, and the witness records the `Object.hasOwn` answer so the day that changes a test says so rather than the blind-spot list going stale.

It answers only where the frame that made the read is a file of this repository outside `node_modules`, and both halves of why were measured the same day.
Answering everything everywhere stops the reading rather than testing it: `@expo/config-plugins` reads `EXPO_DEBUG` through `getenv.boolish`, which throws `GetEnv.NoBoolean` on anything that is not a boolean and takes the whole config evaluation with it, and Node reads `WATCH_REPORT_DEPENDENCIES` on behalf of whatever is requiring a module, which turns the config loader's IPC channel into a flood of dependency reports so the parent parses `[object Object]` and reports no config at all.
Neither name is one a build refuses itself over, and both are read by somebody else's code on its own account.

One name is reported present that no machine sets, through the `ownKeys` trap, because a read trap can only answer a name somebody asks for and a config that copied the environment wholesale would ask for none.
`readPublicEnv` strips it today, which is why that half stays green, and it is what goes red the day the strip goes.
The wholesale copy that leg exists for is the spread in `resolveBuildEnv`, and the witness asks it as a spread for that reason.
`Object.keys(process.env)` is deliberately not how it is asked: a builtin's own frame names no file, so that shape reads as a caller from outside this repository however it is written, which is the same reason the witness can ask the other side with `Reflect.ownKeys`.

### What it proves

The two readings are compared with each other and never with a figure written down here, because a fingerprint is a reading of one tree on one machine and a figure in prose would be stale the next time anything native moves.
On a clean worktree at this branch's base the two agree and no name is reported, and `EAS_BUILD_GIT_COMMIT_HASH` is the reason that means something: the stand-in supplies it, it reaches the evaluated config as `extra.buildCommit`, and `fingerprint.config.js` removes it before it is hashed.

Adding `EAS_BUILD_ID` to `extra` beside the commit, which is the reviewer's own example, is what the guard was written for.
With that field in place the three new readings fail, the first because the hashes differ, the second reporting `['EAS_BUILD_ID']` by name, and the third, which is the one taken with that removal lifted, reporting it beside the commit where one name was expected, and the guard as it stood before this work passes all three of its tests over the same tree.

### Four ways the stand-in could be wrong

Every one of them is silent, which is why each has a witness of its own rather than a sentence.

A stand-in that answered nothing at all would leave the two readings agreeing over nothing, so the first test asks it what it answers before any of the others believes what it found.
It asks all four legs, the value, the presence, the wholesale copy and whether the name is held as the environment's own, and asks each of them as this repository and as somebody else, because a leg nothing asks about is a leg that can stop guarding without anything going red.
A stand-in that answered everywhere is already loud and needs no witness: `@expo/env` reads `EXPO_NO_DOTENV` through `getenv.boolish`, which throws on a value that is not a boolean, so the evaluated config drops out of the fingerprint and the reading says so.
Both directions were measured on 2026-09-13 by breaking the scoping each way in turn.

There is a third way, and it is the one the witness above cannot reach: the stand-in could be correct and never arrive.
`NODE_OPTIONS` reaching the child the app config is evaluated in is the whole of how it is delivered, and nothing about the result says it happened, because agreeing hashes and no reported name are exactly what a reading taken without the stand-in leaves behind.
So delivery is witnessed rather than argued.
A reading names a file in `TRELLIS_FINGERPRINT_PROBE_LOADING_RECORD`, the stand-in appends one line to it every time it loads, and the reading throws where it cannot read one back.

What each line names is the program that load happened in, and the reading looks for one program rather than for a load at all.
That is not decoration: `NODE_OPTIONS` reaches every node child of a reading, not only the one whose environment is hashed, and an ordinary Android reading measured on 2026-09-13 loaded the stand-in three times.
`getExpoAutolinkingAndroidSourcesAsync` in `@expo/fingerprint`'s own `build/sourcer/Expo.js` is one of the others, and it spawns its child with a copy of the parent's environment, so a bare record of a load would have been written by children that never evaluate a config.
The program the reading looks for is `ExpoConfigLoader.js`, which `build/ExpoConfig.js` spawns and reads the evaluated config back from.
Naming a file inside a dependency couples the reading to `@expo/fingerprint`, and that is the right trade here: a rename upstream makes the reading go red rather than let it pass over a config child that never got the stand-in, which is the direction a guard should fail in.

The records are written into a directory made fresh for each run, under the system temporary directory, and the suite removes the directory whole.
Made fresh rather than derived from anything, because a derived path is one a killed run can leave a file at and a later run can read back as its own, and a record that says the stand-in loaded when nothing did is the silent pass this whole section exists to remove.
A run that names no file writes nothing anywhere, which keeps the stand-in a preload that answers names rather than one carrying a side effect of its own.
The last of the tests is what stops the record becoming a vacuity in its turn: it takes the same reading with the one flag that delivers the stand-in withheld, and asserts the reading goes red rather than asserting a sentence about it.

The fourth way is the composition of the other three, and none of their witnesses reaches it.
The traps can be right, the delivery can land, and every read the app config makes inside that child can still fall to the reader that is not this repository, which is what would happen the day the config stopped being compiled under its real path.
The two hashes would agree and no name would be reported, which is exactly what a correct reading looks like.
The empty list is the problem: `fingerprint.config.js` deletes `extra.buildCommit` before anything is hashed, and `createContentsHashResultsAsync` in `build/hash/Hash.js` puts the transformed text back on the source before the sources are handed out, so the one value a build worker's environment can reach the config with is invisible whether the stand-in supplied it or not.
So one reading is taken with that removal lifted, by naming a `fileHookTransform` that changes nothing in the options, which `readOptionsAsync` in `build/Options.js` spreads over the one the config file supplied.
That reading names `EAS_BUILD_GIT_COMMIT_HASH` in the hashed sources, which is the stand-in answering `resolveBuildCommit` inside the config child, end to end.
It is what makes the empty list in the reading beside it a statement about the removal rather than about silence.

The way to break it is narrower than it looks, and it was hit once while this was being written.
`Error.captureStackTrace` cuts exactly the one function it is given, so the stack has to be taken in the function the trap calls directly: a helper standing between the two shifts every frame below it and leaves the stand-in's own file sitting where the reader should be, which answers true for every reader there is.
That is stated where the capture is made rather than left for the next person to rediscover.

### What it still cannot see

Four things, and they are stated above the tests that read them rather than left for somebody to find out.

A name **both** machines set to different values is outside it, because the stand-in supplies only what the machine taking the reading lacks.
On a laptop `CI` is absent and is covered; on a forge runner it is set and is not.

A value the worker knows that never came through the environment is outside it: the path the source is unpacked to, the git state, a file the worker writes.
`process.cwd()` in the app config would be one of those.

A name read on this repository's behalf by somebody else's code is outside it, which is the scoping above.
An Expo config plugin that put `EAS_BUILD_PROFILE` into the config would be that, and so would a helper in `node_modules` asked by name for a value.

A read this repository makes through a builtin is outside it for the same reason, because a builtin's own frame names no file and so reads as somebody else however the call is written.
`{ ...process.env }` is inline bytecode and is stood in for; `Object.keys(process.env)`, `Object.hasOwn(process.env, name)` and `hasOwnProperty` beside it are not.
Nothing on the config's own path does any of the three today, and the witness records the `Object.hasOwn` answer so a change there goes red rather than leaving this entry stale.
