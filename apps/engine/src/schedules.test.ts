import { describe, expect, it } from 'vitest';

import { engineFunctionsFor, hourlySchedulesRunIn, refuseUnrunnableSchedules } from './index.js';

/**
 * The two stand-downs, tested at the thing they actually claim.
 *
 * The claim is not "two ids are missing from a list". It is that a stood down
 * deployment hands Inngest nothing on a timer, because a cron Inngest is never
 * told about is a cron that never fires. So this reads the triggers off the
 * functions the list holds rather than their names, and a cron added to a third
 * function later is caught by the same assertion.
 */

/** One function out of the list, which is what carries the triggers. */
type ServedFunction = ReturnType<typeof engineFunctionsFor>[number];

/** The environment a production deployment on Vercel reads. */
const PRODUCTION: NodeJS.ProcessEnv = { VERCEL_ENV: 'production', VERCEL_TARGET_ENV: 'production' };

/**
 * The environment a pull request's deployment on Vercel reads.
 *
 * Both names, because the pair is the whole point: `VERCEL_ENV` cannot tell this
 * apart from the `develop` lane below, and `VERCEL_TARGET_ENV` can.
 */
const PREVIEW: NodeJS.ProcessEnv = { VERCEL_ENV: 'preview', VERCEL_TARGET_ENV: 'preview' };

/**
 * The environment the `develop` lane reads.
 *
 * A custom environment is a branch deployment, so it reads `preview` in
 * `VERCEL_ENV` exactly as a pull request's deployment does, and carries its own
 * name beside it. Measured against the real project on 2026-08-22: a push to
 * `develop` is aliased `trellis-engine-env-develop-*` and a pull request is
 * aliased `trellis-engine-git-*`.
 */
const DEVELOP_LANE: NodeJS.ProcessEnv = { VERCEL_ENV: 'preview', VERCEL_TARGET_ENV: 'develop' };

/** A preview from before `VERCEL_TARGET_ENV` existed, or with it unexposed. */
const PREVIEW_UNNAMED: NodeJS.ProcessEnv = { VERCEL_ENV: 'preview' };

/**
 * A pull request's deployment whose target name arrived present and blank.
 *
 * The platform either names a deployment or sets nothing, so a blank is the same
 * fact as an absent one and has to fall back to `VERCEL_ENV` exactly as an
 * absent one does. Taken as the name `''` it matches no stand-down name, so this
 * preview would register both crons and then lose the whole route to the
 * refusal, serving neither cron nor `forecastChanged`.
 */
const PREVIEW_BLANK_TARGET: NodeJS.ProcessEnv = { VERCEL_ENV: 'preview', VERCEL_TARGET_ENV: '' };

/** The same, with a target that carries whitespace rather than nothing at all. */
const PREVIEW_SPACED_TARGET: NodeJS.ProcessEnv = {
  VERCEL_ENV: 'preview',
  VERCEL_TARGET_ENV: '   ',
};

/** What `vercel dev` sets, which is none of the deployed environments. */
const VERCEL_DEV: NodeJS.ProcessEnv = {
  VERCEL_ENV: 'development',
  VERCEL_TARGET_ENV: 'development',
};

/** `pnpm engine:dev`, which is Node and knows nothing about Vercel. */
const THIS_MACHINE: NodeJS.ProcessEnv = {};

/** A credential reader that answers, standing for a deployment that holds them. */
const CREDENTIALS_HELD = (): unknown => ({ SUPABASE_URL: 'https://example.supabase.co' });

/** A credential reader that refuses, which is what `loadEngineEnv` does. */
const NO_CREDENTIALS = (): unknown => {
  throw new Error(
    'The engine cannot start:\nInvalid input: expected string, received undefined at SUPABASE_URL',
  );
};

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

  it('stands a pull request down, named or not', () => {
    expect(hourlySchedulesRunIn(PREVIEW)).toBe(false);
    expect(hourlySchedulesRunIn(PREVIEW_UNNAMED)).toBe(false);
    expect(hourlySchedulesRunIn(PREVIEW_BLANK_TARGET)).toBe(false);
    expect(hourlySchedulesRunIn(PREVIEW_SPACED_TARGET)).toBe(false);
  });

  it('leaves the develop lane and a developer machine running', () => {
    expect(hourlySchedulesRunIn(DEVELOP_LANE)).toBe(true);
    expect(hourlySchedulesRunIn(VERCEL_DEV)).toBe(true);
    expect(hourlySchedulesRunIn(THIS_MACHINE)).toBe(true);
  });
});

describe('refuseUnrunnableSchedules', () => {
  it('lets the develop lane through when it holds its credentials', () => {
    expect(() => {
      refuseUnrunnableSchedules(DEVELOP_LANE, CREDENTIALS_HELD);
    }).not.toThrow();
  });

  it('refuses a deployment that would run a cron it cannot serve', () => {
    expect(() => {
      refuseUnrunnableSchedules(DEVELOP_LANE, NO_CREDENTIALS);
    }).toThrow(/cannot read the credentials/);
  });

  it('says nothing about a deployment that registers no cron', () => {
    expect(() => {
      refuseUnrunnableSchedules(PREVIEW, NO_CREDENTIALS);
    }).not.toThrow();
  });

  it('carries the reason the hourly run would have failed with', () => {
    let thrown: unknown;
    try {
      refuseUnrunnableSchedules(THIS_MACHINE, NO_CREDENTIALS);
    } catch (error) {
      thrown = error;
    }
    expect((thrown as { cause?: Error }).cause?.message).toContain('SUPABASE_URL');
  });
});

describe('engineFunctionsFor', () => {
  it('hands a stood down deployment nothing on a timer', () => {
    expect(cronsServedIn(PRODUCTION)).toEqual([]);
    expect(cronsServedIn(PREVIEW)).toEqual([]);
    expect(cronsServedIn(PREVIEW_UNNAMED)).toEqual([]);
    expect(cronsServedIn(PREVIEW_BLANK_TARGET)).toEqual([]);
    expect(cronsServedIn(PREVIEW_SPACED_TARGET)).toEqual([]);
  });

  it('hands the develop lane and a developer machine both hourly crons', () => {
    const hourly = ['TZ=UTC 0 * * * *', 'TZ=UTC 0 * * * *'];
    expect(cronsServedIn(DEVELOP_LANE)).toEqual(hourly);
    expect(cronsServedIn(VERCEL_DEV)).toEqual(hourly);
    expect(cronsServedIn(THIS_MACHINE)).toEqual(hourly);
  });

  it('leaves development exactly as it was, all three functions in order', () => {
    expect(idsServedIn(THIS_MACHINE)).toEqual(['daily-pass', 'daily-digest', 'forecast-changed']);
    expect(idsServedIn(DEVELOP_LANE)).toEqual(['daily-pass', 'daily-digest', 'forecast-changed']);
  });

  it('keeps the event-driven pass where the crons stop, because it is not a schedule', () => {
    expect(idsServedIn(PRODUCTION)).toEqual(['forecast-changed']);
    expect(idsServedIn(PREVIEW)).toEqual(['forecast-changed']);
    expect(idsServedIn(PREVIEW_BLANK_TARGET)).toEqual(['forecast-changed']);
  });
});
