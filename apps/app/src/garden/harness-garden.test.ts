import type { Season } from '../day/season';
import type { Task } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { cardStatus, statusKicker } from '../day/card';
import { dayBounds } from '../day/calendar';
import { buildDay } from '../day/day';
import { taskDetail } from '../day/detail';
import { METRIC } from '../day/season.test-helper';
import {
  HARNESS_RESTING_SEASON,
  HARNESS_SOWING_SEASON,
  HARNESS_TODAY,
  SOWING_JOB_FILED,
  SOWING_JOB_HEADLINE,
  STATUS_KEYS,
  STATUS_KICKERS,
  statusSeason,
  type StatusFixture,
} from './harness-garden';

/**
 * The six status gardens, proved to be under the six statuses they are named
 * for, at every hour of the day the harness photographs.
 *
 * The visual harness photographs one of these per status and waits for the
 * kicker before the shutter. A fixture whose window drifted off its own status
 * would cost a whole capture run to discover, so the windows are held here
 * instead: the real `buildDay` builds the day, the real `cardStatus` decides
 * what the card is under, and the real `statusKicker` writes the words.
 *
 * **The sweep is the point of this file.** The day the app draws is not read at
 * the fixture's own clock: `dayScreen` shows the last day the season reaches and
 * reads it at the time of day it is now, so the instant behind a picture is
 * whatever hour the capture ran at. The late fixture was written against a noon
 * clock and photographed at half past one in the morning, which drew a card
 * that was still open, and the run waited its whole ten minutes out for a
 * sentence the app was never going to say. So each fixture is checked across the
 * whole day rather than at one instant of it.
 *
 * It is also what lets `tools/visual-harness/src/surfaces.test.ts` recognise
 * four lines the product composes at run time, because the strings it searches
 * for are the ones asserted here.
 */

/** Hours in a day, which is how many instants the sweep visits. */
const HOURS_IN_A_DAY = 24;

/** Milliseconds in an hour, for stepping the sweep across the day. */
const MILLISECONDS_PER_HOUR = 60 * 60 * 1000;

/**
 * How far into the day the sweep starts, in milliseconds.
 *
 * A late card is the one status that cannot hold for the whole day: its window
 * has to touch the day to reach it at all and has to have closed for it to be
 * late, so there is always a sliver at the top of the day before it closes.
 * `STATUS_JOBS` closes it a millisecond in, which makes that sliver the smallest
 * it can be, and the sweep starts on the first instant past it. Past and not on
 * it: `taskWindowState` calls a window overdue only once the instant is beyond
 * its end, so the closing millisecond itself is still open.
 */
const SWEEP_STARTS_MS = 2;

/** Every instant of the day the harness could draw a picture at. */
function everyHourOfTheDay(): readonly Date[] {
  const bounds = dayBounds(HARNESS_TODAY);
  if (bounds === null) throw new Error(`${HARNESS_TODAY} is not a date.`);
  const start = bounds.from.getTime();
  const hours = Array.from(
    { length: HOURS_IN_A_DAY },
    (_unused, hour) => new Date(start + hour * MILLISECONDS_PER_HOUR + SWEEP_STARTS_MS),
  );
  return [...hours, new Date(bounds.to.getTime() - 1)];
}

/** The one card a fixture puts on the day, read at one instant of it. */
function cardOf(status: StatusFixture, at: Date): Task {
  return onlyCardOf(statusSeason(status), status, at);
}

/**
 * The one card a fixture season puts on the day.
 *
 * @param season - The fixture's season.
 * @param named - What the fixture is called, for the failure.
 * @param at - The instant the day is read at.
 * @returns The job on the stage.
 * @throws {Error} When the fixture released nothing, or released more than one job.
 */
function onlyCardOf(season: Season, named: string, at: Date): Task {
  const day = buildDay(season, HARNESS_TODAY, at, METRIC, []);
  const [task, ...rest] = day?.tasks ?? [];
  if (task === undefined)
    throw new Error(`The ${named} fixture released no job at ${at.toISOString()}.`);
  if (rest.length > 0)
    throw new Error(`The ${named} fixture released more than one job at ${at.toISOString()}.`);
  return task;
}

