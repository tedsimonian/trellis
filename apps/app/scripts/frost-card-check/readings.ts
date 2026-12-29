import {
  addDays,
  type CalendarDay,
  type Forecast,
  type ForecastDay,
  forecastDaySchema,
  formatIsoDate,
  nightWasAnswered,
  parseIsoDate,
} from '@trellis/domain';

import { SEEDED_SEASON } from '../../src/generated/seeded-season';

const ROW_ANSWERS = ['absent', 'silent', 'clear', 'frost'] as const;

export type RowAnswer = (typeof ROW_ANSWERS)[number];

export type Reading = ReadonlyMap<CalendarDay, RowAnswer>;

const FROSTY_LOW_C = -2;

const CLEAR_LOW_C = 12;

const CERTAIN = 1;

const NEVER = 0;

const MODELS_ASKED = 4;

const SEED_ROWS = SEEDED_SEASON.forecast.days;

export function dayAfter(day: CalendarDay, days = 1): CalendarDay {
  return formatIsoDate(addDays(parseIsoDate(day), days));
}

const ROW_FACTS: Readonly<
  Record<Exclude<RowAnswer, 'absent'>, Readonly<Record<string, number | string | null>>>
> = {
  silent: { frost_probability: null, frost_band: null, frost_member_count: 0 },
  clear: {
    temperature_min_c: CLEAR_LOW_C,
    frost_probability: NEVER,
    frost_band: 'none',
    frost_member_count: MODELS_ASKED,
  },
  frost: {
    temperature_min_c: FROSTY_LOW_C,
    frost_probability: CERTAIN,
    frost_band: 'high',
    frost_member_count: MODELS_ASKED,
  },
};

function rowWith(seed: ForecastDay, date: CalendarDay, answer: RowAnswer): ForecastDay | null {
  if (answer === 'absent') return null;
  const facts = ROW_FACTS[answer];
  const night = answer === 'silent' ? {} : { night_ahead: facts };
  return forecastDaySchema.parse({ ...seed, date, ...facts, ...night });
}

export function forecastOf(today: CalendarDay, reading: Reading): Forecast {
  const days = SEED_ROWS.flatMap((seed, offset) => {
    const date = dayAfter(today, offset);
    const row = rowWith(seed, date, reading.get(date) ?? 'clear');
    return row === null ? [] : [row];
  });
  return { ...SEEDED_SEASON.forecast, issued_at: `${today}T00:00:00.000Z`, days };
}

export function readingsFrom(today: CalendarDay, lastNight: CalendarDay): readonly Reading[] {
  let readings: Reading[] = [new Map<CalendarDay, RowAnswer>()];
  for (let night = today; night <= lastNight; night = dayAfter(night)) {
    readings = readings.flatMap((reading) =>
      ROW_ANSWERS.map((answer) => new Map<CalendarDay, RowAnswer>([...reading, [night, answer]])),
    );
  }
  return readings;
}

export function answerIn(forecast: Forecast, night: CalendarDay): RowAnswer {
  const row = forecast.days.find((day) => day.date === night);
  if (row === undefined) return 'absent';
  if (!nightWasAnswered(row)) return 'silent';
  return row.night_ahead.frost_band === 'none' ? 'clear' : 'frost';
}
