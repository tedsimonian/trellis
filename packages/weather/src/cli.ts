import { argument, loadEnv, required } from '@trellis/config';
import { climateCellKey } from '@trellis/climate';

import { frostProviderFor } from './frost.js';
import { fetchForecast } from './open-meteo.js';
import { fetchObserved } from './observed.js';
import { SEASON_FIXTURE_DIR, writeRecording } from './source.js';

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
 *
 * A third shape, which is the archive mode with `--days`. It records a whole
 * season rather than a week, into `data/fixtures/weather/seasons`, and it is
 * what `pnpm simulate:season` replays:
 *
 *   pnpm weather:record -- --latitude 44.98 --longitude -93.26 \
 *     --timezone America/Chicago --now 2026-08-12 \
 *     --observed-from 2025-03-01 --replay-as 2027-03-01 --days 245
 */
const env = loadEnv();
const latitude = Number(required('latitude'));
const longitude = Number(required('longitude'));
const timezone = required('timezone');
const now = new Date(`${required('now')}T00:00:00Z`);
const cellKey = climateCellKey(latitude, longitude);
const observedFrom = argument('observed-from');
// A span, in days. Absent means the forecast horizon, which is what a recording
// standing in for a forecast has to be. Present means a season, and a season
// recording is written somewhere else because nothing may hand one to the
// engine whole.
const days = argument('days') === undefined ? undefined : Number(required('days'));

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
          days,
          replayAs: argument('replay-as'),
        },
        now,
      );

const written = await writeRecording(forecast, days === undefined ? undefined : SEASON_FIXTURE_DIR);
console.log(forecast.provenance);
// A season is hundreds of rows and printing all of them buries the provenance,
// so only a week-long recording is listed day by day.
if (days === undefined) {
  for (const day of forecast.days) {
    console.log(
      `  ${day.date}  tmin ${day.temperature_min_c.toFixed(1)}C  tmax ${day.temperature_max_c.toFixed(1)}C  ` +
        `rain ${day.precipitation_mm.toFixed(1)}mm  soil ${day.soil_temperature_c?.toFixed(1) ?? '-'}C  ` +
        `wind ${day.wind_speed_max_kmh?.toFixed(1) ?? '-'}km/h  ` +
        `et0 ${day.reference_evapotranspiration_mm?.toFixed(2) ?? '-'}mm  ` +
        `P(frost) ${day.frost_band === null ? 'no model answered' : `${String(Math.round(day.frost_probability * 100))}% ${day.frost_band}`}`,
    );
  }
}
console.log(`wrote ${written}, ${String(forecast.days.length)} days`);
