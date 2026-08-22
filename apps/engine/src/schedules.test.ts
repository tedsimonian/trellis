import { describe, expect, it } from 'vitest';

import { engineFunctionsFor, hourlySchedulesRunIn } from './index.js';

/**
 * The production stand-down, tested at the thing it actually claims.
 *
 * The claim is not "two ids are missing from a list". It is that a production
 * deployment hands Inngest nothing on a timer, because a cron Inngest is never
 * told about is a cron that never fires. So this reads the triggers off the
 * functions the list holds rather than their names, and a cron added to a third
 * function later is caught by the same assertion.
 */

/** One function out of the list, which is what carries the triggers. */
type ServedFunction = ReturnType<typeof engineFunctionsFor>[number];

/** The environment a production deployment on Vercel reads. */
const PRODUCTION: NodeJS.ProcessEnv = { VERCEL_ENV: 'production' };

/** The environment a branch deployment on Vercel reads. */
const PREVIEW: NodeJS.ProcessEnv = { VERCEL_ENV: 'preview' };

/** What `vercel dev` sets, which is neither of the two deployed environments. */
const VERCEL_DEV: NodeJS.ProcessEnv = { VERCEL_ENV: 'development' };

/** `pnpm engine:dev`, which is Node and knows nothing about Vercel. */
const THIS_MACHINE: NodeJS.ProcessEnv = {};

/**
 * A function's triggers, which the SDK carries and does not publish.
 *
 * `createFunction` folds the trigger it was passed into the same options object
 * it hands the function, and then types that object as `Omit<Options,
 * 'triggers'>`, because the caller passed the triggers as a separate argument.
 * So the field is there to read and there is no type for it. Naming the one
 * shape this file reads is narrower than widening the SDK's own type, and it is
 * the only way to assert what a deployment puts on a timer rather than what its
 * functions happen to be called.
 */
interface TriggerRecord {
  readonly triggers?: readonly { readonly cron?: string }[];
}

/**
 * Every cron one function is triggered by.
 *
 * @param served - A function out of the served list.
 * @returns Its cron expressions, and an empty list where it has none.
 */
function cronsOf(served: ServedFunction): string[] {
  const { triggers = [] } = served.opts as unknown as TriggerRecord;
  return triggers.flatMap((trigger) => (trigger.cron === undefined ? [] : [trigger.cron]));
}

/**
 * Every cron a deployment in one environment would run.
 *
 * @param source - The environment that deployment reads.
 * @returns Every cron expression it hands Inngest.
 */
function cronsServedIn(source: NodeJS.ProcessEnv): string[] {
  return engineFunctionsFor(source).flatMap(cronsOf);
}

/**
 * Every function id a deployment in one environment would serve.
 *
 * @param source - The environment that deployment reads.
 * @returns The ids, in the order they are registered.
 */
function idsServedIn(source: NodeJS.ProcessEnv): string[] {
  return engineFunctionsFor(source).map((served) => served.id());
}

describe('hourlySchedulesRunIn', () => {
  it('stands production down', () => {
    expect(hourlySchedulesRunIn(PRODUCTION)).toBe(false);
  });

  it('leaves every other environment running', () => {
    expect(hourlySchedulesRunIn(PREVIEW)).toBe(true);
    expect(hourlySchedulesRunIn(VERCEL_DEV)).toBe(true);
    expect(hourlySchedulesRunIn(THIS_MACHINE)).toBe(true);
  });
});

describe('engineFunctionsFor', () => {
  it('hands production nothing on a timer', () => {
    expect(cronsServedIn(PRODUCTION)).toEqual([]);
  });

  it('hands every other environment both hourly crons', () => {
    const hourly = ['TZ=UTC 0 * * * *', 'TZ=UTC 0 * * * *'];
    expect(cronsServedIn(PREVIEW)).toEqual(hourly);
    expect(cronsServedIn(VERCEL_DEV)).toEqual(hourly);
    expect(cronsServedIn(THIS_MACHINE)).toEqual(hourly);
  });

  it('leaves development exactly as it was, all three functions in order', () => {
    expect(idsServedIn(THIS_MACHINE)).toEqual(['daily-pass', 'daily-digest', 'forecast-changed']);
  });

  it('keeps the event-driven pass in production, because it is not a schedule', () => {
    expect(idsServedIn(PRODUCTION)).toEqual(['forecast-changed']);
  });
});