describe('the status fixtures the harness photographs', () => {
  it.each(STATUS_KEYS)(
    'stays under the %s status all day, whatever hour the shutter goes',
    (status) => {
      const drawn = everyHourOfTheDay().map((at) => cardStatus(cardOf(status, at), at));

      expect(new Set(drawn)).toEqual(new Set([status]));
    },
  );

  it.each(STATUS_KEYS)('says over it what the harness waits for, all day, on %s', (status) => {
    const said = everyHourOfTheDay().map((at) => statusKicker(cardOf(status, at), at).phrase);

    expect(new Set(said)).toEqual(new Set([STATUS_KICKERS[status]]));
  });

  it('gives the six six different sentences, so no run can photograph the wrong one', () => {
    expect(new Set(Object.values(STATUS_KICKERS)).size).toBe(STATUS_KEYS.length);
  });
});

/**
 * The sowing fixture, proved to say the two sentences the visual harness is
 * keyed to, at every hour of the day it photographs.
 *
 * `task-detail`, `task-detail-expanded` and `diary-filed` are all reached by
 * naming the job on the stage: the first two press the card by its headline and
 * the third waits for the entry that answering it files. Until 19 August 2026
 * those names were the seeded season's, which is real data replayed against the
 * wall clock, so a heat run in the recording moved the stack and all three lost
 * their picture: the two presses went looking for a card that was not there, and
 * the wait for the entry held the whole run for ten minutes.
 *
 * This is what makes that a millisecond instead. The real `buildDay` builds the
 * day, the real templates write the words, and the real `taskDetail` decides
 * what the screen behind the card draws, so a fixture that drifted off any of
 * the three fails here rather than in a capture run.
 */
describe('the sowing fixture the harness photographs', () => {
  it('puts one job on the stage all day, headed with the sentence the harness presses', () => {
    const said = everyHourOfTheDay().map(
      (at) => onlyCardOf(HARNESS_SOWING_SEASON, 'sowing', at).headline,
    );

    expect(new Set(said)).toEqual(new Set([SOWING_JOB_HEADLINE]));
  });

  it('files the entry the diary surface waits for, all day', () => {
    const filed = everyHourOfTheDay().map(
      (at) => onlyCardOf(HARNESS_SOWING_SEASON, 'sowing', at).diary_headline,
    );

    expect(new Set(filed)).toEqual(new Set([SOWING_JOB_FILED]));
  });

  it('draws both disclosures the expanded detail surface presses', () => {
    const detail = detailAtNoon();

    expect(detail.technique?.question).toBe('How do I thin?');
    expect(detail.whyNow).not.toBeNull();
  });

  it('draws the figures table the detail surface is a picture of', () => {
    const detail = detailAtNoon();

    expect(detail.figures.length).toBeGreaterThan(0);
  });
});

/**
 * The resting fixture, proved to draw a quiet day saying both halves of its
 * reason, at every hour the harness might photograph it at.
 *
 * The same sweep and the same argument as the six above: `day-resting` waits on
 * the rain half before the shutter, and a fixture that drew a job, or drew the
 * closing half on its own, would cost a whole capture run to discover. The
 * sentence is not restated here, because `held/spoken.ts` writes it and this is
 * a claim about the fixture rather than about the words.
 */
describe('the resting fixture the harness photographs', () => {
  it('puts nothing on the stage all day', () => {
    const held = everyHourOfTheDay().map(
      (at) => buildDay(HARNESS_RESTING_SEASON, HARNESS_TODAY, at, METRIC, [])?.tasks.length,
    );

    expect(new Set(held)).toEqual(new Set([0]));
  });

  it('says both halves of the reason all day, rain first', () => {
    const said = everyHourOfTheDay().map(
      (at) => buildDay(HARNESS_RESTING_SEASON, HARNESS_TODAY, at, METRIC, [])?.restReason,
    );

    expect(new Set(said)).toEqual(
      new Set([
        'Rain in the next three days covers the watering, and nothing has a window closing this week.',
      ]),
    );
  });
});

/** Midday of the day the sowing fixture is drawn on, which every hour above sweeps past. */
const NOON_HOUR = 12;

/** The task detail view behind the sowing fixture's one card, read at midday. */
function detailAtNoon(): ReturnType<typeof taskDetail> {
  const bounds = dayBounds(HARNESS_TODAY);
  if (bounds === null) throw new Error(`${HARNESS_TODAY} is not a date.`);
  const at = new Date(bounds.from.getTime() + NOON_HOUR * MILLISECONDS_PER_HOUR);
  const task = onlyCardOf(HARNESS_SOWING_SEASON, 'sowing', at);
  return taskDetail(HARNESS_SOWING_SEASON, task, at, METRIC);
}
