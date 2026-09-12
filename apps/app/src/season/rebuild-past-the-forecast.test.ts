import type { Forecast } from '@trellis/domain';
import { describe, expect, it, vi } from 'vitest';

import { bookRows } from '../diary/book';
import { lastForecastDateBy, seasonFromWire } from '../day/season';
import { METRIC } from '../day/season.test-helper';
import { SEEDED_SEASON, type WireSeededSeason } from '../generated/seeded-season';
import { noticeFor } from '../notice';
import { stamp, type AnswerLog } from '../record/answers';
import { reforecastSeason, replannedSeason } from './replan';
import { REPLAN_INVESTMENT, dayAt, secondBed, seededCrops } from './season.test-helper';
import { forecastStillReaches } from './sown';

/**
 * A rebuild asked for on a day the weather no longer reaches.
 *
 * The engine plans the days of the forecast it is handed, so a rebuild carried
 * out against weather that is entirely behind today plans no days at all. Before
 * 29 August 2026 the phone carried that rebuild out and stored what came back:
 * on the committed season, 58 planned days became 9 and not one of them was at
 * or after the day of the rebuild. Nothing anywhere refused it and nothing said
 * so, and the day screen went on drawing cards carried forward from earlier days
 * by `coversDay`, so the surface looked ordinary while the plan behind it had
 * gone.
 *
 * The season a gardener is holding is the thing being protected, and it is not
 * recoverable: the plan on the phone is the only plan there is, because
 * `seasonFromWire` writes `origin: 'device'` and no engine-planned season has
 * ever reached a handset.
 *
 * What the gardener is told is deliberately nothing new. A refused rebuild
 * leaves the season carrying the weather it already had, so `lastForecastDateBy`
 * still names a day and the quiet strip already writes "I have not been able to
 * check your weather since {day}". That is the design system's own sentence for
 * exactly this state, and it is why the last case here asks the notice rather
 * than inventing a second one.
 */

/** The day the plan opens on, which is the first day of the committed weather. */
const FIRST_DAY = dayAt(0);

/** The last day the committed forecast holds a row for. */
const LAST_FORECAST_DAY =
  SEEDED_SEASON.forecast.days[SEEDED_SEASON.forecast.days.length - 1]?.date ?? '';

/**
 * A day past every row of the committed forecast, taken out of the plan's own
 * days rather than typed, so it moves when the three seed files move.
 *
 * Three days past the last row, which is a gardener who has been out of signal
 * for the best part of a week and then answers a card. Every rebuild but the
 * three that fetch weather of their own plans against the season's stored
 * forecast, so this is the day the phone reaches with nothing left to plan on.
 */
const PAST_THE_WEATHER = dayAt(
  SEEDED_SEASON.days.findIndex((day) => day.date === LAST_FORECAST_DAY) + 3,
);

/** How far the plan reaches on a day, counting only the days still ahead. */
function daysStillAhead(wire: WireSeededSeason, today: string): number {
  return wire.days.filter((day) => day.date >= today).length;
}

