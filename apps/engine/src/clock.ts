/**
 * The one place this service reads the wall clock.
 *
 * Plan section 16.2: nothing inside the engine may read a clock, because a
 * season that reads its own clock cannot be replayed and a seasonal product can
 * only be tested by replaying a season. The rule is enforced by ESLint, and the
 * carve-out is always the edge: `tools/simulate/src/cli.ts` is the command
 * line's edge, `apps/app/src/clock.ts` is the phone's, and this is the
 * scheduler's. Everything past it takes the instant as an argument.
 *
 * An Inngest function is not one process, though, which is the part that makes
 * this different from the command line. Each `step.run` is a separate
 * invocation of the same handler, and every step before it is replayed from a
 * memoised result rather than re-executed. So a clock read in the function body
 * runs again on every step, and a pass over twelve gardens would plan the last
 * one against a later instant than the first. The reading is therefore taken
 * inside a step of its own, through `readClock`, which makes it a memoised
 * result like any other and pins one instant to the whole pass.
 *
 * It returns an ISO string rather than a `Date` because that is what survives
 * the serialisation between one step and the next.
 */

/** The wall clock. Called by `readClock`, and by nothing else. */
export function now(): string {
  return new Date().toISOString();
}

/**
 * A step runner, as much of Inngest's as this file needs.
 *
 * Narrowed to the one result this file ever asks for, because Inngest's own
 * `run` maps its handler's return type through `Jsonify` and a generic
 * structural stand-in cannot promise that the mapping is the identity.
 */
export interface StepRunner {
  run: (id: string, handler: () => string) => Promise<string>;
}

/**
 * Reads the instant this pass plans against, once, and memoises it.
 *
 * @param step - The Inngest step tooling for the running function.
 * @returns The instant the pass plans against.
 */
export async function readClock(step: StepRunner): Promise<Date> {
  return new Date(await step.run('read-clock', now));
}
