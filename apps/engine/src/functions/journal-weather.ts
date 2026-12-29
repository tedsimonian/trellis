import { climateCellKey } from '@trellis/climate/pure';
import type { TrellisEnv } from '@trellis/config';
import {
  type CalendarDay,
  type ForecastDay,
  type ForecastReading,
  readForecast,
} from '@trellis/domain';
import { type GardenPlace, type WeatherWord, weatherWordFor } from '@trellis/journal-tasks';
import {
  readOpenMeteo,
  TEMPERATURE_MAX_VARIABLE,
  TEMPERATURE_MIN_VARIABLE,
} from '@trellis/open-meteo';
import { fetchForecastWithPastDays, multiModelProvider } from '@trellis/weather/pure';
import { z } from 'zod';

const FORECAST_PATH = '/v1/forecast';

const WEATHER_CODE_VARIABLE = 'weather_code';

const oneDaySchema = z.object({
  daily: z.object({
    [WEATHER_CODE_VARIABLE]: z.array(z.number().nullable()),
    [TEMPERATURE_MAX_VARIABLE]: z.array(z.number().nullable()),
    [TEMPERATURE_MIN_VARIABLE]: z.array(z.number().nullable()),
  }),
});

export interface TodaysWeather {
  readonly word: WeatherWord | null;
  readonly temperatureC: number | null;
}

export interface PlaceForecast {
  readonly ahead: ForecastReading;
  readonly pastDays: readonly ForecastDay[];
}

export async function forecastFor(
  place: GardenPlace,
  settings: TrellisEnv,
  at: Date,
): Promise<PlaceForecast> {
  const { forecast, pastDays } = await fetchForecastWithPastDays(
    {
      host: settings.TRELLIS_FORECAST_HOST,
      latitude: place.latitude,
      longitude: place.longitude,
      timezone: place.timezone,
      cellKey: climateCellKey(place.latitude, place.longitude),
      timeoutMs: settings.TRELLIS_REQUEST_TIMEOUT_MS,
      provider: multiModelProvider,
      apiKey: settings.TRELLIS_OPEN_METEO_API_KEY,
    },
    at,
  );
  return { ahead: readForecast(forecast), pastDays };
}

function todaysWeatherUrl(place: GardenPlace, settings: TrellisEnv, today: CalendarDay): URL {
  const url = new URL(FORECAST_PATH, settings.TRELLIS_FORECAST_HOST);
  url.searchParams.set('latitude', String(place.latitude));
  url.searchParams.set('longitude', String(place.longitude));
  url.searchParams.set('timezone', place.timezone);
  url.searchParams.set('start_date', today);
  url.searchParams.set('end_date', today);
  url.searchParams.set(
    'daily',
    [WEATHER_CODE_VARIABLE, TEMPERATURE_MAX_VARIABLE, TEMPERATURE_MIN_VARIABLE].join(','),
  );
  const apiKey = settings.TRELLIS_OPEN_METEO_API_KEY;
  if (apiKey !== undefined) url.searchParams.set('apikey', apiKey);
  return url;
}

/** Reads the word and the temperature at the head of the page: the day's high, or its low when no high came. */
export async function todaysWeatherFor(
  place: GardenPlace,
  settings: TrellisEnv,
  today: CalendarDay,
): Promise<TodaysWeather> {
  const url = todaysWeatherUrl(place, settings, today);
  const { daily } = oneDaySchema.parse(
    await readOpenMeteo(url, settings.TRELLIS_REQUEST_TIMEOUT_MS),
  );
  return {
    word: weatherWordFor(daily[WEATHER_CODE_VARIABLE][0] ?? null),
    temperatureC: daily[TEMPERATURE_MAX_VARIABLE][0] ?? daily[TEMPERATURE_MIN_VARIABLE][0] ?? null,
  };
}
