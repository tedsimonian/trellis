import type { GardenSpace, PlantingStatus } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { awayFor, awayRecordFrom, openingRecord, type AwayRecord } from './away';
import { loadSeason, type Season, type Spaces } from './season';

/**
 * The whole of `scenario-coming-back.html`, driven without a device.
 *
 * Three shapes of one sentence, the day it starts being said, and the day the
 * count of days gives way to naming a month. Every one of them is a pure
 * function of a garden, a stored record and today, which is what makes them
 * testable at all: nothing here reads a clock and nothing here writes anything.
 */

/** The morning the gardener is standing in, on every test that does not move it. */
const TODAY = '2026-08-09';

/** The day the seeded garden's plants come to nothing, read rather than typed. */
const FIRST_AUTUMN_FROST = '2026-10-14';

/** A day well past that frost, so a plant that ended is inside the absence. */
const AFTER_THE_FROST = '2026-10-20';

/**
 * The seeded garden with each planting's status set.
 *
 * One argument per planting rather than a whole garden, because the only thing
 * any test here changes about the garden is which plants came to nothing.
 *
 * @param statuses - The status for each of the garden's plantings, in order.
 * @returns The season.
 */
function gardenWhere(statuses: readonly PlantingStatus[]): Season {
  const season = loadSeason();
  const [bed] = season.spaces;
  const spaces: Spaces = [
    {
      ...bed,
      plantings: bed.plantings.map((planting, index) => ({
        ...planting,
        status: statuses[index] ?? planting.status,
      })),
    },
  ];
  return { ...season, spaces };
}

/** The seeded garden as it stands, where nothing has come to nothing. */
function garden(): Season {
  return gardenWhere([]);
}

/** The same garden with a second bed beside it, so the sentence names the garden. */
function twoBeds(): Season {
  const season = garden();
  const [bed] = season.spaces;
  const second: GardenSpace = { ...bed, id: `${bed.id}-2`, name: 'The second bed' };
  return { ...season, spaces: [bed, second] };
}

/** A record saying the gardener came back today after being away since `from`. */
function backToday(from: string, on = TODAY): AwayRecord {
  return { openedOn: on, reported: { from, on } };
}

describe('the record the device keeps of the last visit', () => {
  it('reports nothing at all on a first ever opening', () => {
    // Counting from the day the garden was made would tell somebody who has
    // just set one up that it has been on its own.
    expect(openingRecord(null, TODAY)).toStrictEqual({ openedOn: TODAY, reported: null });
  });

  it('moves the day forward and reports nothing after a night away', () => {
    expect(openingRecord({ openedOn: '2026-08-08', reported: null }, TODAY)).toStrictEqual({
      openedOn: TODAY,
      reported: null,
    });
  });

  it('reports the absence on the seventh day and not on the sixth', () => {
    const sixDays = openingRecord({ openedOn: '2026-08-03', reported: null }, TODAY);
    const sevenDays = openingRecord({ openedOn: '2026-08-02', reported: null }, TODAY);

    // The captain's figure of 24 August 2026. Anything shorter is a weekend.
    expect(sixDays.reported).toBeNull();
    expect(sevenDays.reported).toStrictEqual({ from: '2026-08-02', on: TODAY });
  });

  it('leaves the record exactly as it was on a second opening the same morning', () => {
    const first = openingRecord({ openedOn: '2026-08-02', reported: null }, TODAY);

    // Otherwise the sentence would be recounted from today and vanish under the
    // gardener's own thumb, which is the whole reason `reported` is stored.
    expect(openingRecord(first, TODAY)).toStrictEqual(first);
  });

  it('leaves it alone where the phone says yesterday', () => {
    const held = backToday('2026-08-02');

    expect(openingRecord(held, '2026-08-08')).toStrictEqual(held);
  });

  it('clears a report that has been read once the next day comes', () => {
    expect(openingRecord(backToday('2026-08-02'), '2026-08-10')).toStrictEqual({
      openedOn: '2026-08-10',
      reported: null,
    });
  });
});

