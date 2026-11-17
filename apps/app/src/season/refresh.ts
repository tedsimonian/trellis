import { MILLISECONDS_PER_HOUR } from '@trellis/domain';

const FORECAST_REFRESH_INTERVAL_MS = MILLISECONDS_PER_HOUR;

export interface ForecastAge {
  readonly issuedAt: string;
  readonly at: Date;
}

/**
 * Says whether a forecast is old enough to fetch again: an hour, the fastest cadence Open-Meteo publishes at. A forecast whose issue time cannot be read is always worth fetching.
 */
export function forecastIsWorthFetching(age: ForecastAge): boolean {
  const issued = Date.parse(age.issuedAt);
  if (Number.isNaN(issued)) return true;
  return age.at.getTime() - issued >= FORECAST_REFRESH_INTERVAL_MS;
}
