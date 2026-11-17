import process from 'node:process';

import { CredentialsReadFailed, loadEngineEnv } from './env.js';

export const HOURLY_IN_UTC = 'TZ=UTC 0 * * * *';

// Vercel sets `VERCEL_ENV` to production, preview or development and `VERCEL_TARGET_ENV` to those
// or a custom environment's name, and scopes environment variable values on the same axis.
// https://vercel.com/docs/environment-variables/system-environment-variables
const STOOD_DOWN_ENVIRONMENTS: readonly string[] = ['preview'];

function namedIn(source: NodeJS.ProcessEnv, variable: string): string | undefined {
  const named = source[variable]?.trim();
  return named === '' ? undefined : named;
}

/**
 * Names the Vercel environment this deployment runs in, preferring `VERCEL_TARGET_ENV`: every
 * deployment of a custom environment reads `preview` in `VERCEL_ENV`, so only `VERCEL_TARGET_ENV`
 * tells one apart from an ordinary branch deployment.
 */
function deployedEnvironment(source: NodeJS.ProcessEnv): string | undefined {
  return namedIn(source, 'VERCEL_TARGET_ENV') ?? namedIn(source, 'VERCEL_ENV');
}

// Vercel's "Automatically expose System Environment Variables" setting gates the `VERCEL_*` names
// and never a project's own values, so a deployment can hold credentials and name itself nothing.
export function hourlySchedulesRunIn(source: NodeJS.ProcessEnv = process.env): boolean {
  const environment = deployedEnvironment(source);
  if (environment === undefined) return true;
  return !STOOD_DOWN_ENVIRONMENTS.includes(environment);
}

function remediesFor(environment: string | undefined): string {
  if (environment !== undefined) {
    return (
      `This deployment names itself ${environment}, so it is a deployment holding no credentials: ` +
      `either give that environment the credentials it needs, or add ${environment} to ` +
      'STOOD_DOWN_ENVIRONMENTS in apps/engine/src/schedules.ts.'
    );
  }
  return (
    'Nothing named this deployment, so it is either your own machine or a Vercel deployment whose ' +
    'system environment variables are unexposed. ' +
    'On your own machine, write the repository .env that packages/config reads. ' +
    'On a Vercel deployment, switch Automatically expose System Environment Variables back on, so the ' +
    'deployment names itself and is stood down by name rather than by credentials; do not hand it the ' +
    'real credentials, because that is the cure this stand-down exists to avoid.'
  );
}

/**
 * Throws when this deployment would register the hourly schedules without the credentials to run
 * them. Inngest learns a deployment's functions once and fires at that URL for the app's life. The
 * handler calls this at module scope, which runs on first invocation and not in the Vercel build,
 * so the deployment still reports Ready and Inngest's sync takes the 500 instead of the schedules.
 */
export function refuseUnrunnableSchedules(
  source: NodeJS.ProcessEnv = process.env,
  readCredentials: () => unknown = loadEngineEnv,
): void {
  if (!hourlySchedulesRunIn(source)) return;
  try {
    readCredentials();
  } catch (cause) {
    if (!(cause instanceof CredentialsReadFailed)) throw cause;
    throw new Error(
      'This deployment would register the daily pass and the daily digest, and it cannot read the credentials a pass needs, ' +
        'so every hourly run would fail from the moment Inngest learned about it. ' +
        remediesFor(deployedEnvironment(source)),
      { cause },
    );
  }
}
