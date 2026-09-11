import { tokens } from '@trellis/design-tokens';
import { MONTH_SHORT_NAMES } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { shortYear } from '../day/calendar';
import { seasonPosition, type Season } from '../day/season';
import { METRIC, candidateOf, seasonOf } from '../day/season.test-helper';
import { SEEDED_SPACE, curatedCrop, gardenSpaceOf } from '../garden/garden.test-helper';
import { drawnTextWidth } from '../layout/text-advance';
import { SECOND_BED, secondBed } from '../season/season.test-helper';
import { stamp, type AnswerLog } from '../record/answers';
import {
  STRIP_MONTHS,
  bookChrome,
  bookRows,
  type DiaryEntry,
  type DiaryFailureEntry,
  type DiaryRow,
} from './book';

/**
 * One book for the whole garden, filed by date.
 *
 * The rule this file exists to hold is the one the design system defends
 * hardest: entries are filed by date and never by bed or by pot. A tomato that
 * moves from a sill to a porch to a bed over one season has to stay one story,
 * so the place is a line under the note and there is nothing anywhere in the
 * book that groups by it.
 */

/** How a month key is written, which is what a chapter is keyed on. */
const MONTH_KEY_WIDTH = 'YYYY-MM'.length;

/**
 * The chapter the day the gardener is standing in belongs to, and its rows.
 *
 * Every chip the strip draws opens a chapter of its own now, so the lane carries
 * a heading either side of today's: the months the plan holds behind it, and the
 * months it reaches ahead to. The claims about where the mark for today sits are
 * claims about one chapter, and the chapters around it are held on their own
 * below.
 */
function theCurrentMonth(rows: readonly DiaryRow[], today: string): readonly DiaryRow[] {
  const current = today.slice(0, MONTH_KEY_WIDTH);
  const from = rows.findIndex((row) => row.kind === 'chapter' && row.key === current);
  const after = rows.slice(from + 1).findIndex((row) => row.kind === 'chapter');
  return after === -1 ? rows.slice(from) : rows.slice(from, from + 1 + after);
}

/** The instant every answer in this file was heard at, so nothing reads a clock. */
const HEARD_AT = new Date('2026-08-12T09:00:00.000Z');

/** Two jobs in two different containers of the seeded garden, on two days. */
const SEASON = seasonOf([
  {
    date: '2026-07-30',
    released: [
      candidateOf({
        id: 'job-basil',
        from: '2026-07-30',
        to: '2026-08-02',
        planting: 'planting-basil',
      }),
    ],
  },
  {
    date: '2026-08-11',
    released: [
      candidateOf({
        id: 'job-tomato',
        from: '2026-08-11',
        to: '2026-08-14',
        planting: 'planting-cherry-tomato',
      }),
    ],
  },
]);

/**
 * Days of growing the seeded cell holds, which is the ceiling on the figure both
 * surfaces state.
 *
 * Read off the one derivation rather than written down, in February, where the
 * frost is further off than there is growing to do and `seasonPosition` answers
 * with the whole season.
 */
const SEASON_DAYS = seasonPosition(SEASON, '2026-02-01').daysLeft;

/**
 * The same two days, one job in each of two beds.
 *
 * The place line is the one thing in the book that names a space, so proving it
 * needs a garden that holds two. Both beds run the same crops in containers
 * carrying the same labels, which is what a real garden of two beds does, so the
 * space's own name is all that separates the two entries.
 */
const TWO_BEDS = {
  ...seasonOf([
    {
      date: '2026-07-30',
      released: [
        candidateOf({
          id: 'job-basil',
          from: '2026-07-30',
          to: '2026-08-02',
          planting: 'planting-basil',
        }),
      ],
    },
    {
      date: '2026-08-11',
      released: [
        candidateOf({
          id: 'job-tomato',
          from: '2026-08-11',
          to: '2026-08-14',
          planting: `${SECOND_BED}-planting-cherry-tomato`,
          space: SECOND_BED,
        }),
      ],
    },
  ]),
  spaces: [SEEDED_SPACE, secondBed()] as const,
};

/** One completion, filed on whichever day the test says the work happened. */
function done(taskId: string, effectiveOn: string): AnswerLog[number] {
  return stamp(
    { answer: 'done', taskId, effectiveOn, answeredOn: '2026-08-12', source: 'just-now' },
    HEARD_AT,
  );
}

