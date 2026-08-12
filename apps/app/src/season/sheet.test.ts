import { tokens } from '@trellis/design-tokens';
import { describe, expect, it } from 'vitest';

import { addDays } from '../day/calendar';
import { loadSeason, type Season, type SeededDay } from '../day/season';
import { candidateOf, METRIC, seasonOf, type CandidateSpec } from '../day/season.test-helper';
import type { AnswerLog } from '../record/answers';
import { seasonSheet, type SeasonSheet, type SeasonSheetRow } from './sheet';

/**
 * The season sheet, against hand-built seasons.
 *
 * The seeded season is real data and moves whenever the fixture or the weather
 * recording moves, so a test that asserted on its rows would be testing the
 * fixture. What is asserted here is the rules: the month grouping, the run of
 * thin months collapsing into one heading, every form the when-label takes, the
 * week of finished work that stays lit, and the counts each heading states.
 */

/** A Monday, which is what the design system's own sheet is drawn on. */
const MONDAY = '2026-04-13';

/** The instant inside that Monday every state below is derived at. */
const AT = new Date(`${MONDAY}T07:42:00.000Z`);

/** A gardener who has answered nothing. */
const NOTHING_ANSWERED: AnswerLog = [];

/** The zone the seeded climate cell names, which the meta line states first. */
const SEEDED_ZONE = loadSeason().climate.hardiness_zone;

/** One day of a season, from the jobs released into it. */
function day(date: string, specs: readonly CandidateSpec[]): SeededDay {
  return { date, released: specs.map(candidateOf) };
}

/** A one-day-window job on a given day, which is the plainest shape a job takes. */
function onDay(id: string, date: string): CandidateSpec {
  return { id, from: date, to: nextDay(date), planting: `planting-${id}` };
}

/** The day after a `YYYY-MM-DD` day, which is where an exclusive window ends. */
function nextDay(date: string): string {
  return addDays(date, 1) ?? date;
}

/** A season holding one job per named day, each released on the day it opens. */
function seasonOfDays(dates: readonly string[]): Season {
  return seasonOf(dates.map((date, index) => day(date, [onDay(`job-${String(index)}`, date)])));
}

/** The sheet for a season, on the design system's own Monday. */
function sheetOf(season: Season, log: AnswerLog = NOTHING_ANSWERED): SeasonSheet {
  return seasonSheet({ season, date: MONDAY, at: AT, units: METRIC, log });
}

/** Every row of a sheet, in the order it draws them. */
function allRows(sheet: SeasonSheet): readonly SeasonSheetRow[] {
  return sheet.groups.flatMap((group) => group.rows);
}

/** The one label a season of a single job produces. */
function labelFor(from: string, to: string, log: AnswerLog = NOTHING_ANSWERED): string {
  const season = seasonOf([day(MONDAY, [{ id: 'job', from, to, planting: 'planting-one' }])]);
  return allRows(sheetOf(season, log))[0]?.when ?? '';
}

/** An answer log saying one job was done. */
function doneLog(taskId: string): AnswerLog {
  return [
    {
      answer: 'done',
      taskId,
      effectiveOn: MONDAY,
      answeredOn: MONDAY,
      occurredAt: `${MONDAY}T08:00:00.000Z`,
      source: 'just-now',
    },
  ];
}

describe('the when-label', () => {
  it('says Today when the window closes on the day being shown', () => {
    expect(labelFor(MONDAY, '2026-04-14')).toBe('Today');
  });

  it('says Late when the window has already closed', () => {
    expect(labelFor('2026-04-10', '2026-04-12')).toBe('Late');
  });

  it('names the weekday inside the coming week', () => {
    // Saturday the 18th is five days on, which is the design system's own `By Sat`.
    expect(labelFor(MONDAY, '2026-04-19')).toBe('By Sat');
  });

  it('names the week once a weekday would be ambiguous', () => {
    // Monday the 20th is seven days on, which is the system's own `Wk of 20`.
    expect(labelFor(MONDAY, '2026-04-21')).toBe('Wk of 20');
  });

  it('names a week by its Monday, wherever inside it the job falls', () => {
    // Thursday 7 May sits in the week of Monday 4 May, which is `Wk of 4`.
    expect(labelFor(MONDAY, '2026-05-08')).toBe('Wk of 4');
  });

  it('still names a week in the month after the one being shown', () => {
    expect(labelFor(MONDAY, '2026-05-26')).toBe('Wk of 25');
  });

  it('names a part of a month once a week would be a false precision', () => {
    expect(labelFor(MONDAY, '2026-06-11')).toBe('Early Jun');
  });

  it('names the late half of a month from the sixteenth', () => {
    expect(labelFor(MONDAY, '2026-07-24')).toBe('Late Jul');
  });

  it('says Ongoing for a job the season issues on more than one day', () => {
    const season = seasonOf([
      day('2026-06-01', [{ id: 'a', from: '2026-06-01', to: '2026-06-02', planting: 'p' }]),
      day('2026-06-02', [{ id: 'b', from: '2026-06-02', to: '2026-06-03', planting: 'p' }]),
    ]);
    expect(allRows(sheetOf(season))[0]?.when).toBe('Ongoing');
  });

  it('says Done once every occurrence has been answered', () => {
    expect(labelFor('2026-04-10', '2026-04-12', doneLog('job'))).toBe('Done');
  });
});

