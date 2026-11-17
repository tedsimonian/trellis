# Engine routes

The engine serves three HTTP routes: the Inngest handler, the account-identity deletion and the sensor connection. A request with no gardener session is refused. Anything else is a 404.

## Sub-features

- `inngest-introspect` lists the five scheduled functions in dev mode.
- `identity-refuses` refuses an identity deletion that carries no session.
- `sensors-refuses` refuses a sensor connection that carries no session.
- `unknown-route` answers 404 and names the three routes.

## How to get to it (user POV)

- A gardener never calls these. The app calls identity deletion from "You", the sensor connection from the sensors screen, and Inngest calls the handler on its schedule.

## Driving it with curl

Preconditions:

- `trellis-verify.sh up engine` printed `engine ready`, and `trellis-verify.sh doctor` shows the engine port owned by our process group.
- The engine runs with no database behind it. Every request below is answered before a table is read.

- **Introspect.** Run `curl -s http://127.0.0.1:3910/api/inngest`. The body has `"function_count":5` and `"mode":"dev"`.
- **Identity.** Run `curl -s -i -X DELETE http://127.0.0.1:3910/api/identity`. Status 401, body `{"deleted":false,"reason":"That request carried no session."}`.
- **Sensors.** Run `curl -s -i -X POST http://127.0.0.1:3910/api/sensors/connect`. Status 401, body `{"kind":"refused","reason":"Sign in to connect a sensor."}`.
- **Unknown.** Run `curl -s -i http://127.0.0.1:3910/nope`. Status 404, body naming `/api/inngest`, `/api/identity` and `/api/sensors/connect`.
- **Proof.** Write each command, status line and body into `$(scripts/trellis-verify.sh state-dir)/evidence/engine-routes/<step>.txt`.

## Gotchas

- A request with a real session, a pass over a garden and the daily digest need a database. Those are not reachable here; `signed-in.md` says why.
- Inngest does not run the crons in this setup. Nothing fires until an Inngest dev server is pointed at the handler, and this skill does not start one.
- The engine refuses to start without a sensor key of 32 random bytes in base64, even for a run that never touches a sensor. The launch script supplies a throwaway one.
- `pnpm engine:dev` serves on port 3010 by default. The launch script moves it to 3910 so it never meets a developer's own engine.
