# Trellis verification map

The maintained source for verifying what a gardener touches in Trellis. Read the index, then the feature file that matches the change.

## Baseline preconditions

- Run from a treehouse worktree. `scripts/trellis-verify.sh doctor` names the repository and the state directory.
- Launch only through `scripts/trellis-verify.sh`. It points the app and the engine at `http://127.0.0.1:54321`, which no stack answers unless one was started on purpose. Never put a hosted project's address or key anywhere a verification run reads.
- Set `TRELLIS_VERIFY_DIR` to a directory outside the repository when the evidence must outlive `/tmp`.
- Drive the app on a 390 by 844 viewport. `scripts/drive.sh open` sets it.
- Never drive an instance this run did not start.

## Driving conventions

- The app runs as Expo web: a static export served on port 8091. The engine runs as `pnpm engine:dev` on port 3910.
- Drive by role and accessible name through `scripts/drive.sh`. Never by coordinates.
- Start every recipe with `drive.sh open` and `drive.sh reset`, so no earlier answer is stored in the browser.
- Treat quoted names as literal. Copy is read from the app, so a copy change breaks the name, not the feature.

## Proof and skip reporting

- Save a screenshot and an accessibility snapshot after every step that changes what the gardener sees: `drive.sh save <feature> <step>`.
- Pair every UI step with an `expect` that reads the resulting text.
- Report an unreachable path with the command tried and the unmet precondition. Never report it as verified through another path.
- The Android build, push notifications, Google sign-in and Apple sign-in cannot run on web. `signed-in.md` says what that cuts off.

## Features

- [First setup](./first-setup.md): a signed-out gardener answers the setup questions and reaches the save prompt.
- [Engine routes](./engine-routes.md): the engine's three HTTP routes answer, and refuse a request with no session.
- [Signed in](./signed-in.md): the day, garden, diary and answer paths. Not reachable on this machine yet; the file says why.