/** Every entry the book drew, in order. */
function entriesOf(rows: readonly DiaryRow[]): readonly DiaryEntry[] {
  return rows.flatMap((row) => (row.kind === 'entry' ? [row.entry] : []));
}

describe('the book', () => {
  it('files an answered job on the day the gardener said the work happened', () => {
    const rows = bookRows(SEASON, [done('job-basil', '2026-07-31')], '2026-08-12', METRIC);
    expect(entriesOf(rows).map((entry) => entry.date)).toEqual(['2026-07-31']);
  });

  it('writes the entry in the past tense, out of the template the task came from', () => {
    const rows = bookRows(SEASON, [done('job-basil', '2026-07-31')], '2026-08-12', METRIC);
    const entry = entriesOf(rows)[0];
    expect(entry?.headline).toBe('Put a cane in for the tomato');
    expect(entry?.note).toContain('tied loosely');
  });

  it('states the place as a line under the note and never as a way to file', () => {
    const rows = bookRows(
      TWO_BEDS,
      [done('job-basil', '2026-07-31'), done('job-tomato', '2026-08-11')],
      '2026-08-12',
      METRIC,
    );
    const entries = entriesOf(rows);
    // The gardener's own name for the space, which is what the design system's
    // own book draws under its notes and what `garden-plot.html` says a task
    // uses to say where to go. Never the container's label: onboarding writes
    // that out of what the container is, so two beds carry the same one.
    expect(entries.map((entry) => entry.place)).toEqual([SEEDED_SPACE.name, 'The second bed']);
    // Two places, one book: the two entries sit in date order in the same lane
    // rather than under a heading each.
    expect(entries.map((entry) => entry.date)).toEqual(['2026-07-31', '2026-08-11']);
  });

  it('orders every entry by date, whichever container it happened in', () => {
    const rows = bookRows(
      SEASON,
      [done('job-tomato', '2026-08-11'), done('job-basil', '2026-07-31')],
      '2026-08-12',
      METRIC,
    );
    expect(entriesOf(rows).map((entry) => entry.date)).toEqual(['2026-07-31', '2026-08-11']);
  });

  it('breaks the lane into months and says how much of each is in', () => {
    const rows = bookRows(
      SEASON,
      [done('job-basil', '2026-07-31'), done('job-tomato', '2026-08-11')],
      '2026-08-12',
      METRIC,
    );
    const chapters = rows.flatMap((row) => (row.kind === 'chapter' ? [row] : []));
    // September and October are the months the strip reaches ahead to, and each
    // one opens a chapter that says what is in it rather than refusing to open.
    expect(chapters.map((chapter) => [chapter.name, chapter.count])).toEqual([
      ['July', '1 entry'],
      ['August', '1 so far'],
      ['September', 'Nothing yet'],
      ['October', 'Nothing yet'],
    ]);
  });

  it('ends on the mark for today, inside the month today falls in', () => {
    const rows = bookRows(SEASON, [done('job-tomato', '2026-08-11')], '2026-08-12', METRIC);
    const kinds = theCurrentMonth(rows, '2026-08-12').map((row) => row.kind);
    expect(kinds).toEqual(['chapter', 'entry', 'today', 'quiet']);
    expect(rows.find((row) => row.kind === 'today')).toEqual({
      kind: 'today',
      date: '2026-08-12',
    });
  });

  it('puts what was filed today under the mark rather than above it', () => {
    const rows = bookRows(SEASON, [done('job-tomato', '2026-08-12')], '2026-08-12', METRIC);
    expect(theCurrentMonth(rows, '2026-08-12').map((row) => row.kind)).toEqual([
      'chapter',
      'today',
      'entry',
    ]);
  });

  it('states the position on a day with nothing filed, and never apologises for it', () => {
    const rows = bookRows(SEASON, [done('job-basil', '2026-07-31')], '2026-08-12', METRIC);
    const quiet = rows.find((row) => row.kind === 'quiet');
    expect(quiet).toEqual({ kind: 'quiet', sentence: 'Nothing written yet.' });
  });

  it('says something different on the first day, when the whole book is empty', () => {
    const rows = bookRows(SEASON, [], '2026-08-12', METRIC);
    const written = theCurrentMonth(rows, '2026-08-12');
    expect(written.map((row) => row.kind)).toEqual(['chapter', 'today', 'quiet']);
    expect(written.at(-1)).toEqual({
      kind: 'quiet',
      sentence: 'Nothing is filed yet. The season files itself here as it happens.',
    });
  });

  it('drops an answer whose job this season has never heard of', () => {
    const rows = bookRows(
      SEASON,
      [done('job-from-another-season', '2026-08-11')],
      '2026-08-12',
      METRIC,
    );
    expect(entriesOf(rows)).toEqual([]);
  });

  it('writes its figures in the gardener’s own units', () => {
    const imperial = bookRows(SEASON, [done('job-tomato', '2026-08-11')], '2026-08-12', {
      length: 'imperial',
      temperature: 'fahrenheit',
    });
    const metric = bookRows(SEASON, [done('job-tomato', '2026-08-11')], '2026-08-12', METRIC);
    // The job under test carries no measurement, so the two read alike; what is
    // proved here is that the book renders rather than storing a sentence.
    expect(entriesOf(imperial)[0]?.note).toBe(entriesOf(metric)[0]?.note);
  });
});

