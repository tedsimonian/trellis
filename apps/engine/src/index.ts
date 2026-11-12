export { inngest } from './inngest.js';

import { dailyDigest } from './functions/daily-digest.js';
import { dailyPass } from './functions/daily-pass.js';
import { forecastChanged } from './functions/forecast-changed.js';
import { pullSensorDays } from './functions/pull-sensor-days.js';
import { pushReceipts } from './functions/push-receipts.js';
import { hourlySchedulesRunIn } from './schedules.js';

// Inngest archives a function an app stops naming when it syncs, and restores it when the app
// names it again. https://www.inngest.com/docs/apps/cloud
function engineFunctionsFor(source?: NodeJS.ProcessEnv) {
  const hourly = hourlySchedulesRunIn(source) ? [dailyPass, dailyDigest, pullSensorDays] : [];
  return [...hourly, forecastChanged, pushReceipts];
}

export const engineFunctions = engineFunctionsFor();
