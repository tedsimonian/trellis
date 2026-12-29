export { inngest } from './inngest.js';

import { dailyDigest } from './functions/daily-digest.js';
import { dailyPass } from './functions/daily-pass.js';
import { forecastChanged } from './functions/forecast-changed.js';
import { journalPages } from './functions/journal-pages.js';
import { pullSensorDays } from './functions/pull-sensor-days.js';
import { pushReceipts } from './functions/push-receipts.js';
import { hourlySchedulesRunIn } from './schedules.js';

function engineFunctionsFor(source?: NodeJS.ProcessEnv) {
  const hourly = hourlySchedulesRunIn(source)
    ? [dailyPass, dailyDigest, pullSensorDays, journalPages]
    : [];
  return [...hourly, forecastChanged, pushReceipts];
}

export const engineFunctions = engineFunctionsFor();