describe('the rows the book cannot fill yet', () => {
  /** Both entries the season can produce, which is every entry there is. */
  const BOTH = [done('job-basil', '2026-07-31'), done('job-tomato', '2026-08-11')];

  it('writes every answered job as a record and never in the second voice', () => {
    const rows = bookRows(SEASON, BOTH, '2026-08-12', METRIC);

    // A job going wrong is still unrecorded: it needs a `diary_entries` row
    // saying an assumption was made, and a template written in that voice
    // carrying the rule that changed. See `CHANGED_RULES`. A plant coming to
    // nothing is a different fact and is filed below.
    expect(rows.filter((row) => row.kind === 'failure')).toEqual([]);
    expect(entriesOf(rows)).toHaveLength(BOTH.length);
  });

  it('marks no entry as the first of the year, because nothing records a first', () => {
    const rows = bookRows(SEASON, BOTH, '2026-08-12', METRIC);

    // `planting_stage_events` is what decides one, and the app carries a stage
    // snapshot rather than the transitions. See `FIRSTS_OF_THE_YEAR`.
    expect(entriesOf(rows).map((entry) => entry.firstOfYear)).toEqual([false, false]);
  });
});

/**
 * A bed the season ended twice over: one plant picked, one that came to nothing.
 *
 * Both are terminal and the drawing draws them identically, which is the whole
 * reason the book has to tell them apart. Neither of them is a job, so no answer
 * in the log can release either.
 */
const ENDED_BED = gardenSpaceOf({
  id: 'space-ended',
  name: 'The long bed',
  containers: [{ id: 'bed' }],
  plantings: [
    {
      id: 'picked',
      container: 'bed',
      crop: 'radish',
      status: 'harvested',
      stage: 'harvest',
      startedOn: '2026-08-20',
    },
    {
      id: 'came-to-nothing',
      container: 'bed',
      crop: 'basil',
      status: 'failed',
      stage: 'seedling',
      startedOn: '2026-09-01',
    },
  ],
});

/** The same season, standing on that bed rather than on the seeded one. */
const ENDED: Season = { ...SEASON, spaces: [ENDED_BED] };

/** The second-voice rows a book holds, which is what every test below counts. */
function failuresOf(rows: readonly DiaryRow[]): readonly DiaryFailureEntry[] {
  return rows.filter((row) => row.kind === 'failure').map((row) => row.entry);
}

