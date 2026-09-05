import type { AnswerLog } from '../record/answers';
import { describe, expect, it } from 'vitest';

import type { Season } from '../day/season';
import { candidateOf, seasonOf } from '../day/season.test-helper';
import { gardenSpaceOf } from '../garden/garden.test-helper';
import {
  ACCOUNT_NAME,
  ASK_BY_KIND,
  BLOCK_HEADING,
  COULD_NOT,
  LAST_SPACE_ROW,
  ROW_NAME,
  WORDS_BY_KIND,
  stillHereSentence,
} from './copy';
import { removalAsk, type RemovalAskInput } from './ask';
import { typedNameFor } from './typed-name';

/**
 * What the confirmation screen says about what is about to go.
 *
 * The counts are the whole reason the screen exists: the captain's ruling asks
 * for a confirmation and `component-confirm-destructive.html` answers it with a
 * block naming the consequence, so a count that is wrong is worse than no
 * screen at all. Every case here is the seeded garden, which holds one space of
 * two containers and four plantings, one of them never sown.
 */

const SPACE_ID = 'space-minneapolis-app-seed';
const BED = 'back-raised-bed';
const NOTHING_ANSWERED: AnswerLog = [];

/** The seeded garden with the days a case needs, and nothing answered. */
function asking(over: Partial<RemovalAskInput> = {}): RemovalAskInput {
  return {
    season: seasonOf([]),
    log: NOTHING_ANSWERED,
    today: '2026-08-18',
    removal: { kind: 'space', spaceId: SPACE_ID },
    diaryEntries: 0,
    ...over,
  };
}

/** What one row of the block reads, as a pair, for a readable assertion. */
function rowsOf(input: RemovalAskInput): readonly (readonly [string, string])[] {
  const ask = removalAsk(input);
  if (ask === null) throw new Error('The season no longer holds it.');
  return ask.rows.map((row) => [row.name, row.answer.map((run) => run.text).join(' ')] as const);
}

describe('the account', () => {
  it('counts every space, every plant and every entry in the book', () => {
    // Three plants in the grow bags, four basil and eighty radish across two
    // sowings, which is the garden the seed fixture describes.
    expect(rowsOf(asking({ removal: { kind: 'account' }, diaryEntries: 12 }))).toStrictEqual([
      [ROW_NAME.spaces, '1'],
      [ROW_NAME.plants, '87'],
      [ROW_NAME.entries, '12'],
    ]);
  });

  it('leaves the diary row out where the book holds nothing', () => {
    // A row reading nought is a row that says nothing, and the block is meant to
    // be weighed rather than read past.
    const names = rowsOf(asking({ removal: { kind: 'account' } })).map(([name]) => name);
    expect(names).not.toContain(ROW_NAME.entries);
  });

  it('names the account rather than a bed, and never a gardener', () => {
    const ask = removalAsk(asking({ removal: { kind: 'account' } }));
    expect(ask?.ask).toBe(ASK_BY_KIND.account(ACCOUNT_NAME));
    expect(ask?.failure.sentence).toContain(ACCOUNT_NAME);
  });
});

describe('one garden space', () => {
  it('counts the containers it holds, the plants standing in it, and its jobs', () => {
    const season = seasonOf([
      {
        date: '2026-08-18',
        released: [candidateOf({ id: 'water-1', from: '2026-08-18', to: '2026-08-19' })],
      },
    ]);
    expect(rowsOf(asking({ season }))).toStrictEqual([
      // One bed and three grow bags, which is what each record stands for.
      [ROW_NAME.containers, '4'],
      [ROW_NAME.standing, '87'],
      [ROW_NAME.jobs, '1'],
    ]);
  });

  it('counts a job re-issued every morning once, the way the season sheet folds it', () => {
    // Three days of one watering job is one job, not three: `jobKey` is the fold
    // both this and the sheet read, so the two numbers cannot disagree.
    const season = seasonOf(
      ['2026-08-18', '2026-08-19', '2026-08-20'].map((date) => ({
        date,
        released: [
          candidateOf({
            id: `water-${date}`,
            from: date,
            to: '2026-08-21',
            planting: 'planting-basil',
          }),
        ],
      })),
    );
    const jobs = rowsOf(asking({ season })).find(([name]) => name === ROW_NAME.jobs);
    expect(jobs?.[1]).toBe('1');
  });

  it('counts nothing behind today, because a job already handed over is not a cost', () => {
    const season = seasonOf([
      {
        date: '2026-08-18',
        released: [candidateOf({ id: 'water-1', from: '2026-08-18', to: '2026-08-19' })],
      },
    ]);
    const names = rowsOf(asking({ season, today: '2026-08-19' })).map(([name]) => name);
    expect(names).not.toContain(ROW_NAME.jobs);
  });

  it('counts nothing the gardener has already answered', () => {
    const season = seasonOf([
      {
        date: '2026-08-18',
        released: [candidateOf({ id: 'water-1', from: '2026-08-18', to: '2026-08-19' })],
      },
    ]);
    const done: AnswerLog = [
      {
        answer: 'done',
        taskId: 'water-1',
        effectiveOn: '2026-08-18',
        answeredOn: '2026-08-18',
        occurredAt: '2026-08-18T12:00:00.000Z',
        source: 'just-now',
      },
    ];
    const names = rowsOf(asking({ season, log: done })).map(([name]) => name);
    expect(names).not.toContain(ROW_NAME.jobs);
  });
  it('calls the space by whatever the gardener named it', () => {
    expect(removalAsk(asking())?.ask).toBe(ASK_BY_KIND.space('Back yard raised bed'));
  });
});

