/**
 * `apps/engine`: the service that runs the task pipeline on a schedule.
 *
 * One TypeScript service hosting the Inngest HTTP handler, per plan section 3.2.
 * It imports the packages the rest of the product already uses and adds no
 * second copy of any rule: the generator, the validator, the templates and the
 * model layer are the same ones the simulator and the phone run.
 *
 * Three boundaries hold it up, and none of them is a matter of discipline. The
 * app cannot create a task, because the app's package does not depend on the
 * task engine and the signed-in role holds no INSERT anywhere. The model never
 * sees a write path, because the review pass returns a verdict and promotion
 * reads `approved` rows. And nothing here names a model, a provider or a vendor
 * SDK, because every model call goes through a purpose on `@trellis/agent`.
 */

export { inngest } from './inngest.js';
export { dailyPass } from './functions/daily-pass.js';
export { dailyDigest } from './functions/daily-digest.js';
export { forecastChanged } from './functions/forecast-changed.js';
export { runExpirySweep, runSpacePass } from './pipeline/pass.js';
export { createEngineClient } from './supabase.js';
export { loadEngineEnv } from './env.js';
export { hourlySchedulesRunIn, refuseUnrunnableSchedules } from './schedules.js';

import { dailyDigest } from './functions/daily-digest.js';
import { dailyPass } from './functions/daily-pass.js';
import { forecastChanged } from './functions/forecast-changed.js';
import { hourlySchedulesRunIn } from './schedules.js';

/**
 * Every function a deployment in this environment serves.
 *
 * The two hourly crons are absent in production and in preview, and present in
 * every environment that is not named. Today that is the `develop` lane and a
 * developer's own machine, because those are the only two there are; a custom
 * environment added later would carry the crons until somebody names it, which
 * is the deny-list's deliberate direction rather than an oversight.
 * `schedules.ts` says why each of the two is stood down and what turns it back
 * on. `forecastChanged` is served in every environment, because it is not a
 * schedule: it runs when something sends `trellis/forecast.changed` and never on
 * its own.
 *
 * The list is the whole of the switch. Inngest is told what an app holds when
 * the app syncs, so a function this stops naming is archived in that
 * environment and stops firing there, and a function it names again comes back.
 *
 * @param source - The environment to read. Defaults to the real one.
 * @returns The functions this deployment registers with Inngest.
 */
export function engineFunctionsFor(source?: NodeJS.ProcessEnv) {
  const hourly = hourlySchedulesRunIn(source) ? [dailyPass, dailyDigest] : [];
  return [...hourly, forecastChanged];
}

/** Every function this engine serves, which is what the handler registers. */
export const engineFunctions = engineFunctionsFor();
