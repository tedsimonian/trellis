import process from 'node:process';

/**
 * Which environment the two hourly crons are stood down in.
 *
 * Production, and the word is Vercel's own rather than one this repository
 * invents. `VERCEL_ENV` is set by the platform on every deployment it makes: it
 * reads `production` on the production deployment, `preview` on a branch one,
 * `development` under `vercel dev`, and is absent under `pnpm engine:dev`,
 * which is what `inngest-cli dev` attaches to and where the pipeline is
 * actually being proved.
 *
 * That name is also the axis the platform scopes environment variables on, so
 * the deployment this stands down is exactly the deployment Vercel hands the
 * production Supabase credentials to. The condition and the database it is
 * about therefore cannot drift apart, which no other signal available here can
 * promise.
 *
 * It reads those three values and nothing else. A custom environment, which is
 * what a push to `develop` deploys into, may not be called Production and
 * carries its own name in `VERCEL_TARGET_ENV` instead, so it is never mistaken
 * for this one.
 */
const STOOD_DOWN_ENVIRONMENT = 'production';

/**
 * Whether this deployment runs the daily pass and the daily digest.
 *
 * **Production is stood down**, by the captain's decision of 19 August 2026.
 * The production project has a schema and nothing in it: no crop catalogue, no
 * profile and no garden space. Both crons therefore completed every hour over
 * zero gardeners and wrote nothing, and an hourly green tick for a no-op is
 * worse than the failure it replaced, because it is the signal a person would
 * otherwise trust.
 *
 * It is deferred rather than declined, so nothing is deleted. Both functions
 * are untouched, the schema is untouched, and the only thing production does
 * differently is hand Inngest a shorter list: Inngest archives a function it
 * stops being told about and restores it the next time it is told again.
 * **Deleting this condition is the whole of turning them back on**, and the day
 * to do it is the day production has a crop catalogue and a gardener in it.
 *
 * It names the one environment that stops rather than listing the ones that
 * carry on, because a list is the shape that stands a machine down the day it
 * gains a name nobody thought to add to it. A deployment that says nothing about
 * itself keeps running, which is the direction that cannot silence a developer's
 * own machine by accident.
 *
 * @param source - The environment to read. Defaults to the real one.
 * @returns Whether the two hourly crons belong in this deployment's function
 *   list.
 */
export function hourlySchedulesRunIn(source: NodeJS.ProcessEnv = process.env): boolean {
  return source['VERCEL_ENV'] !== STOOD_DOWN_ENVIRONMENT;
}