describe('one container', () => {
  it('counts only the plants standing in that one', () => {
    // The bed holds the basil and both radish sowings; the grow bags hold the
    // tomatoes, and neither container may count the other.
    expect(
      rowsOf(asking({ removal: { kind: 'container', spaceId: SPACE_ID, containerId: BED } })),
    ).toStrictEqual([[ROW_NAME.standing, '84']]);
  });

  it('is taken out rather than deleted, and calls it what the gardener calls it', () => {
    const ask = removalAsk(
      asking({ removal: { kind: 'container', spaceId: SPACE_ID, containerId: 'grow-bags' } }),
    );
    expect(ask?.ask).toBe(ASK_BY_KIND.container('grow bags by the fence'));
    expect(ask?.act).toBe(WORDS_BY_KIND.container.act);
  });

  it('says nothing at all where the season no longer holds it', () => {
    expect(
      removalAsk(
        asking({ removal: { kind: 'container', spaceId: SPACE_ID, containerId: 'gone' } }),
      ),
    ).toBeNull();
  });
});

describe('one plant', () => {
  it('names the day it went in, and the crop it is', () => {
    const ask = removalAsk(
      asking({ removal: { kind: 'planting', spaceId: SPACE_ID, plantingId: 'planting-basil' } }),
    );
    expect(ask?.ask).toBe(ASK_BY_KIND.planting('basil'));
    expect(
      rowsOf(
        asking({ removal: { kind: 'planting', spaceId: SPACE_ID, plantingId: 'planting-basil' } }),
      ),
    ).toStrictEqual([[ROW_NAME.sown, '23 Jun']]);
  });

  it('names no day for a plant the gardener has only chosen', () => {
    // The same rule a count of nought follows: a plant nobody has put in has no
    // day to name, and a row reading nothing would be the screen filling a gap.
    expect(
      rowsOf(
        asking({
          removal: { kind: 'planting', spaceId: SPACE_ID, plantingId: 'planting-radish-second' },
        }),
      ),
    ).toStrictEqual([]);
  });

  it('says nothing at all where the season no longer holds it', () => {
    expect(
      removalAsk(asking({ removal: { kind: 'planting', spaceId: SPACE_ID, plantingId: 'gone' } })),
    ).toBeNull();
  });
});

describe('every caller', () => {
  it('says nothing at all where the season no longer holds the space', () => {
    // The screen is pushed over a tab that goes on rebuilding its own garden, so
    // the bed really can go while this is open.
    expect(removalAsk(asking({ removal: { kind: 'space', spaceId: 'gone' } }))).toBeNull();
  });

  it('heads the block with one heading, whatever is going', () => {
    for (const removal of [
      { kind: 'account' },
      { kind: 'space', spaceId: SPACE_ID },
      { kind: 'container', spaceId: SPACE_ID, containerId: BED },
      { kind: 'planting', spaceId: SPACE_ID, plantingId: 'planting-basil' },
    ] as const) {
      const ask = removalAsk(asking({ removal }));
      expect(ask?.heading).toBe(BLOCK_HEADING);
      expect(ask?.failure.heading).toBe(COULD_NOT);
      expect(ask?.act).toBe(WORDS_BY_KIND[removal.kind].act);
      expect(ask?.wayBack).toBe(WORDS_BY_KIND[removal.kind].wayBack);
    }
  });
});

/**
 * The seeded garden with a second bed beside it.
 *
 * A garden of one bed is the one act `performRemoval` refuses outright, so the
 * sentence about signal can only be read on a garden that holds another.
 *
 * @returns The season.
 */
function twoBeds(): Season {
  const season = seasonOf([]);
  return {
    ...season,
    spaces: [
      season.spaces[0],
      gardenSpaceOf({
        id: 'front-bed',
        name: 'Front bed',
        containers: [{ id: 'front-trough', label: 'one trough' }],
      }),
    ],
  };
}

describe('the failure card', () => {
  it('says the bed is still here, because signal is what almost always stopped it', () => {
    expect(removalAsk(asking({ season: twoBeds() }))?.failure.sentence).toBe(
      stillHereSentence('Back yard raised bed'),
    );
  });

  it('says the row own reason on the only bed a gardener has, because no signal clears it', () => {
    // `LAST_SPACE_ROW.under` read back rather than a second copy of the words,
    // so the row that opened this screen and the card over it cannot come apart.
    expect(removalAsk(asking())?.failure.sentence).toBe(LAST_SPACE_ROW.under);
  });

  it.each([
    ['a container', { kind: 'container', spaceId: SPACE_ID, containerId: BED }],
    ['a plant', { kind: 'planting', spaceId: SPACE_ID, plantingId: 'planting-basil' }],
  ] as const)(
    'says it of no other caller, so %s in that same bed still reads signal',
    (_name, removal) => {
      // The bed is the gardener's only one in every one of these, and neither act
      // is refused for that: a container goes if the bed holds another, and a
      // plant goes whatever else is true.
      expect(removalAsk(asking({ removal }))?.failure.sentence).not.toBe(LAST_SPACE_ROW.under);
    },
  );
});

describe('the words a gardener has to type first', () => {
  it('asks the account for them, because it is the one thing here that really goes', () => {
    expect(removalAsk(asking({ removal: { kind: 'account' } }))?.typedName).toStrictEqual(
      typedNameFor('account'),
    );
  });

  it.each([
    ['a garden space', { kind: 'space', spaceId: SPACE_ID }],
    ['a container', { kind: 'container', spaceId: SPACE_ID, containerId: BED }],
    ['a plant', { kind: 'planting', spaceId: SPACE_ID, plantingId: 'planting-basil' }],
  ] as const)('asks none of %s, which keeps the diary either way', (_name, removal) => {
    expect(removalAsk(asking({ removal }))?.typedName).toBeNull();
  });
});
