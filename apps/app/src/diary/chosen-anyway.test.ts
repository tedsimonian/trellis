import { describe, expect, it } from 'vitest';

import type { Season } from '../day/season';
import { METRIC, seasonOf } from '../day/season.test-helper';
import { curatedCrop, gardenSpaceOf } from '../garden/garden.test-helper';
import { bookRows, type DiaryRow } from './book';

/**
 * The one thing the product says to a gardener who took a crop it warned about.
 *
 * `scenario-plant-list.html` has stated it since the plant list was drawn, in
 * the rule under the specimen carrying the control: "**Grow it anyway is a real
 * control.** Choosing it plants the crop and files the reason in the diary on
 * the day it was chosen, so when the frost takes it in October the diary already
 * says why. That is the product being honest twice rather than being right
 * once."
 *
 * The first half of that had been true since the list was built and the second
 * half was never built at all, so the product warned a gardener once, on a
 * screen they then left, and never mentioned it again. This file is the claim
 * that it says it once now, and the other half of that claim is that it says it
 * **once**: a sentence repeated every morning is nagging, and the same plant is
 * no longer told that its sowing time ran out either, because the sowing it was
 * given is the one it insisted on.
 */

/** The day the gardener chose it, which is well past the melon's 5 May close. */
const CHOSEN_ON = '2026-06-20';

/** A later day to open the book on, so nothing about it can be about today. */
const HIGH_SUMMER = '2026-08-12';

/** The whole reason the row carried, which is what the entry has to repeat. */
const THE_REASON = 'Past its sowing window';

/**
 * A deep bed holding one melon taken against the advice and one radish offered.
 *
 * The cantaloupe is the sharpest case in the catalogue: three days of window,
 * once a year, closing on 5 May. The radish beside it sows again counted back
 * from the first autumn frost, so on the same day in the same bed it was simply
 * offered, and it is here to prove this lane speaks only for the other one.
 *
 * @param status - Whether the melon is still only chosen or already in the soil.
 * @returns The bed.
 */
function bedOf(status: 'planned' | 'active') {
  return gardenSpaceOf({
    id: 'space-insisted',
    name: 'Deep melon bed',
    containers: [{ id: 'deep-bed', depthCm: 61 }],
    plantings: [
      {
        id: 'melon',
        container: 'deep-bed',
        crop: 'cantaloupe',
        quantity: 2,
        status,
        chosenOn: CHOSEN_ON,
        ...(status === 'active' ? { startedOn: CHOSEN_ON } : {}),
      },
      {
        id: 'radish-offered',
        container: 'deep-bed',
        crop: 'radish',
        quantity: 40,
        status: 'planned',
        chosenOn: CHOSEN_ON,
      },
    ],
  });
}

/**
 * The season standing on that bed.
 *
 * The cantaloupe's curated record is added to the season's crops because a
 * season carries the records for what its own garden plants and the seeded one
 * plants no melon. Nothing else here is hand-built: the record is the curated
 * one and the cell is the seeded season's own derived Minneapolis cell, so a
 * change to either moves these dates and this file says so.
 *
 * @param status - Whether the melon is still only chosen.
 * @returns The season.
 */
function seasonWith(status: 'planned' | 'active'): Season {
  const base = seasonOf([]);
  return {
    ...base,
    crops: new Map([...base.crops, ['cantaloupe', curatedCrop('cantaloupe')]]),
    spaces: [bedOf(status)],
  };
}

/** Every entry the book drew about a plant taken anyway, in order. */
function insistences(rows: readonly DiaryRow[]): readonly DiaryRow[] {
  return rows.filter(
    (row) =>
      (row.kind === 'entry' || row.kind === 'failure') && row.entry.id.endsWith(':chosen-anyway'),
  );
}

/** Every entry the book drew, of any kind, as identifiers. */
function idsOf(rows: readonly DiaryRow[]): readonly string[] {
  return rows.flatMap((row) =>
    row.kind === 'entry' || row.kind === 'failure' ? [row.entry.id] : [],
  );
}

describe('the crop the gardener was warned about and took', () => {
  it('files one entry, and files it about that plant alone', () => {
    const filed = insistences(bookRows(seasonWith('planned'), [], HIGH_SUMMER, METRIC));

    expect(idsOf(filed)).toStrictEqual(['melon:chosen-anyway']);
  });

  it('says the reason the gardener read, word for word, and what it changed', () => {
    const [filed] = insistences(bookRows(seasonWith('planned'), [], HIGH_SUMMER, METRIC));
    if (filed?.kind !== 'entry' && filed?.kind !== 'failure') throw new Error('No entry.');

    expect(filed.entry.headline).toBe('Chose the cantaloupe anyway');
    expect(filed.entry.note).toContain(THE_REASON);
    expect(filed.entry.note).toContain('It is in the plan all the same');
    expect(filed.entry.place).toBe('Deep melon bed');
  });

  it('dates it the day it was chosen, so it never walks up the book', () => {
    // The day the gardener read the reason, which is the day the design system
    // names. Two days to open the book on, one date on the entry.
    for (const today of [CHOSEN_ON, HIGH_SUMMER, '2026-12-25']) {
      const [filed] = insistences(bookRows(seasonWith('planned'), [], today, METRIC));
      if (filed?.kind !== 'entry' && filed?.kind !== 'failure') throw new Error('No entry.');
      expect(filed.entry.date).toBe(CHOSEN_ON);
    }
  });

  it('says it once and never again, however long the season runs', () => {
    // The whole of the second half of the brief: honest once, then out of the
    // way. The book is a pure function of the season, so a run of days is the
    // only way to ask whether anything repeats.
    const season = seasonWith('planned');
    for (const today of [CHOSEN_ON, '2026-06-21', HIGH_SUMMER, '2026-10-31']) {
      expect(idsOf(insistences(bookRows(season, [], today, METRIC)))).toStrictEqual([
        'melon:chosen-anyway',
      ]);
    }
  });

  it('is not told twice, because the sowing time did not run out on it', () => {
    // `sowing-closed.ts` stays silent about a plant chosen after the door had
    // already shut, so the two entries can never both speak for one plant. The
    // gardener would otherwise read "the last day it could have gone in was
    // 5 May" about a plant that did not exist on 5 May.
    const ids = idsOf(bookRows(seasonWith('planned'), [], '2026-12-25', METRIC));

    expect(ids).not.toContain('melon:sowing-time-ran-out');
  });

  it('says nothing about the crop beside it that was simply offered', () => {
    const ids = idsOf(bookRows(seasonWith('planned'), [], HIGH_SUMMER, METRIC));

    expect(ids).not.toContain('radish-offered:chosen-anyway');
  });

  it('says nothing once the seed is in the ground', () => {
    // The stated limit rather than a case that was missed. A planting's
    // `stage_entered_on` is the day it was chosen only while it is still only
    // chosen: the moment it is sown that column starts moving up the stage
    // spine, and an entry dated from it would walk through the book. Carrying
    // the day the control was pressed is a column and a migration.
    const ids = idsOf(bookRows(seasonWith('active'), [], HIGH_SUMMER, METRIC));

    expect(ids).not.toContain('melon:chosen-anyway');
  });
});
