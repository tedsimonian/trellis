---
name: engine-clock-verify
description: Check a change against the promise that every Inngest step in one engine run sees the same wall-clock instant. It scans the engine clock and the four handlers that use it, replays the real readClock, and model-checks Inngest replay with TLC. Use it when a change touches apps/engine/src/clock.ts, an Inngest function under apps/engine/src/functions, or how a pass, digest, or sensor pull takes `at`.
---

# Engine clock verify

## The promise

Every Inngest step in one engine run uses the same wall-clock instant. `readClock` in `apps/engine/src/clock.ts` is the only legal wall-clock read, and that read sits inside `step.run`. Inngest replays the handler once per step and serves earlier steps from memo, so a read outside a step gives a new instant at every step.

The harm when it breaks: cards are generated for one day and promoted against another, a space due at 5 a.m. local is judged against a later hour, or a digest names the wrong day. AGENTS.md invariant 6 is this promise.

## What it checks

`node .claude/skills/engine-clock-verify/check.mjs` does three things:

1. Reads `apps/engine/src/clock.ts` and the four handlers `daily-pass`, `daily-digest`, `forecast-changed`, and `pull-sensor-days`. `readClock` must call `now` only as the `step.run` handler. Each handler must take `at` from `readClock(step)` and must not call `now`, `new Date()`, or `Date.now`. `failOnFailedSpaces` and `failOnSkippedCrops` in `daily-pass.ts` must stay outside every `step.run`.
2. Replays the real `readClock` twice, with the wall clock moved from `2026-04-01T05:00:00.000Z` to `2026-04-01T06:00:00.000Z` between the two calls, and a memo that serves the first step result. Both calls must return the first instant.
3. Model-checks `EngineClock.tla` with TLC 2.19 from tla2tools 1.7.4. The constant `ClockInsideStep` is TRUE only when step 1 found the clock inside `step.run`. The invariant `SameInstant` says that once a run has chosen which spaces are due, every later piece of work in that run uses that same instant.

Read every TLC result with the pstack `/statechart` skill. When an invariant breaks, it shows the shortest path in plain words. When the check passes, it draws how the run moves between states. Do not invent a second way to read the TLC output.

## Bounds and assumptions

- Two spaces, named `s1` and `s2`. A run with a third space is the same shape: due is memoized, then each space is worked.
- The wall clock is an integer from 0 to 3. A longer stall is the same bug: a later replay reads a later instant.
- A crash may happen after any step. The next invocation keeps the memo. The wall clock may tick only while the handler is idle.
- One Inngest run. A later hourly cron is a fresh run with an empty memo.
- `due` and each space's work are one step each. The real daily pass splits expire and pass; both close over the same `at`, so the model treats them as one work step per space.
- Not covered: Inngest checkpointing, overlapping runs of the same function, the phone clock, `apps/engine/src/run-once.ts` (it takes `--at` or calls `now` once, outside Inngest), the API clock, and whether `dueAt` itself is correct.

## Run it

```
node .claude/skills/engine-clock-verify/check.mjs
```

The command needs `java` on the PATH and network the first time, to fetch the pinned TLC jar into the temp folder `trellis-engine-clock`. It exits non-zero when the scan, the replay, or TLC fails. Run it on every change that touches the covered files. It takes a few seconds after the jar is cached.

## When it fails

Read the printed path with `/statechart`. Every state is an Inngest replay step: begin the run, read the clock, choose who is due, work a space, crash, tick the wall clock.

A `SameInstant` break with `ClockInsideStep = FALSE` is the real bug: a space was chosen as due at one instant and worked at another.

A scan fault that names a handler is a real bug unless that file no longer runs under Inngest.

A replay mismatch is a real bug in `readClock`.

A TLC parse error, a missing `java`, or a checksum mismatch is a tool fault: fix the skill, and say what was wrong. Do not weaken `SameInstant`.

If the current code breaks the property, report the counterexample. Do not change product code unless asked.

## Proof it can fail

At the sync commit, replacing `readClock` with `return new Date(now())` made the check fail: the scan reported that the wall clock was not inside `step.run`, the replay returned `2026-04-01T05:00:00.000Z` and then `2026-04-01T06:00:00.000Z`, and TLC found `SameInstant` broken on this path:

1. The handler reads the clock outside a step, at instant 0.
2. `spaces-due-now` records due at instant 0 and is memoized.
3. The run crashes.
4. The wall clock ticks to 1.
5. Inngest replays the handler. The clock outside the step now reads 1. Due is served from memo.
6. Space `s1` is worked at instant 1, while due was chosen at instant 0.

The scratch change was then dropped, and the check held again.

## Coverage record

Last confirmed to describe the code at `91ab51bccf27eb079502f993d60738847608d5bd`.

| File | What the check runs or reads |
| --- | --- |
| `apps/engine/src/clock.ts` | `now`, `readClock`, `StepRunner` |
| `apps/engine/src/functions/daily-pass.ts` | `readClock(step)`, `at` closed over by due, expire, and pass; fail calls outside `step.run` |
| `apps/engine/src/functions/daily-digest.ts` | `readClock(step)` and `at` closed over by due and digest |
| `apps/engine/src/functions/forecast-changed.ts` | `readClock(step)` and `at` closed over by the space pass |
| `apps/engine/src/functions/pull-sensor-days.ts` | `readClock(step)` and `at` closed over by due and pull |
| `.claude/skills/engine-clock-verify/EngineClock.tla` | the Inngest replay model |
| `.claude/skills/engine-clock-verify/check.mjs` | the source scan, the real `readClock` replay, and the TLC run |

To see whether the check needs another look, diff these files from the sync commit:

```
git diff 91ab51bccf27eb079502f993d60738847608d5bd -- apps/engine/src/clock.ts apps/engine/src/functions
```

A new Inngest function that needs the wall clock must call `readClock` and must appear in the handler list in `check.mjs`. A new `step.run` in a covered handler must keep using the `at` from `readClock`.

Move the sync commit forward only after you have read every change to the covered files since it, changed the scan or the model where the code changed shape, and run the check. Name the commit you checked.
