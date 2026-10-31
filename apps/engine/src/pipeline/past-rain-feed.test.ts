import assert from 'node:assert/strict';
import { test } from 'node:test';

import { calendarDay } from '@trellis/domain';
import { fetchForecast, MULTI_MODEL_MEMBERS, multiModelProvider } from '@trellis/weather/pure';

const PAST = 7;
const AHEAD = 7;
const DATES = Array.from({ length: PAST + AHEAD }, (_, index) =>
  calendarDay(`2027-07-${String(index + 1).padStart(2, '0')}`),
);
const TODAY_INDEX = PAST;

function series(value: (index: number) => number | null): (number | null)[] {
  return DATES.map((_, index) => value(index));
}

const RAINY_YESTERDAY = 83;

function aggregate(): unknown {
  return {
    latitude: 44.98,
    longitude: -93.26,
    timezone: 'America/Chicago',
    daily: {
      time: DATES,
      temperature_2m_min: series(() => 12),
      temperature_2m_max: series(() => 24),
      precipitation_sum: series((index) => {
        if (index === TODAY_INDEX - 1) return RAINY_YESTERDAY;
        if (index === TODAY_INDEX - 3) return null;
        return index === TODAY_INDEX + 2 ? 4 : 0;
      }),
    },
  };
}

function members(): unknown {
  const daily: Record<string, unknown> = { time: DATES };
  for (const model of MULTI_MODEL_MEMBERS) {
    daily[`temperature_2m_min_${model}`] = series(() => 12);
    daily[`temperature_2m_max_${model}`] = series(() => 24);
  }
  return { daily };
}

async function forecastWithStubbedFeed() {
  const asked: URL[] = [];
  const real = globalThis.fetch;
  globalThis.fetch = (input: Parameters<typeof fetch>[0]): Promise<Response> => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    asked.push(url);
    const body = url.searchParams.has('models') ? members() : aggregate();
    return Promise.resolve(Response.json(body));
  };
  try {
    const forecast = await fetchForecast(
      {
        host: 'https://feed.invalid',
        latitude: 44.98,
        longitude: -93.26,
        timezone: 'America/Chicago',
        cellKey: '44.98,-93.26',
        timeoutMs: 1000,
        provider: multiModelProvider,
      },
      new Date('2027-07-08T12:00:00Z'),
    );
    return { forecast, asked };
  } finally {
    globalThis.fetch = real;
  }
}

await test('the forecast asks for the last week and keeps it apart from the days ahead', async () => {
  const { forecast, asked } = await forecastWithStubbedFeed();
  for (const url of asked) assert.equal(url.searchParams.get('past_days'), String(PAST));
  assert.equal(forecast.days[0]?.date, DATES[TODAY_INDEX]);
  assert.equal(forecast.days.length, AHEAD);
  assert.deepEqual(
    forecast.recent_rain.map((row) => row.date),
    DATES.slice(0, PAST).filter((_, index) => index !== TODAY_INDEX - 3),
  );
});

await test('the rain that fell yesterday is carried and a day with no reading is left out', async () => {
  const { forecast } = await forecastWithStubbedFeed();
  const yesterday = forecast.recent_rain.find((row) => row.date === DATES[TODAY_INDEX - 1]);
  assert.equal(yesterday?.precipitation_mm, RAINY_YESTERDAY);
  assert.equal(
    forecast.recent_rain.some((row) => row.date === DATES[TODAY_INDEX - 3]),
    false,
  );
});