describe('a row', () => {
  it('is one job however many days issued it', () => {
    const season = seasonOf([
      day('2026-04-13', [{ id: 'a', from: MONDAY, to: '2026-04-14', planting: 'p' }]),
      day('2026-04-14', [{ id: 'b', from: '2026-04-14', to: '2026-04-15', planting: 'p' }]),
      day('2026-04-15', [{ id: 'c', from: '2026-04-15', to: '2026-04-16', planting: 'p' }]),
    ]);
    expect(allRows(sheetOf(season))).toHaveLength(1);
  });

  it('carries the day being shown on exactly one of them', () => {
    const season = seasonOfDays([MONDAY, '2026-04-20', '2026-05-04']);
    expect(allRows(sheetOf(season)).filter((row) => row.today)).toHaveLength(1);
  });

  it('has no status at all once it is done, so its mark is empty rather than coloured', () => {
    const season = seasonOf([day(MONDAY, [{ id: 'job', from: MONDAY, to: '2026-04-14' }])]);
    expect(allRows(sheetOf(season, doneLog('job')))[0]?.status).toBeNull();
  });

  it("speaks for the occurrence still open rather than for yesterday's closed one", () => {
    // A job re-issued every morning has a fresh window every morning, so a
    // window that closed before the gardener ever saw it says nothing about
    // where the job stands today.
    const season = seasonOf([
      day('2026-04-11', [{ id: 'a', from: '2026-04-11', to: '2026-04-12', planting: 'p' }]),
      day(MONDAY, [{ id: 'b', from: MONDAY, to: '2026-04-14', planting: 'p' }]),
    ]);
    expect(allRows(sheetOf(season))[0]?.status).toBe('growth');
  });

  it('speaks for the most recent occurrence once every one of them has closed', () => {
    const season = seasonOf([
      day('2026-04-09', [{ id: 'a', from: '2026-04-09', to: '2026-04-10', planting: 'p' }]),
      day('2026-04-10', [{ id: 'b', from: '2026-04-10', to: '2026-04-11', planting: 'p' }]),
    ]);
    expect(allRows(sheetOf(season))[0]).toMatchObject({ status: 'late', when: 'Ongoing' });
  });

  it('carries the status hue of the occurrence it speaks for while it is outstanding', () => {
    const season = seasonOf([day(MONDAY, [{ id: 'job', from: '2026-04-08', to: '2026-04-11' }])]);
    expect(allRows(sheetOf(season))[0]?.status).toBe('late');
  });

  it('reads in the order the jobs are wanted', () => {
    const season = seasonOfDays(['2026-05-04', MONDAY, '2026-04-20']);
    expect(allRows(sheetOf(season)).map((row) => row.when)).toStrictEqual([
      'Today',
      'Wk of 20',
      'Wk of 4',
    ]);
  });
});

describe('the dim rule', () => {
  /** A season with one job that closed a given number of days before the shown day. */
  function closedDaysAgo(days: number): Season {
    const due = addDays(MONDAY, -days) ?? MONDAY;
    return seasonOf([day(due, [{ id: 'job', from: due, to: nextDay(due) }])]);
  }

  it('leaves a job finished inside the last week lit', () => {
    const rows = allRows(
      sheetOf(closedDaysAgo(tokens.renderRule.seasonSheetUndimmedPastDays), doneLog('job')),
    );
    expect(rows[0]?.dim).toBe(false);
  });

  it('draws back a job finished before that', () => {
    const rows = allRows(
      sheetOf(closedDaysAgo(tokens.renderRule.seasonSheetUndimmedPastDays + 1), doneLog('job')),
    );
    expect(rows[0]?.dim).toBe(true);
  });

  it('never draws back a job that is still wanted, however far behind it is', () => {
    expect(allRows(sheetOf(closedDaysAgo(90)))[0]).toMatchObject({ dim: false, when: 'Late' });
  });
});

