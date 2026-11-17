---
name: verify-trellis
description: Drive the real Trellis app on Expo web, and the engine over HTTP, the way a gardener does, and capture evidence that a change works. Use after changing apps/app, apps/engine or anything they read, when the gate and unit tests are not enough proof.
---

# Verify Trellis

Trellis has two surfaces. The phone app is Android only; this skill runs it as Expo web in a headless Chrome. The engine is a Node HTTP server. Read `features/README.md`, then the feature file that matches the change.

## What this cannot reach

- The Android build: native modules, push notifications, the system bars, the keystore, the real phone clock and timezone.
- Google and Apple sign-in. Neither is implemented on web, so every screen behind sign-in is out of reach. `features/signed-in.md` has the three gaps.
- A database. Local Supabase needs Docker, and this user cannot reach the Docker socket. Nothing here starts one.
- Anything a pass writes: promotion, the diary, weather withdrawal, the digest.

Say so in the report when a change lives there. Do not claim it verified.

## Launch

```
.claude/skills/verify-trellis/scripts/trellis-verify.sh up web
.claude/skills/verify-trellis/scripts/trellis-verify.sh up engine
```

`up web` links `react-native-web` and `react-dom` into `apps/app/node_modules`, exports the app for web to the state directory, and serves it on port 8091. The links are verification scaffolding: the app does not depend on them, they are untracked, and `down` removes them. It takes about two minutes every time: it clears Metro's cache in the state directory, because a warm cache keeps another build's addresses and keys. Ready means the page answers with HTML, then `drive.sh open` shows "Where is your garden?".

`up engine` runs `pnpm engine:dev` on port 3910 with throwaway credentials and no database. Ready means `/api/inngest` answers.

Both refuse a Supabase address that is not on this machine. No `.env` is needed, and a copied one is overridden by the launch script's own values. Never copy a real `.env` in for a verification run.

Overrides: `TRELLIS_VERIFY_DIR` (state and evidence, default `/tmp/trellis-verify-<checkout hash>`), `TRELLIS_VERIFY_WEB_PORT`, `TRELLIS_VERIFY_ENGINE_PORT`, `TRELLIS_VERIFY_SUPABASE_URL`, `TRELLIS_VERIFY_PUBLISHABLE_KEY`, `TRELLIS_VERIFY_SECRET_KEY`.

The export bakes the app's code in. After editing app code, run `down` then `up web` again.

## Doctor

```
.claude/skills/verify-trellis/scripts/trellis-verify.sh doctor
```

Read-only. It prints the checkout, the state directory and the commit, then `ok`, `FAIL` or `warn` per check: the Supabase address is local, the browser tool exists, each started process is alive, answers, and owns its port. Any `FAIL` means do not drive. A `warn` on Docker is expected today.

## Drive

`scripts/drive.sh` wraps `chrome-devtools-axi` in its own browser session, so it never touches another run's browser.

```
drive.sh open                      open the app at a 390 by 844 viewport
drive.sh reset                     clear browser storage and reload
drive.sh click <role> <name>       click the one enabled element with that role and name
drive.sh fill <role> <name> <text> fill a textbox
drive.sh expect <text>             fail unless the page shows the text
drive.sh absent <text>             fail if the page shows the text
drive.sh snap                      print the accessibility snapshot
drive.sh save <feature> <step>     write a screenshot and a snapshot to the evidence directory
```

`click` and `fill` fail when the name matches no element or more than one. A disabled control is skipped, so a click on a button that is not yet enabled fails instead of doing nothing. For anything else call `chrome-devtools-axi` directly with `CHROME_DEVTOOLS_AXI_SESSION` set to the `browser_session` in `scripts/common.sh`; its `console` and `network` commands show errors and requests.

For the engine use `curl` against `http://127.0.0.1:3910`.

## Evidence

Evidence goes to `<state dir>/evidence/<feature>/<step>.{png,aria.txt,txt}`. `trellis-verify.sh state-dir` prints the directory.

- Exercise the real path: the same buttons and typing a gardener uses. No setter, no stored-state injection, no test-only route.
- Capture the action and the result: a `save` after every step that changes the screen, and an `expect` on the text that proves it.
- Read the console after the run with `chrome-devtools-axi console`. Report an error that is not in the feature's Gotchas.
- The town search calls Open-Meteo's public geocoding service. That is the only outside call a recipe makes, and it reads only.
- Where a change touches a value the app derives, compare it with its source in `data/`, and say how far apart they are.

## Cleanup

```
.claude/skills/verify-trellis/scripts/trellis-verify.sh down
```

It stops the web and engine processes this run started, by the process group it recorded and never by name, stops this run's browser session, and removes the `node_modules` links it made. It keeps the evidence directory. Run it after every failed attempt too. Then `git status` must be clean; if it is not, the change under test is what is left.

## Helpers

- `scripts/trellis-verify.sh up web|engine | doctor | down | state-dir`
- `scripts/drive.sh`, above.
- `scripts/common.sh` holds the paths, ports and addresses both read. It is sourced, never run.

## Keeping the map honest

A feature file is wrong the moment the copy it quotes changes. When a recipe fails on a name, read `drive.sh snap`, fix the file, and say so in the report.
