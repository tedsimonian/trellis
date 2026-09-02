import process from 'node:process';

import { loadEngineEnv } from './env.js';

/**
 * Which environments the two hourly crons are stood down in.
 *
 * The words are Vercel's own rather than ones this repository invents. The
 * platform sets `VERCEL_ENV` on every deployment it makes, reading `production`
 * on the production deployment, `preview` on every branch one and `development`
 * under `vercel dev`, and it sets `VERCEL_TARGET_ENV` beside it holding the same
 * three words or the name of a custom environment. Neither is set under `pnpm
 * engine:dev`, which is what `inngest-cli dev` attaches to and where the
 * pipeline is also proved.
 *
 * That pair is also the axis the platform scopes environment variables on, so a
 * name written here is exactly the set of deployments Vercel hands one set of
 * values to: production is the deployment holding the credentials, and preview
 * is the one it hands none. A name and the database it is about therefore
 * cannot drift apart, which no other signal available here can promise.
 *
 * The list is read against `VERCEL_TARGET_ENV` first, because that is the only
 * one of the two that tells a custom environment from an ordinary preview: a
 * custom environment is a branch deployment, so every deployment of one reads
 * `preview` in `VERCEL_ENV`, the same word a pull request's deployment reads.
 * There is no custom environment today, because the staging lane was deleted on
 * 31 August 2026 along with the branch it was built from, so the pair is
 * carrying nothing at the moment; it stays because the day somebody adds one
 * back, reading `VERCEL_ENV` alone would stand it down without saying so.
 * Falling back to `VERCEL_ENV` where the platform sets no target is the safe
 * direction of the two, because a preview that stopped naming itself would
 * still be stood down.
 *
 * That fallback leaves one silent direction open, and it is the only one this
 * condition introduces. Both of these are Vercel system environment variables,
 * so where the platform stops setting `VERCEL_TARGET_ENV` while it still sets
 * `VERCEL_ENV`, a custom environment reads `preview` and is stood down with it.
 * Nothing reports that: `refuseUnrunnableSchedules` below returns early because
 * there is no cron left to check, the deploy stays green, and the hourly pass
 * and the daily digest simply stop. That is the opposite direction to the
 * failure this was written to fix and it is exactly as quiet. The fallback
 * stays this way round even so, because a preview that stopped naming itself
 * has to stay stood down, and the cost of the other direction was about eleven
 * thousand failed calls a day.
 *
 * Where the platform sets neither name, which is *Automatically expose System
 * Environment Variables* switched off, the answer is one per environment rather
 * than one for all three, because that setting gates the `VERCEL_*` names and
 * never a project's own values such as `SUPABASE_URL`. A preview reads no name
 * so it keeps its crons, and it holds no credentials either, so the check below
 * refuses it out loud. Production reads no name, keeps its crons and holds its
 * credentials, so it runs, which is what production wants anyway since 31
 * August 2026.
 */
const STOOD_DOWN_ENVIRONMENTS: readonly string[] = ['preview'];

/**
 * What one of the platform's two variables names, where it names anything.
 *
 * A value present and blank is the same fact as an absent one: nothing named
 * this deployment. Reading a blank as the name `''` instead would carry it past
 * a stand-down list that holds real names only, so a preview whose target
 * arrived empty would register both crons and then lose the whole route to the
 * refusal below.
 *
 * @param source - The environment to read.
 * @param variable - Which of the two to read.
 * @returns The name it carries, or undefined where it carries none.
 */
function namedIn(source: NodeJS.ProcessEnv, variable: string): string | undefined {
  const named = source[variable]?.trim();
  return named === '' ? undefined : named;
}

/**
 * The environment this deployment is running in, as the platform names it.
 *
 * @param source - The environment to read.
 * @returns The name, or undefined where neither variable named one.
 */
function deployedEnvironment(source: NodeJS.ProcessEnv): string | undefined {
  return namedIn(source, 'VERCEL_TARGET_ENV') ?? namedIn(source, 'VERCEL_ENV');
}

