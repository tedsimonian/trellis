export { inngest } from './inngest.js';
export { dailyPass } from './functions/daily-pass.js';
export { dailyDigest } from './functions/daily-digest.js';
export { forecastChanged } from './functions/forecast-changed.js';
export { pushReceipts } from './functions/push-receipts.js';
export { runExpirySweep } from './pipeline/expiry-sweep.js';
export { runSpacePass } from './pipeline/pass.js';
export { createEngineClient } from './supabase.js';
export { loadEngineEnv } from './env.js';
export { hourlySchedulesRunIn, refuseUnrunnableSchedules } from './schedules.js';

import { dailyDigest } from './functions/daily-digest.js';
import { dailyPass } from './functions/daily-pass.js';
import { forecastChanged } from './functions/forecast-changed.js';
import { pushReceipts } from './functions/push-receipts.js';
import { hourlySchedulesRunIn } from './schedules.js';

// Inngest archives a function an app stops naming when it syncs, and restores it when the app
// names it again. https://www.inngest.com/docs/apps/cloud
export function engineFunctionsFor(source?: NodeJS.ProcessEnv) {
  const hourly = hourlySchedulesRunIn(source) ? [dailyPass, dailyDigest] : [];
  return [...hourly, forecastChanged, pushReceipts];
}

export const engineFunctions = engineFunctionsFor();
