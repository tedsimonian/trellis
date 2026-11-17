# Signed in

A signed-in gardener sees the day's cards, answers them, and reads the garden, the diary and the settings. Everything here reads a database, and no database can be started on this machine yet.

## Sub-features

- `day-cards` shows today's list of tasks.
- `answer-card` records an answer and moves the card.
- `garden-view` lists spaces, containers and plantings.
- `diary-view` lists what the gardener did.

## How to get to it (user POV)

- Finish setup and sign in. The Tasks tab opens on the day.

## Driving it with drive.sh

Status: not reachable here. Nothing in this file has been run.

Preconditions that are unmet:

- A local Supabase stack. `supabase start` needs Docker, and this user is not in the `docker` group (`docker info` is refused). `trellis-verify.sh doctor` shows the `warn` line.
- Published crops. `pnpm crops:publish` and `pnpm dev:garden` accept only a `<ref>.supabase.co` address, so neither can seed a local stack, and both read `.env`, which in a worktree may name the live project. Do not run them in a verification run.
- A way to sign in. Google sign-in is not implemented on web, so a session would have to be created on the local stack and written into the page's storage. The key and shape are not mapped.

When all three exist, set `TRELLIS_VERIFY_SUPABASE_URL`, `TRELLIS_VERIFY_PUBLISHABLE_KEY` and `TRELLIS_VERIFY_SECRET_KEY` to the local values, relaunch both services, and map the day, answer, garden and diary journeys into this file.

## Gotchas

- Never fill the gaps by pointing a command at the hosted project. A refused `trellis-verify.sh up` on a non-local address is the guard working.
- Invariants 3 and 7 in `AGENTS.md` (the phone's day against the UTC day, and an answered card never replaced) are visible only on these screens. A change that touches them is not verified by `first-setup.md`.