describe('a plant that came to nothing', () => {
  /** After the median first autumn frost, which is the day the season ends. */
  const AFTERWARDS = '2026-10-20';

  it('files one entry for it, and none for the plant that was picked', () => {
    const failures = failuresOf(bookRows(ENDED, [], AFTERWARDS, METRIC));

    expect(failures).toHaveLength(1);
    expect(failures[0]?.id).toContain('came-to-nothing');
  });

  it('says what happened, why, and what the product changed', () => {
    const entry = failuresOf(bookRows(ENDED, [], AFTERWARDS, METRIC))[0];

    // The three parts the design system's failure card is made of, and the
    // place line every other entry in the lane carries.
    expect(entry?.headline).toBe('Nothing came of the basil');
    expect(entry?.note).toBe(
      'It went in on 1 Sep and the season ended before there was anything to pick.',
    );
    expect(entry?.changed).toBe('We stopped planning work for it.');
    expect(entry?.place).toBe('The long bed');
  });

  it('dates it the day the season ended rather than the day the book is opened', () => {
    // Two different days to open the book on, and one date on the entry. The
    // day comes from the climate cell the plan was built against, which is the
    // same reading `end.ts` took when it wrote the status.
    const early = failuresOf(bookRows(ENDED, [], AFTERWARDS, METRIC))[0];
    const late = failuresOf(bookRows(ENDED, [], '2026-12-25', METRIC))[0];

    expect(early?.date).toBe(late?.date);
    expect(early?.date).not.toBe(AFTERWARDS);
    expect(early?.date.localeCompare(AFTERWARDS)).toBeLessThan(0);
  });

  it('files nothing ahead of the day the book is opened on', () => {
    // The garden's status and the app's clock are settled by two different
    // hooks, so a garden that has run past the day being drawn is reachable.
    // A book that stated it would come to nothing would be a prediction.
    expect(failuresOf(bookRows(ENDED, [], '2026-08-12', METRIC))).toEqual([]);
  });

  it('stands in the one dated lane, in date order, beside the answered jobs', () => {
    const rows = bookRows(ENDED, [done('job-basil', '2026-07-31')], AFTERWARDS, METRIC);
    const dated = rows.flatMap((row) =>
      row.kind === 'entry' || row.kind === 'failure' ? [row.entry.id] : [],
    );

    expect(dated).toEqual(['job-basil', 'came-to-nothing:came-to-nothing']);
    // The answered job is still an ordinary record; only the ending is not.
    expect(entriesOf(rows).map((entry) => entry.id)).toEqual(['job-basil']);
  });
});

/**
 * Chosen well before either window shut, which is what this whole lane is about.
 *
 * A plant chosen **after** its last window closed is the gardener insisting, and
 * from 25 August 2026 the product honours that: the sowing is offered from the
 * day they chose it and `chosen-anyway.ts` files the reason they were shown
 * instead. So a fixture meant to lose a window it was offered has to say the day
 * it was chosen, because the shared fixture day is a year later than the season
 * these are written in.
 */
const CHOSEN_IN_TIME = { status: 'planned', chosenOn: '2026-03-01' } as const;

/**
 * The bed the melon and the kale were chosen for and never went into.
 *
 * Both are the crops the silence was measured on, and both are still `planned`,
 * which is why the ending above can never speak for either: `end.ts` ends an
 * `active` planting, and neither of these ever becomes one.
 */
const NEVER_SOWN_BED = gardenSpaceOf({
  id: 'space-never-sown',
  name: 'Deep melon bed',
  containers: [{ id: 'deep-bed', depthCm: 61 }],
  plantings: [
    { id: 'melon', container: 'deep-bed', crop: 'cantaloupe', quantity: 2, ...CHOSEN_IN_TIME },
    { id: 'radish-ahead', container: 'deep-bed', crop: 'radish', quantity: 40, ...CHOSEN_IN_TIME },
  ],
});

/**
 * The same season, standing on that bed.
 *
 * The cantaloupe's own curated record is added to the season's crops, because a
 * season carries the records for what its own garden plants and the seeded one
 * plants no melon. The book refuses a crop it has no record for, which is the
 * same refusal every other surface makes.
 */
const NEVER_SOWN: Season = {
  ...SEASON,
  crops: new Map([...SEASON.crops, ['cantaloupe', curatedCrop('cantaloupe')]]),
  spaces: [NEVER_SOWN_BED],
};