/**
 * Whether this deployment runs the daily pass and the daily digest.
 *
 * One environment is stood down and there is one reason for it.
 *
 * **Preview**, by the captain's decision of 22 August 2026. A preview
 * deployment holds no database credentials, so both crons failed on their first
 * line every hour in every open pull request at once: 433 HTTP 500s in the hour
 * measured that morning, against 8 successes on the staging lane of the day,
 * across 51 branches that had each registered a scheduler app of their own.
 *
 * **Production ran nothing between 19 and 31 August 2026 and runs both crons
 * now.** It was stood down on 19 August because the project it then read had a
 * schema and nothing in it: no crop catalogue, no profile and no garden space,
 * so both crons completed every hour over zero gardeners and wrote nothing, and
 * an hourly green tick for a no-op is worse than the failure it replaced. The
 * captain put the scheduler online on 31 August 2026, pointing Inngest at
 * `https://trellis-engine.tedsimonian.dev`, which is the production deployment,
 * so the daily pass and the daily digest now register and fire there against the
 * one database this product has. That is the whole of what the stand-down was
 * waiting for: a deployment with gardens behind it. AGENTS.md, under "One
 * database", is where that project is named.
 *
 * That deployment then spent two days reading a project that had been deleted,
 * because it still held its credentials: both crons failed on their first read
 * from 2026-08-31T12:01Z, and the settings were repointed and the deployment
 * redeployed on 2 September 2026, after which the 04:02 UTC firing succeeded.
 * Nothing in this condition could have caught that. It decides which
 * deployments are handed the crons at all, and `refuseUnrunnableSchedules`
 * below it asks whether the credentials are there rather than whether the
 * project they name still answers.
 *
 * The stand-down is deferred rather than declined, so nothing is deleted. All
 * three functions are untouched, the schema is untouched, and the only thing a
 * stood down deployment does differently is hand Inngest a shorter list: Inngest
 * archives a function it stops being told about and restores it the next time it
 * is told again.
 *
 * **Naming what stops rather than what carries on is still the shape**, and
 * preview does not break that argument. The argument is that a list of the
 * environments that carry on stands a machine down the day it gains a name
 * nobody thought to add, and that a deployment which says nothing about itself
 * should keep running, because that is the direction which cannot silence a
 * developer's own machine by accident. Preview is not a name that was
 * forgotten. It is the one environment on this platform that structurally
 * cannot hold a credential: the whole point of it is that it is built from an
 * unreviewed branch, and giving it the credentials would put every open pull
 * request on an hourly write schedule against real gardens, which is worse than
 * the noise it would quiet. So preview is named for what it is rather than for
 * having been overlooked, and everything else, including a custom environment
 * added next month, still carries on until somebody decides otherwise.
 *
 * @param source - The environment to read. Defaults to the real one.
 * @returns Whether the two hourly crons belong in this deployment's function
 *   list.
 */
export function hourlySchedulesRunIn(source: NodeJS.ProcessEnv = process.env): boolean {
  const environment = deployedEnvironment(source);
  if (environment === undefined) return true;
  return !STOOD_DOWN_ENVIRONMENTS.includes(environment);
}

/**
 * What can be done about a deployment that would register a cron it cannot run.
 *
 * The two cases are what the process can actually tell apart, and each is
 * offered only the remedies that exist for it. A deployment that named an
 * environment is a real deployment holding no credentials, so both remedies are
 * open to it. Where nothing named an environment, this cannot tell a
 * developer's own machine from a Vercel deployment whose system environment
 * variables are unexposed, so it names both and says which belongs to which.
 * Neither case is offered the real credentials for a preview, because that is
 * the cure this stand-down exists to avoid.
 *
 * @param environment - The name the platform gave this deployment, where it
 *   gave one.
 * @returns The sentences to say after the reason.
 */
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
 * Refuses to hand Inngest a cron this deployment could never run.
 *
 * Inngest learns a function list by calling a deployment's own `/api/inngest`
 * once, then fires against the URL it learned for as long as that app lives. So
 * a deployment that registers a cron it cannot serve does not fail once: it
 * fails every hour, for ever, in an environment nobody is watching. That is what
 * happened between 19 and 22 August 2026, and it cost about eleven thousand
 * failed calls a day.
 *
 * The condition above is what decides which deployments carry the crons, and
 * this is the independent check that the deployment can actually do the work. It
 * asks the credentials the pass itself asks for, so a deployment holding none
 * refuses the registration with the same reason its first run would have died
 * of. Reading them is the check rather than reading the environment's name a
 * second time, because a name can be wrong in ways this file cannot see: a
 * custom environment created next year carries a name nobody here has heard of,
 * and *Automatically expose System Environment Variables* switched off leaves a
 * deployment naming itself nothing at all, so it looks exactly like a
 * developer's laptop. What stops here is
 * whichever of those arrives holding no credentials behind the crons it would
 * register, which is the preview case. That is not all of them, and the list
 * above is where the exposure-off case is walked environment by environment,
 * including the one this check cannot speak for.
 *
 * It throws where the handler is built rather than inside a request, so there is
 * no state in which the sync succeeds and the work does not. What that buys is
 * the sync failing rather than the deploy: a module-scope throw in the bundled
 * entry runs on the function's first invocation and not during the Vercel build,
 * so the deployment still reports Ready, and it is Inngest's own `PUT
 * /api/inngest` that takes the 500. Inngest then reports a failed sync and never
 * learns the app, which is the property worth having, because an app it never
 * learned holds no cron and fires none. Nobody reading the deployment list alone
 * sees any of it.
 *
 * @param source - The environment to read. Defaults to the real one.
 * @param readCredentials - Reads the engine's own credentials. Defaults to the
 *   real reader, which layers the repository's file under the process
 *   environment so a developer's machine answers as it always has.
 * @throws {Error} When this deployment would register a cron it cannot run.
 */
export function refuseUnrunnableSchedules(
  source: NodeJS.ProcessEnv = process.env,
  readCredentials: () => unknown = loadEngineEnv,
): void {
  if (!hourlySchedulesRunIn(source)) return;
  try {
    readCredentials();
  } catch (cause) {
    throw new Error(
      'This deployment would register the daily pass and the daily digest, and it cannot read the credentials a pass needs, ' +
        'so every hourly run would fail from the moment Inngest learned about it. ' +
        remediesFor(deployedEnvironment(source)),
      { cause },
    );
  }
}