describe('a rebuild asked for past the end of the stored weather', () => {
  it('leaves the plan exactly as it stood rather than emptying it', () => {
    const rebuilt = reforecastSeason({
      wire: SEEDED_SEASON,
      spaces: SEEDED_SEASON.spaces,
      crops: seededCrops(),
      forecast: SEEDED_SEASON.forecast,
      today: PAST_THE_WEATHER,
      answered: new Set(),
    });

    expect(rebuilt.days).toStrictEqual(SEEDED_SEASON.days);
    expect(rebuilt.forecast).toStrictEqual(SEEDED_SEASON.forecast);
    // The figure the defect was measured at: the plan reaches past the day the
    // rebuild was asked for, where before it reached nothing at all.
    expect(daysStillAhead(rebuilt, PAST_THE_WEATHER)).toBeGreaterThan(0);
    expect(daysStillAhead(rebuilt, PAST_THE_WEATHER)).toBe(
      daysStillAhead(SEEDED_SEASON, PAST_THE_WEATHER),
    );
  });

  it('still rebuilds on the last day the weather does reach', () => {
    // The other side of the same guard, so a refusal that refused everything
    // would fail here rather than reading as a pass above. A bed added on that
    // day is work the plan did not hold a moment before, so a plan that came
    // back unchanged is a rebuild that never ran.
    const rebuilt = replannedSeason({
      wire: { ...SEEDED_SEASON, timeInvestment: REPLAN_INVESTMENT },
      spaces: [...SEEDED_SEASON.spaces, secondBed()],
      crops: seededCrops(),
      forecast: SEEDED_SEASON.forecast,
      today: LAST_FORECAST_DAY,
      answered: new Set(),
      added: { noun: 'space', count: 1 },
    });

    expect(daysStillAhead(rebuilt, LAST_FORECAST_DAY)).toBeGreaterThan(0);
    expect(rebuilt.days).not.toStrictEqual(SEEDED_SEASON.days);
  });

  it('keeps the bed the gardener just described, and says nothing about a rebuild', () => {
    // The garden is a fact the gardener stated and survives whatever else is
    // true; the plan is the half that cannot be rebuilt. That is the sentence
    // `withStocked` and `withRemoved` already say about their own two steps.
    const bed = secondBed();
    const withBed = replannedSeason({
      wire: { ...SEEDED_SEASON, timeInvestment: REPLAN_INVESTMENT },
      spaces: [...SEEDED_SEASON.spaces, bed],
      crops: seededCrops(),
      forecast: SEEDED_SEASON.forecast,
      today: PAST_THE_WEATHER,
      answered: new Set(),
      added: { noun: 'space', count: 1 },
    });

    expect(withBed.spaces.map((space) => space.id)).toContain(bed.id);
    expect(withBed.days).toStrictEqual(SEEDED_SEASON.days);
    // Nothing moved, so nothing is claimed to have moved, and the account of
    // whatever rebuild really did move something is left where it was.
    expect(withBed.replan).toStrictEqual(SEEDED_SEASON.replan);
  });

  it('leaves the gardener reading that the weather is out of date', () => {
    const rebuilt = reforecastSeason({
      wire: SEEDED_SEASON,
      spaces: SEEDED_SEASON.spaces,
      crops: seededCrops(),
      forecast: SEEDED_SEASON.forecast,
      today: PAST_THE_WEATHER,
      answered: new Set(),
    });
    const lastKnown = lastForecastDateBy(seasonFromWire(rebuilt), PAST_THE_WEATHER);

    expect(lastKnown).toBe(LAST_FORECAST_DAY);
    expect(
      noticeFor({
        today: PAST_THE_WEATHER,
        lastKnown,
        reachability: 'reachable',
        saveFailed: false,
        refusedJob: null,
        replan: rebuilt.replan,
        away: null,
        offer: null,
        comingBack: null,
      }),
    ).toStrictEqual({ kind: 'stale', lastKnown: LAST_FORECAST_DAY });
  });
});

/**
 * The zones the refusal is asked from.
 *
 * Nine hours ahead of UTC and nine behind it, which is the pair
 * `day/last-day.test.ts` uses and for the same reason: it puts one gardener on
 * either side of every UTC day boundary the season's rows sit on.
 */
const DEVICE_ZONES = ['Asia/Seoul', 'America/Anchorage'] as const;

describe.each(DEVICE_ZONES)('the refusal read from %s', (zone) => {
  it('is one comparison of two calendar days and moves with no clock', () => {
    // `vi.stubEnv` rather than a write to `process.env`, because this file sits
    // under `apps/app/src`, which is the code Metro puts on the device and which
    // `eslint.config.mjs` therefore hands Hermes globals rather than Node's.
    vi.stubEnv('TZ', zone);

    expect(forecastStillReaches(SEEDED_SEASON, PAST_THE_WEATHER)).toBe(false);
    expect(forecastStillReaches(SEEDED_SEASON, LAST_FORECAST_DAY)).toBe(true);
    expect(forecastStillReaches(SEEDED_SEASON, FIRST_DAY)).toBe(true);

    const rebuilt = reforecastSeason({
      wire: SEEDED_SEASON,
      spaces: SEEDED_SEASON.spaces,
      crops: seededCrops(),
      forecast: SEEDED_SEASON.forecast,
      today: PAST_THE_WEATHER,
      answered: new Set(),
    });

    expect(rebuilt.days).toStrictEqual(SEEDED_SEASON.days);

    vi.unstubAllEnvs();
  });
});