describe('a plant whose sowing time ran out', () => {
  /**
   * Past the melon's own three-day window and inside the radish's.
   *
   * The melon shuts on 5 May and the radish sows again counted back from the
   * first autumn frost until 30 August, so on this day the same bed holds one
   * of each and the book has to tell them apart.
   */
  const MIDSUMMER = '2026-06-20';

  /** The day the engine says the melon's window shut, in the season's own year. */
  const SHUT_ON = '2026-05-05';

  /** The one entry the melon files, wherever the book is opened. */
  function melonEntry(today: string): DiaryFailureEntry | undefined {
    return failuresOf(bookRows(NEVER_SOWN, [], today, METRIC)).find((entry) =>
      entry.id.startsWith('melon'),
    );
  }

  it('files one entry for it, and none for the crop still holding a window', () => {
    const failures = failuresOf(bookRows(NEVER_SOWN, [], MIDSUMMER, METRIC));

    expect(failures).toHaveLength(1);
    expect(failures[0]?.id).toBe('melon:sowing-time-ran-out');
  });

  it('says what happened, why, and what the product changed', () => {
    const entry = melonEntry(MIDSUMMER);

    expect(entry?.headline).toBe('Sowing time ran out for the cantaloupe');
    expect(entry?.note).toBe(
      'The last day it could have gone in was 5 May, and it was still to plant.',
    );
    expect(entry?.changed).toBe('We stopped planning a sowing for it.');
    expect(entry?.place).toBe('Deep melon bed');
  });

  it('dates it the day the product decided it, not the day the book is opened', () => {
    // The engine's own day, off `sowingOutlookFor`, which is the same
    // `SowWindow` closing date the sowing rules stop on. Two days to open the
    // book on, one date on the entry.
    expect(melonEntry(MIDSUMMER)?.date).toBe(SHUT_ON);
    expect(melonEntry('2026-12-25')?.date).toBe(SHUT_ON);
  });

  it('files nothing while the window is still open', () => {
    expect(failuresOf(bookRows(NEVER_SOWN, [], '2026-05-04', METRIC))).toEqual([]);
  });

  it('files one for the radish too, once its own last window has gone', () => {
    // Its record states a late sowing counted back from the frost, so it holds
    // a window three months after the melon has lost every one of its own.
    const ids = failuresOf(bookRows(NEVER_SOWN, [], '2026-12-25', METRIC)).map((e) => e.id);

    expect(ids).toStrictEqual(['melon:sowing-time-ran-out', 'radish-ahead:sowing-time-ran-out']);
  });

  it('files nothing about a plant the gardener bought rather than sowed', () => {
    const bought: Season = {
      ...NEVER_SOWN,
      spaces: [
        gardenSpaceOf({
          id: 'space-bought',
          name: 'Bought bed',
          containers: [{ id: 'deep-bed', depthCm: 61 }],
          plantings: [
            {
              id: 'melon',
              container: 'deep-bed',
              crop: 'cantaloupe',
              source: 'seedling',
              ...CHOSEN_IN_TIME,
            },
          ],
        }),
      ],
    };

    expect(failuresOf(bookRows(bought, [], MIDSUMMER, METRIC))).toEqual([]);
  });

  it('stands in the one dated lane, in date order, beside the answered jobs', () => {
    const rows = bookRows(NEVER_SOWN, [done('job-basil', '2026-07-31')], MIDSUMMER, METRIC);
    const dated = rows.flatMap((row) =>
      row.kind === 'entry' || row.kind === 'failure' ? [row.entry.id] : [],
    );

    // May before July, which is the whole of what the lane does with it.
    expect(dated).toEqual(['melon:sowing-time-ran-out', 'job-basil']);
  });
});

