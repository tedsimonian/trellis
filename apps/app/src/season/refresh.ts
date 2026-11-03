import { MILLISECONDS_PER_HOUR } from '@trellis/domain';

// The fastest cadence Open-Meteo publishes at is hourly; ICON runs every three hours and IFS
// every six, per its model table at https://open-meteo.com/en/docs.
const FORECAST_REFRESH_INTERVAL_MS = MILLISECONDS_PER_HOUR;

export interface ForecastAge {
  readonly issuedAt: string;
  readonly at: Date;
}

export function forecastIsWorthFetching(age: ForecastAge): boolean {
  const issued = Date.parse(age.issuedAt);
  if (Number.isNaN(issued)) return true;
  return age.at.getTime() - issued >= FORECAST_REFRESH_INTERVAL_MS;
}