describe('the month groups', () => {
  it('give each month with enough in it a heading of its own, and count it', () => {
    const season = seasonOfDays([
      '2026-04-14',
      '2026-04-15',
      '2026-04-16',
      '2026-05-04',
      '2026-05-05',
      '2026-05-06',
    ]);
    expect(sheetOf(season).groups.map((group) => [group.heading, group.count])).toStrictEqual([
      ['April', 3],
      ['May', 3],
    ]);
  });

  it('reads a run of thin months as one stretch', () => {
    // The design system's own example: June, July and August hold two, one and
    // one, and the three are drawn as `June to August` over four rows.
    const season = seasonOfDays([
      '2026-06-03',
      '2026-06-10',
      '2026-07-22',
      '2026-08-05',
      '2026-09-07',
      '2026-09-14',
      '2026-09-21',
    ]);
    expect(sheetOf(season).groups.map((group) => [group.heading, group.count])).toStrictEqual([
      ['June to August', 4],
      ['September', 3],
    ]);
  });

  it('leaves a lone thin month under its own name', () => {
    const season = seasonOfDays([
      '2026-04-14',
      '2026-04-15',
      '2026-04-16',
      '2026-05-04',
      '2026-06-03',
      '2026-06-10',
      '2026-06-17',
    ]);
    expect(sheetOf(season).groups.map((group) => group.heading)).toStrictEqual([
      'April',
      'May',
      'June',
    ]);
  });

  it('marks the group the day being shown falls in, and only it', () => {
    const season = seasonOfDays([MONDAY, '2026-05-04', '2026-06-03']);
    expect(sheetOf(season).groups.filter((group) => group.now)).toHaveLength(1);
  });

  it('marks a collapsed stretch holding the day being shown', () => {
    const season = seasonOfDays([MONDAY, '2026-05-04']);
    expect(sheetOf(season).groups[0]).toMatchObject({ heading: 'April to May', now: true });
  });
});

describe('the head', () => {
  it('names the zone, the week of the growing season and how much is left', () => {
    // The seeded climate cell puts the median last spring frost on day 111,
    // which is 21 April, and holds a 176-day season. So 13 April is eight days
    // before the season starts and clamps to its first week, and 176 days is 26
    // of them.
    const season = seasonOfDays([MONDAY, '2026-05-04']);
    expect(sheetOf(season).meta).toBe(`Zone ${SEEDED_ZONE} · week 1 of 26 · two things left`);
  });

  it('counts only what is not done', () => {
    const season = seasonOf([
      day(MONDAY, [{ id: 'job', from: MONDAY, to: '2026-04-14' }]),
      day('2026-04-20', [{ id: 'other', from: '2026-04-20', to: '2026-04-21' }]),
    ]);
    expect(sheetOf(season, doneLog('job')).meta).toContain('one thing left');
  });

  it('says nothing is left when the whole season is answered', () => {
    const season = seasonOf([day(MONDAY, [{ id: 'job', from: MONDAY, to: '2026-04-14' }])]);
    expect(sheetOf(season, doneLog('job')).meta).toContain('nothing left');
  });

  it('always states the same title, because the app holds one season', () => {
    expect(sheetOf(seasonOfDays([MONDAY])).title).toBe('Your first season');
  });
});

describe('the seeded season', () => {
  it('draws every job it holds, grouped under the month it is in', () => {
    const sheet = seasonSheet({
      season: loadSeason(),
      date: '2026-08-11',
      at: new Date('2026-08-11T07:42:00.000Z'),
      units: METRIC,
      log: NOTHING_ANSWERED,
    });
    expect(sheet.groups).toHaveLength(1);
    expect(sheet.groups[0]?.heading).toBe('August');
    expect(sheet.groups[0]?.now).toBe(true);
    expect(sheet.groups[0]?.count).toBe(allRows(sheet).length);
  });
});
