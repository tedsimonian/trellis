import { argument, loadEnv, required } from '@trellis/config';
import { climateCellKey } from '@trellis/climate';
import { percentOf } from '@trellis/domain';

import { frostProviderFor } from './frost.js';
import { fetchForecast } from './open-meteo.js';
import { fetchObserved } from './observed.js';
import { SEASON_FIXTURE_DIR, writeRecording } from './source.js';

const env = loadEnv();
const latitude = Number(required('latitude'));
const longitude = Number(required('longitude'));
const timezone = required('timezone');
const now = new Date(`${required('now')}T00:00:00Z`);
const cellKey = climateCellKey(latitude, longitude);
const observedFrom = argument('observed-from');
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
if (days === undefined) {
  for (const day of forecast.days) {
    console.log(
      `  ${day.date}  tmin ${day.temperature_min_c.toFixed(1)}C  tmax ${day.temperature_max_c.toFixed(1)}C  ` +
        `rain ${day.precipitation_mm.toFixed(1)}mm  soil ${day.soil_temperature_c?.toFixed(1) ?? '-'}C  ` +
        `wind ${day.wind_speed_max_kmh?.toFixed(1) ?? '-'}km/h  ` +
        `et0 ${day.reference_evapotranspiration_mm?.toFixed(2) ?? '-'}mm  ` +
        `P(frost) ${day.frost_band === null ? 'no model answered' : `${String(Math.round(percentOf(day.frost_probability)))}% ${day.frost_band}`}`,
    );
  }
}
console.log(`wrote ${written}, ${String(forecast.days.length)} days`);