/**
 * A rebuild asked for on a day the weather reaches past but does not reach.
 *
 * The other shape of the same question, and it arrived on 12 September 2026 with
 * the rule that drops a day the source gave an incomplete reading for. A morning
 * the aggregate answered short of, while answering for the rest of the week,
 * leaves a forecast whose first row is tomorrow, and `forecastCarriesARebuild`
 * says yes to it, correctly: the weather really does reach past today.
 *
 * What that used to cost was today. The plan took its first day off the first row
 * of the forecast, so it opened on tomorrow, while the half of the rebuild that
 * keeps the past kept only the days strictly behind today. Today's whole row fell
 * between the two and left the wire: every card on the gardener's stage that
 * morning went with it, the week's budget stopped counting them, and the diary is
 * written from the cards on the days behind today, so an entry for work really
 * done went with them and could not be got back.
 *
 * The plan is anchored on the day being planned instead. Today is replanned
 * against whatever weather there is for it, which here is none, and a day with no
 * weather raises no weather job; that is the honest answer and it is the whole
 * point of dropping the row. Everything that is not about the weather is planned
 * exactly as it always was, on a day that is still there.
 */

/** The day the rebuild is asked for, with a day of the plan already behind it. */
const REBUILT_ON = dayAt(1);

/**
 * The committed weather with the day of the rebuild taken out of it.
 *
 * One row removed and nothing else touched, which is exactly what the edge does
 * to a day the source gave an incomplete reading for.
 *
 * @returns The forecast, reaching past the rebuild without reaching it.
 */
function withoutTodaysRow(): Forecast {
  return {
    ...SEEDED_SEASON.forecast,
    days: SEEDED_SEASON.forecast.days.filter((day) => day.date !== REBUILT_ON),
  };
}

/**
 * The plan rebuilt on that day against that weather.
 *
 * @returns The season to store.
 */
function rebuiltWithTodayMissing(): WireSeededSeason {
  return reforecastSeason({
    wire: SEEDED_SEASON,
    spaces: SEEDED_SEASON.spaces,
    crops: seededCrops(),
    forecast: withoutTodaysRow(),
    today: REBUILT_ON,
    answered: new Set(),
  });
}

/** A job on today that the rebuild goes on offering, which is what a gardener answers. */
function jobAnsweredToday(): string {
  const job = SEEDED_SEASON.days
    .find((day) => day.date === REBUILT_ON)
    ?.released.find((candidate) => candidate.family === 'water.outdoor');
  if (job === undefined) throw new Error('The committed plan offers no watering job on that day.');
  return job.id;
}

describe('a rebuild against weather that reaches past today without reaching it', () => {
  it('opens the plan on today rather than on the first day the weather has left', () => {
    const rebuilt = rebuiltWithTodayMissing();

    expect(rebuilt.days.map((day) => day.date)).toContain(REBUILT_ON);
    // Stated from the other end too, because the failure was a hole rather than
    // a short plan: the first day at or after the rebuild has to be the day of
    // the rebuild and not the day after it.
    expect(rebuilt.days.find((day) => day.date >= REBUILT_ON)?.date).toBe(REBUILT_ON);
  });

  it('keeps the entry the diary files against a job answered on that day', () => {
    // The loss that cannot be undone. An entry is written from the card the
    // answer names, so a card that has left the plan is an entry the book can
    // never draw again, for work the gardener really did.
    const answered = jobAnsweredToday();
    const log: AnswerLog = [
      stamp(
        {
          answer: 'done',
          taskId: answered,
          effectiveOn: REBUILT_ON,
          answeredOn: REBUILT_ON,
          source: 'just-now',
        },
        new Date(`${REBUILT_ON}T18:00:00.000Z`),
      ),
    ];
    const rebuilt = rebuiltWithTodayMissing();

    const entries = bookRows(seasonFromWire(rebuilt), log, dayAt(2), METRIC).flatMap((row) =>
      row.kind === 'entry' ? [row.entry] : [],
    );
    expect(entries.map((entry) => entry.date)).toContain(REBUILT_ON);
  });

  it('leaves every day behind today exactly as it stood', () => {
    // The other half of the seam. A rebuild rewrites from today forward and
    // keeps what the gardener has already lived through, and moving where the
    // plan opens must not have moved that line.
    const rebuilt = rebuiltWithTodayMissing();

    expect(rebuilt.days.filter((day) => day.date < REBUILT_ON)).toStrictEqual(
      SEEDED_SEASON.days.filter((day) => day.date < REBUILT_ON),
    );
  });
});
