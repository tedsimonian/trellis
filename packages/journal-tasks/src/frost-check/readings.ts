import type { CalendarDay } from '@trellis/domain';

import type { Night, PageAsked } from '../sample-journal.js';

const NIGHT_WORDS = [
  'clear',
  'watch',
  'elevated',
  'frosty',
  'no_answer',
  'no_row',
] as const satisfies readonly Night[];

export type HeardOfANight = Night | 'the_read_failed';

export interface Reading extends Pick<PageAsked, 'crops'> {
  readonly nights: NonNullable<PageAsked['nights']>;
  readonly climateWasRead: boolean;
}

export const FROSTY_WORDS: ReadonlySet<HeardOfANight> = new Set(['elevated', 'frosty']);

export const SILENT_WORDS: ReadonlySet<HeardOfANight> = new Set([
  'no_answer',
  'no_row',
  'the_read_failed',
]);

/** Gives every forecast the nights can get: each word for each night, and a read that failed. */
export function everyForecast(nights: readonly CalendarDay[]): readonly Reading[] {
  const worded = nights.reduce<readonly Readonly<Record<string, Night>>[]>(
    (forecasts, night) =>
      forecasts.flatMap((forecast) => NIGHT_WORDS.map((word) => ({ ...forecast, [night]: word }))),
    [{}],
  );
  return [...worded, 'the_read_failed' as const].map((forecast) => ({
    nights: forecast,
    climateWasRead: true,
  }));
}

/** Adds every forecast again with the climate read failed, and again with no crop record read. */
export function withOtherReadsFailing(readings: readonly Reading[]): readonly Reading[] {
  return readings.flatMap((reading): readonly Reading[] => [
    reading,
    { ...reading, climateWasRead: false },
    { ...reading, crops: 'no_record_was_read' },
  ]);
}

export function heardOf(reading: Reading, night: CalendarDay): HeardOfANight {
  const { nights } = reading;
  return nights === 'the_read_failed' ? nights : (nights[night] ?? 'clear');
}

export function canAskSomethingNew(reading: Reading): boolean {
  return (
    reading.nights !== 'the_read_failed' && reading.climateWasRead && reading.crops === undefined
  );
}
