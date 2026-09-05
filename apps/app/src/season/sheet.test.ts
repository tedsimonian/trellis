import { tokens } from '@trellis/design-tokens';
import { describe, expect, it } from 'vitest';

import { addDays } from '../day/calendar';
import { loadSeason, type Season } from '../day/season';
import {
  candidateOf,
  METRIC,
  seasonOf,
  type CandidateSpec,
  type DaySpec,
} from '../day/season.test-helper';
import { SEEDED_SPACE } from '../garden/garden.test-helper';
import type { AnswerLog } from '../record/answers';
import { secondBed, SECOND_BED } from './season.test-helper';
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

/** One day of a season, from the jobs released into it. */
function day(date: string, specs: readonly CandidateSpec[]): DaySpec {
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

  it("says Today rather than Ongoing on a repeating job's own last day", () => {
    // The day screen over this sheet says `Today is the last day` about the
    // same occurrence, and it reads the same `lastUsableDate` to say it.
    const season = seasonOf([
      day(MONDAY, [{ id: 'a', from: MONDAY, to: '2026-04-14', planting: 'p' }]),
      day('2026-04-14', [{ id: 'b', from: '2026-04-14', to: '2026-04-15', planting: 'p' }]),
    ]);
    expect(allRows(sheetOf(season))[0]?.when).toBe('Today');
  });

  it('keeps Ongoing on every other day of the run', () => {
    // The same job with a day still to go on the occurrence it speaks for.
    const season = seasonOf([
      day(MONDAY, [{ id: 'a', from: MONDAY, to: '2026-04-15', planting: 'p' }]),
      day('2026-04-15', [{ id: 'b', from: '2026-04-15', to: '2026-04-16', planting: 'p' }]),
    ]);
    expect(allRows(sheetOf(season))[0]?.when).toBe('Ongoing');
  });

  it("keeps Ongoing once a repeating job's last day has gone, rather than Late", () => {
    const season = seasonOf([
      day('2026-04-09', [{ id: 'a', from: '2026-04-09', to: '2026-04-10', planting: 'p' }]),
      day('2026-04-10', [{ id: 'b', from: '2026-04-10', to: '2026-04-11', planting: 'p' }]),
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

describe('a month heading that could be two different months', () => {
  /**
   * A plan keeps the days behind the season the gardener is standing in, so a
   * sheet opened a year on holds last spring's answered jobs beside this
   * spring's. It grouped them `May`, `June`, `April`, `May` until 25 August 2026,
   * and the order was only explicable to a reader who already knew which May was
   * which.
   */
  const ACROSS_TWO_SPRINGS = seasonOfDays([
    '2026-05-04',
    '2026-05-06',
    '2026-05-08',
    '2026-06-10',
    '2026-06-12',
    '2026-06-14',
    '2027-04-05',
    '2027-04-07',
    '2027-04-09',
    '2027-05-11',
    '2027-05-13',
    '2027-05-15',
  ]);

  /** The headings of a sheet, in the order it draws them. */
  function headingsOn(season: Season, date: string): readonly string[] {
    return seasonSheet({
      season,
      date,
      at: new Date(`${date}T07:42:00.000Z`),
      units: METRIC,
      log: NOTHING_ANSWERED,
    }).groups.map((group) => group.heading);
  }

  it('names its year on every heading once the sheet spans more than one', () => {
    expect(headingsOn(ACROSS_TWO_SPRINGS, '2027-04-06')).toEqual([
      'May 2026',
      'June 2026',
      'April 2027',
      'May 2027',
    ]);
  });

  it('leaves a sheet inside one year exactly as it was', () => {
    expect(headingsOn(seasonOfDays([MONDAY, '2026-05-04']), MONDAY)).toEqual(['April to May']);
  });

  it('names the year even where every job is behind, because today is the frame', () => {
    // Nothing in 2027 at all, so the sheet's own rows agree with each other and
    // still disagree with the reader: an `August` heading read in April 2027 is
    // seven months ahead or five months behind depending on a year nothing says.
    expect(headingsOn(seasonOfDays(['2026-08-04', '2026-08-06']), '2027-04-06')).toEqual([
      'August 2026',
    ]);
  });

  it('says one year once over a stretch of thin months inside it', () => {
    // Three thin months in 2026, then an April 2027 holding enough to stand on
    // its own, which is what stops the whole run collapsing into one heading.
    const season = seasonOfDays([
      '2026-06-10',
      '2026-07-14',
      '2026-08-18',
      '2027-04-05',
      '2027-04-07',
      '2027-04-09',
    ]);
    expect(headingsOn(season, '2027-04-06')).toEqual(['June to August 2026', 'April 2027']);
  });

  it('carries both years over a stretch of thin months that crosses one', () => {
    const season = seasonOfDays(['2026-11-10', '2026-12-14', '2027-01-18']);
    expect(headingsOn(season, '2027-01-19')).toEqual(['November 2026 to January 2027']);
  });

  it('writes both ends out where the stretch itself crosses the year', () => {
    const season = seasonOfDays(['2026-12-08', '2027-01-12']);
    expect(headingsOn(season, '2027-01-13')).toEqual(['December 2026 to January 2027']);
  });
});

describe('the head', () => {
  it('names how much growing is left and how much work is, and no more', () => {
    // The seeded climate cell puts the median first autumn frost on day 287,
    // which is 14 October, and holds a 176-day season, so twenty-five whole
    // weeks of growing and a day. 13 April is eight days before the season
    // opens, so the frost is 184 days off and the honest answer is the season
    // itself rather than the extra week nothing can be sown in.
    //
    // The zone opened this line until 6 September 2026. It is cut rather than
    // shortened, because three segments do not fit the 320.00dp track at the
    // 360dp floor under any honest wording and the zone is the one of them
    // nothing else in the product depends on.
    const season = seasonOfDays([MONDAY, '2026-05-04']);
    expect(sheetOf(season).meta).toBe('25 more growing weeks · two things left');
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

describe('where each job is', () => {
  /**
   * The two beds, both of them the seeded one under its own identities.
   *
   * A copy rather than something hand-built, because the case worth proving is
   * two spaces asking for the same work: that is when the headline stops telling
   * one row from another and the place line is the only thing that does. The two
   * carry the same container labels, which is what a real garden of two beds
   * does as well, so this is also what fixes the line on the space's own name.
   */
  function twoBeds(days: readonly DaySpec[]): Season {
    const season = seasonOf(days);
    return { ...season, spaces: [season.spaces[0], secondBed()] };
  }

  /** A job in one of the two beds, on the design system's own Monday. */
  function inBed(id: string, space: string, planting: string): CandidateSpec {
    return { id, from: MONDAY, to: nextDay(MONDAY), planting, space };
  }

  it("says the gardener's own name for the space", () => {
    const season = twoBeds([day(MONDAY, [inBed('job', SEEDED_SPACE.id, 'planting-radish-first')])]);

    expect(allRows(sheetOf(season))[0]?.place).toBe(SEEDED_SPACE.name);
  });

  it('tells two beds apart where the headline and the container label cannot', () => {
    const season = twoBeds([
      day(MONDAY, [
        inBed('here', SEEDED_SPACE.id, 'planting-radish-first'),
        inBed('there', SECOND_BED, `${SECOND_BED}-planting-radish-first`),
      ]),
    ]);
    const rows = allRows(sheetOf(season));

    // Both beds run the same crops in containers carrying the same labels, so
    // the headline is the same sentence twice and only the place separates them.
    expect(rows.map((row) => row.sentence)).toEqual([rows[0]?.sentence, rows[0]?.sentence]);
    expect(rows.map((row) => row.place)).toEqual([SEEDED_SPACE.name, 'The second bed']);
  });

  it('says the space where the job belongs to no planting at all', () => {
    const spaceJob = { ...candidateOf(inBed('job', SECOND_BED, 'unused')), planting_id: null };
    const season: Season = {
      ...twoBeds([]),
      days: [{ date: MONDAY, released: [spaceJob], held: [], withdrawn: [] }],
    };

    expect(allRows(sheetOf(season))[0]?.place).toBe('The second bed');
  });

  it('says the space where its planting has since gone', () => {
    const season = twoBeds([day(MONDAY, [inBed('job', SEEDED_SPACE.id, 'planting-that-went')])]);

    expect(allRows(sheetOf(season))[0]?.place).toBe(SEEDED_SPACE.name);
  });

  it('says nothing where the season no longer holds the space', () => {
    const season = twoBeds([day(MONDAY, [inBed('job', 'space-somebody-else', 'planting-x')])]);

    expect(allRows(sheetOf(season))[0]?.place).toBeNull();
  });

  it('says nothing at all in a garden of one space, where the space is the garden', () => {
    const season = seasonOf([
      day(MONDAY, [inBed('job', SEEDED_SPACE.id, 'planting-radish-first')]),
    ]);

    expect(season.spaces).toHaveLength(1);
    expect(allRows(sheetOf(season))[0]?.place).toBeNull();
  });

  it('keeps one chronology across both beds rather than one list each', () => {
    const season = twoBeds([
      day(MONDAY, [
        {
          id: 'late-here',
          from: '2026-05-04',
          to: '2026-05-05',
          planting: 'p1',
          space: SEEDED_SPACE.id,
        },
        { id: 'early-there', from: MONDAY, to: nextDay(MONDAY), planting: 'p2', space: SECOND_BED },
        {
          id: 'mid-here',
          from: '2026-04-20',
          to: '2026-04-21',
          planting: 'p3',
          space: SEEDED_SPACE.id,
        },
      ]),
    ]);

    expect(allRows(sheetOf(season)).map((row) => row.id)).toEqual([
      'support.stake|p2',
      'support.stake|p3',
      'support.stake|p1',
    ]);
  });
});

/** The sheet the app itself draws, on a day inside the seeded season. */
function seededSheet(): SeasonSheet {
  return seasonSheet({
    season: loadSeason(),
    date: '2026-08-11',
    at: new Date('2026-08-11T07:42:00.000Z'),
    units: METRIC,
    log: NOTHING_ANSWERED,
  });
}

describe('the seeded season', () => {
  it('draws every job it holds, grouped under the month it is in', () => {
    const sheet = seededSheet();

    expect(sheet.groups[0]?.heading).toBe('August');
    expect(sheet.groups[0]?.now).toBe(true);
    // Every row sits under exactly one heading, and each heading counts its own.
    expect(sheet.groups.map((group) => group.count)).toStrictEqual(
      sheet.groups.map((group) => group.rows.length),
    );
    expect(sheet.groups.reduce((total, group) => total + group.count, 0)).toBe(
      allRows(sheet).length,
    );
  });

  it('draws a season rather than the week of weather it opens on', () => {
    // The captain settled it on 13 August 2026: a plan reaches as far as the
    // words on it. The recording behind the seeded season covers seven days and
    // this sheet is headed "The whole season", so while the plan stopped where
    // the weather did every row fell under one month and the heading was wrong.
    const sheet = seededSheet();

    expect(sheet.groups.length).toBeGreaterThan(1);
    expect(sheet.groups.some((group) => !group.now)).toBe(true);
  });
});