describe('what the book draws before it has read anything', () => {
  it('reaches forward to the end of the growing season, marking the month today falls in', () => {
    // The seeded cell's median first autumn frost is 14 October, so the months a
    // gardener standing in August can still ask about are August, September and
    // October. What room is left over is filled backward with the months the
    // plan already holds, which is July.
    expect(bookChrome(SEASON, '2026-08-12').strip).toEqual([
      { key: '2026-07', label: 'Jul', year: null, name: 'July', current: false },
      { key: '2026-08', label: 'Aug', year: null, name: 'August', current: true },
      { key: '2026-09', label: 'Sep', year: null, name: 'September', current: false },
      { key: '2026-10', label: 'Oct', year: null, name: 'October', current: false },
    ]);
  });

  it('never draws more chips than the strip has room for', () => {
    // The cap is the measurement on `STRIP_MONTHS`: seven chips fit the 260dp a
    // container leaves at the 360dp floor and an eighth does not. A garden in a
    // long growing season would otherwise carry twelve.
    const january = bookChrome(SEASON, '2026-01-04').strip;
    expect(january).toHaveLength(STRIP_MONTHS);
    // Today's own month is never what falls off, which is what a plain last
    // seven months would have cost a gardener with a season ahead of them.
    expect(january[0]?.key).toBe('2026-01');
    expect(january.at(-1)?.key).toBe('2026-07');
  });

  it('opens a chapter for every chip it draws, so no chip lands on nothing', () => {
    const chrome = bookChrome(SEASON, '2026-08-12');
    const chapters = bookRows(SEASON, [], '2026-08-12', METRIC).flatMap((row) =>
      row.kind === 'chapter' ? [row.key] : [],
    );
    for (const month of chrome.strip) expect(chapters).toContain(month.key);
  });

  it('says a month ahead holds nothing yet rather than leaving it unopenable', () => {
    // Nothing is ever filed ahead of today, which `closingsOf` and `endingsOf`
    // each state in their own guard, so the heading is the honest whole answer.
    const chapters = bookRows(SEASON, [], '2026-08-12', METRIC).flatMap((row) =>
      row.kind === 'chapter' && row.key === '2026-09' ? [row] : [],
    );
    expect(chapters).toEqual([
      { kind: 'chapter', key: '2026-09', name: 'September', count: 'Nothing yet' },
    ]);
  });

  it('reaches no further than the growing season, on a day the frost is behind', () => {
    // Past the median first autumn frost there is no growing left and the plan
    // holds nothing, so the strip stops on the month the gardener is in.
    const strip = bookChrome(SEASON, '2026-11-20').strip;
    expect(strip.at(-1)?.key).toBe('2026-11');
    expect(strip.at(-1)?.current).toBe(true);
  });

  it('says how much growing the season still has ahead of it', () => {
    // The seeded climate cell puts the median first autumn frost on day 287,
    // which is 14 October. So 30 July is 76 days short of it, which is ten whole
    // weeks and six days, and a week later there are 69 days.
    expect(bookChrome(SEASON, '2026-07-30').daysLeft).toBe(76);
    expect(bookChrome(SEASON, '2026-08-06').daysLeft).toBe(69);
  });

  it('offers a day before the season opens the whole of it and no more', () => {
    // On 4 January the frost is 283 days off and there are 176 days of growing
    // between the two frosts, so the honest answer is the season rather than the
    // 107 extra days nothing can be sown in.
    expect(bookChrome(SEASON, '2026-01-04').daysLeft).toBe(SEASON_DAYS);
  });

  it('counts the season and never the plan, so a year on is not a year in', () => {
    // The plan's own first day is what this counted until 25 August 2026, so a
    // gardener returning a spring later read a number that had walked past the
    // length of their own season.
    const chrome = bookChrome(SEASON, '2027-08-06');
    expect(chrome.daysLeft).toBe(69);
    expect(chrome.daysLeft).toBeLessThanOrEqual(SEASON_DAYS);
  });
});

describe('a month chip that could be two different months', () => {
  /** The same two-day season, read on a morning a whole year after it opened. */
  const A_YEAR_ON = '2027-08-12';

  it('names its year on every chip once the strip spans more than one', () => {
    expect(bookChrome(SEASON, A_YEAR_ON).strip).toEqual([
      { key: '2026-07', label: 'Jul', year: "'26", name: 'July 2026', current: false },
      { key: '2026-08', label: 'Aug', year: "'26", name: 'August 2026', current: false },
      { key: '2027-08', label: 'Aug', year: "'27", name: 'August 2027', current: true },
      { key: '2027-09', label: 'Sep', year: "'27", name: 'September 2027', current: false },
      { key: '2027-10', label: 'Oct', year: "'27", name: 'October 2027', current: false },
    ]);
  });

  it('leaves a strip inside one year exactly as it was', () => {
    expect(bookChrome(SEASON, '2026-08-12').strip.every((month) => month.year === null)).toBe(true);
  });

  /**
   * The year goes on a line of its own because no inline form fits, and it can
   * never be what decides how wide a chip has to be.
   *
   * At the 360dp floor a container is `layout.containerMin` and the strip spends
   * a gutter each side and `space.2xs` between chips, so eight months leave 29dp
   * a chip. Measured on the face the visual harness pins rather than counted,
   * because a character count cannot tell `Aug` from `Ill`.
   */
  it('draws a year narrower than the narrowest month it can sit under', () => {
    const months = MONTH_SHORT_NAMES.map((month) => drawnTextWidth(month, 'labelSmall'));
    // Every digit in Roboto is one width, so every year the product can draw is
    // this width. 2000 is as good a witness as any of them.
    const year = drawnTextWidth(shortYear('2000-01-01') ?? '', 'labelSmall');
    expect(year).toBeLessThan(Math.min(...months));
  });

  it('has no inline form that would fit the chip a strip of eight months gives', () => {
    const inner = tokens.layout.containerMin - 2 * tokens.layout.screenGutter;
    const chips = 8;
    const chip = (inner - (chips - 1) * tokens.space['2xs']) / chips;
    expect(drawnTextWidth('Aug', 'labelSmall')).toBeLessThan(chip);
    expect(drawnTextWidth("Aug '26", 'labelSmall')).toBeGreaterThan(chip);
  });
});
