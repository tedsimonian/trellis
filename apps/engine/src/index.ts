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

import { dailyDigest } from './functions/daily-digest.js';
import { dailyPass } from './functions/daily-pass.js';
import { forecastChanged } from './functions/forecast-changed.js';

/** Every function this engine serves, which is what the handler registers. */
export const engineFunctions = [dailyPass, dailyDigest, forecastChanged];
