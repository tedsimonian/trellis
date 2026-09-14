// Open-Meteo's fastest model, GFS, publishes a new run every hour; ICON runs every three and IFS
// every six, per its model table at https://open-meteo.com/en/docs.
const FORECAST_REFRESH_INTERVAL_MS = 60 * 60 * 1000;

export interface ForecastAge {
  readonly issuedAt: string;
  readonly at: Date;
}

export function forecastIsWorthFetching(age: ForecastAge): boolean {
  const issued = Date.parse(age.issuedAt);
  if (Number.isNaN(issued)) return true;
  return age.at.getTime() - issued >= FORECAST_REFRESH_INTERVAL_MS;
}
