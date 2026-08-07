import { argument, loadEnv, required } from '@trellis/config';
import { climateCellKey } from '@trellis/climate';

import { frostProviderFor } from './frost.js';
import { fetchForecast } from './open-meteo.js';
import { fetchObserved } from './observed.js';
import { writeRecording } from './source.js';

/**
 * Records a week of weather to `data/fixtures/weather` so a simulator run can
 * be replayed exactly.
 *
 * Two modes, and the difference between them is printed in the recording's own
 * provenance so it can never be lost.
 *
 *   pnpm weather:record -- --latitude 44.98 --longitude -93.26 \
 *     --timezone America/Chicago --now 2026-08-07
 *
 *   pnpm weather:record -- --latitude 44.98 --longitude -93.26 \
 *     --timezone America/Chicago --now 2026-08-07 \
 *     --observed-from 2024-04-15 --replay-as 2027-04-15
 */
const env = loadEnv();
const latitude = Number(required('latitude'));
const longitude = Number(required('longitude'));
const timezone = required('timezone');
const now = new Date(`${required('now')}T00:00:00Z`);
const cellKey = climateCellKey(latitude, longitude);
const observedFrom = argument('observed-from');

const forecast =
  observedFrom === undefined
    ? await fetchForecast(
        {
          host: env.TRELLIS_FORECAST_HOST,
          latitude,
          longitude,
          timezone,
          cellKey,
          timeoutMs: env.TRELLIS_REQUEST_TIMEOUT_MS,
          provider: frostProviderFor(env.TRELLIS_FROST_PROVIDER),
          apiKey: env.TRELLIS_OPEN_METEO_API_KEY,
        },
        now,
      )
    : await fetchObserved(
        {
          host: env.TRELLIS_ARCHIVE_HOST,
          latitude,
          longitude,
          timezone,
          cellKey,
          timeoutMs: env.TRELLIS_REQUEST_TIMEOUT_MS,
          startDate: observedFrom,
          replayAs: argument('replay-as'),
        },
        now,
      );

const written = await writeRecording(forecast);
console.log(forecast.provenance);
for (const day of forecast.days) {
  console.log(
    `  ${day.date}  tmin ${day.temperature_min_c.toFixed(1)}C  tmax ${day.temperature_max_c.toFixed(1)}C  ` +
      `rain ${day.precipitation_mm.toFixed(1)}mm  soil ${day.soil_temperature_c?.toFixed(1) ?? '-'}C  ` +
      `P(frost) ${String(Math.round(day.frost_probability * 100))}% ${day.frost_band}`,
  );
}
console.log(`wrote ${written}`);