describe('the record read back off the device', () => {
  it('takes a record it wrote itself', () => {
    const held = backToday('2026-08-02');

    expect(awayRecordFrom(JSON.parse(JSON.stringify(held)))).toStrictEqual(held);
  });

  it('reads anything else as no record at all', () => {
    // The same answer a first ever opening gets: nothing is said, and this visit
    // becomes the one the next absence is measured from.
    expect(awayRecordFrom(null)).toBeNull();
    expect(awayRecordFrom({ openedOn: 'yesterday', reported: null })).toBeNull();
    expect(awayRecordFrom({ openedOn: TODAY })).toBeNull();
  });
});

describe('what the day says about how long the gardener has been away', () => {
  it('says nothing where the device remembers nothing', () => {
    expect(awayFor(garden(), null, TODAY)).toBeNull();
  });

  it('says nothing where the record carries no absence', () => {
    expect(awayFor(garden(), { openedOn: TODAY, reported: null }, TODAY)).toBeNull();
  });

  it('says nothing on any morning but the one back', () => {
    // Said once, which is `scenario-coming-back.html`'s own rule.
    expect(awayFor(garden(), backToday('2026-08-02'), '2026-08-10')).toBeNull();
  });

  it('names the one bed where the garden is one bed', () => {
    expect(awayFor(garden(), backToday('2026-08-02'), TODAY)).toStrictEqual({
      kind: 'nothing_ended',
      place: { kind: 'space', name: 'Back yard raised bed' },
      days: 7,
    });
  });

  it('names the garden where there is more than one bed', () => {
    // A list of beds grows without limit and the sentence is one line.
    expect(awayFor(twoBeds(), backToday('2026-08-02'), TODAY)?.place).toStrictEqual({
      kind: 'garden',
    });
  });

  it('names the plant that came to nothing while they were away', () => {
    const basilDied = gardenWhere(['active', 'failed']);

    expect(
      awayFor(basilDied, backToday('2026-10-01', AFTER_THE_FROST), AFTER_THE_FROST),
    ).toStrictEqual({
      kind: 'something_ended',
      place: { kind: 'space', name: 'Back yard raised bed' },
      days: 19,
      ending: { crop: 'basil', on: FIRST_AUTUMN_FROST },
    });
  });

  it('says nothing has gone wrong about a plant that was simply picked', () => {
    // `harvested` is a season finishing rather than something going wrong, and
    // the sentence it would replace says nothing has.
    const picked = gardenWhere(['harvested', 'harvested']);

    expect(awayFor(picked, backToday('2026-10-01', AFTER_THE_FROST), AFTER_THE_FROST)?.kind).toBe(
      'nothing_ended',
    );
  });

  it('says nothing has gone wrong about a plant that ended before they left', () => {
    const basilDied = gardenWhere(['active', 'failed']);
    const backLater = backToday('2026-10-20', '2026-11-05');

    expect(awayFor(basilDied, backLater, '2026-11-05')?.kind).toBe('nothing_ended');
  });

  it('names a month instead of counting days once a whole season has turned', () => {
    // 176 days is the seeded cell's own `growing_season_days`, which is the
    // figure the season sheet already counts its weeks against.
    const seasonTurned = backToday('2026-08-09', '2027-04-20');

    expect(awayFor(garden(), seasonTurned, '2027-04-20')).toStrictEqual({
      kind: 'season_turned',
      place: { kind: 'space', name: 'Back yard raised bed' },
      since: '2026-08-09',
    });
  });

  it('still counts the days one day short of a whole season', () => {
    const almost = backToday('2026-08-09', '2027-01-31');

    expect(awayFor(garden(), almost, '2027-01-31')).toStrictEqual({
      kind: 'nothing_ended',
      place: { kind: 'space', name: 'Back yard raised bed' },
      days: 175,
    });
  });
});
