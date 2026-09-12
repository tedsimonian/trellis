import { guardFrostDates, loadClimateCells } from '@trellis/climate';
import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  TIME_INVESTMENT_BY_WEEKLY_BAND,
  minutesAWeekOf,
  type ClimateCell,
  type WeeklyTimeBudget,
} from '@trellis/domain';
import { beforeAll, describe, expect, it } from 'vitest';

import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import { tickedRows } from './chosen';
import { notSownUntilLine } from './copy';
import { refusesGrowAnyway } from './grow-anyway';
import { shortlistFor, type Shortlist, type ShortlistRow, type SpaceFacts } from './shortlist';

/**
 * What a shortlist row says about the day the crop can next be sown.
 *
 * Finding 5 of the fifth walkthrough, measured on 20 August 2026 and settled by
 * the captain the same day. In Seville on 1 March the shortlist offered basil
 * first, captioned "Six weeks from planting out to the first picking, and it
 * wants the sunniest corner you have". Basil's spring window at that latitude
 * shut on 10 February and the engine's own held reason puts the next one on
 * 14 August, and nothing on the row said so. The walk ran a hundred and ten days
 * from that morning: basil was never once offered for sowing and ended still
 * planned. Seoul is the same garden with mustard, ticked on 15 April and still
 * unsown when the walk ended.
 *
 * The decision was to say the date and leave the offer alone, so these claims
 * are about what the row says rather than about what is on the list.
 *
 * **The sentence names both ends of the window as of 21 August 2026.** It named
 * the near end alone on the reading that a window is a fortnight or more wide;
 * `narrow-window.test.ts` is the two crops that reading is false for, and
 * `notSownUntilLine` carries the argument. Every claim here is unchanged in
 * shape and gains a second date.
 *
 * **And it is said on every row a crop can be chosen from, as of 24 August
 * 2026.** The shortlist is one such row, the plant list's ticked group is
 * another, because that group is the shortlist's own row carried across, and the
 * plant list's fitting group is the third, since the captain gave that group a
 * control of its own. It carried the sentence for one day in August and lost it
 * again on the argument that nothing there could be ticked; `narrow-window.test.ts`
 * holds both measurements and the answer.
 *
 * **The basil row is the fitting row from 5 September 2026, and the claim is
 * unchanged.** Setting up stopped asking what the bed is for that day and
 * passes a literal `trying_it`, which offers every category ordered easiest
 * first, so the slots of this bed's own week go to the easiest crops of the
 * whole catalogue rather than to the quickest food, and basil is on none of the
 * four lengths this bed can produce. The row it is on is still a row the crop is
 * chosen from, by the captain's own decision of 24 August 2026, so the sentence
 * is owed there for exactly the reason it was owed on the shortlist, and both
 * dates read the same either way because one function writes them. What the
 * fitting row adds is the clause saying why the crop was left off, and what it
 * drops is the clause that distinguishes one offered crop from another.
 *
 * **Both places are real derived cells rather than invented ones**, because the
 * fault is a fact about a latitude: Seville's frost dates are what put basil's
 * two windows either side of March, and a cell typed in here could be given any
 * shape a claim needed. `data/climate/37.39_-5.98.yaml` and
 * `data/climate/37.57_126.98.yaml` were derived by `pnpm climate:derive` from
 * the same ERA5-Land archive every other cell in that directory comes from, and
 * this reads them through the same loader the tools read them with.
 */

/** Where Seville is, as `data/climate` keys it. */
const SEVILLE_KEY = '37.39,-5.98';

/** Where Seoul is, as the same directory keys it. */
const SEOUL_KEY = '37.57,126.98';

/** Every curated crop, which is the list the narrowing rule is given. */
const CATALOGUE: readonly CropRecord[] = Object.values(CROP_CATALOGUE);

/** The cells, read once, as the app would hold them after the terrain guard. */
let cells: ReadonlyMap<string, ClimateCell>;

beforeAll(async () => {
  cells = await loadClimateCells();
});

/**
 * One derived cell, guarded exactly as every edge that plans against one guards
 * it.
 *
 * @param key - The cell key.
 * @returns The cell the shortlist would be given.
 */
function cellFor(key: string): ClimateCell {
  const cell = cells.get(key);
  if (cell === undefined) throw new Error(`data/climate has no ${key}.`);
  return guardFrostDates(cell).cell;
}

/**
 * A bed nothing but the calendar can rule a crop out of.
 *
 * Deep, sunny and outdoors, so the only thing left to narrow on is the date,
 * which is what every claim below is about.
 *
 * @param key - Which place.
 * @param day - The day the garden is being set up on.
 * @returns The facts the narrowing is made against.
 */
function bedIn(key: string, day: string): SpaceFacts {
  return {
    exposure: 'outdoor',
    containers: [{ kind: 'raised_bed', depthCm: 60 }],
    sunHours: 8,
    climate: cellFor(key),
    today: new Date(`${day}T00:00:00.000Z`),
  };
}

/**
 * The whole narrowing this bed produces, at a stated time budget.
 *
 * The budget is a parameter because it decides how long the list is and nothing
 * else: Seoul's mustard needs a list long enough to hold it, and the Seville
 * claims are made at the shortest band there is, so a crop absent from four
 * rows is absent from every length this product offers. Neither claim is about
 * which crops are offered.
 *
 * @param key - Which place.
 * @param day - The day the garden is being set up on.
 * @param timeBudget - The band the gardener's week is stated as here.
 * @returns The whole narrowing.
 */
function listIn(key: string, day: string, timeBudget: WeeklyTimeBudget): Shortlist {
  return shortlistFor({
    catalogue: CATALOGUE,
    facts: bedIn(key, day),
    // What setting up passes, which is the answer every claim in this file is
    // made against.
    purpose: 'trying_it',
    // A band rather than a figure at the call sites, because every claim in
    // this file names the band it is made at, and the crossing to minutes a
    // week is the one the shortlist itself reads.
    minutesAWeek: minutesAWeekOf(TIME_INVESTMENT_BY_WEEKLY_BAND[timeBudget]),
    depthOf: (centimetres) => `${String(centimetres)} cm`,
    containerName: 'a raised bed',
  });
}

/** One row of a list, by slug, wherever the narrowing put it. */
function rowFor(rows: readonly ShortlistRow[], slug: string): ShortlistRow {
  const row = rows.find((each) => each.crop.slug === slug);
  if (row === undefined) {
    throw new Error(`no ${slug} among ${rows.map((each) => each.crop.slug).join(', ')}`);
  }
  return row;
}

describe('a crop whose next sowing is months away', () => {
  it('names the day on the basil row, in Seville on 1 March', () => {
    const basil = rowFor(listIn(SEVILLE_KEY, '2026-03-01', 'thirty_minutes').fits, 'basil');

    // The offer is not narrowed by the calendar: basil is on the plant list with
    // a control of its own, and it is left off the shortlist for the ordinary
    // reason a crop is, which is that the week has room for four and this one
    // came after them.
    expect(basil.reason).toContain('Six weeks from planting out to the first picking.');
    expect(basil.reason).toContain('Left off because your week has room for four');

    // And the row now says the part that was missing. 14 August is the opening
    // of basil's late window in this cell, counted back from the first autumn
    // frost, and it is the same day `sowDirectHold` names in the held reason the
    // same gardener reads on the Tasks screen. 4 September is the last day any
    // sowing of basil is taken here at all, which is where `sowingIsOverReason`
    // stops.
    expect(basil.reason).toContain(notSownUntilLine('14 August', '4 September'));
    expect(basil.reason).toBe(
      'Six weeks from planting out to the first picking. Left off because your week has room for four, and this one came after them. I will not sow it until 14 August, and I will take no sowing after 4 September.',
    );
  });

  it('names the day on the mustard row, in Seoul on 15 April', () => {
    const mustard = rowFor(listIn(SEOUL_KEY, '2026-04-15', 'hour_plus').offered, 'mustard');
    expect(mustard.reason).toBe(
      'Ready in 40 to 60 days. I will not sow it until 8 August, and I will take no sowing after 29 August.',
    );
  });

  it('carries the same sentence onto the ticked rows of the plant list', () => {
    // The escape route repeats the shortlist's own sentence on a crop that was
    // ticked, "never reworded, or it reads as a different crop". So the date
    // travels with it rather than being written a second time.
    const seville = listIn(SEVILLE_KEY, '2026-03-01', 'thirty_minutes');
    expect(tickedRows(seville, ['basil']).map((row) => row.reason)).toEqual([
      rowFor(seville.fits, 'basil').reason,
    ]);
  });

  it('says the same sentence on the fitting row, which is the same row', () => {
    // The captain's decision of 24 August 2026. A crop the shortlist offered is
    // repeated onto the long list word for word, so the two rows are one string
    // and the sowing sentence cannot be one thing on one screen and another on
    // the next. Marigold rather than basil, because the claim is about a crop on
    // both lists and basil is on one of them here.
    const seville = listIn(SEVILLE_KEY, '2026-03-01', 'thirty_minutes');
    expect(rowFor(seville.fits, 'marigold').reason).toBe(
      rowFor(seville.offered, 'marigold').reason,
    );
    expect(rowFor(seville.fits, 'marigold').reason).toContain(
      notSownUntilLine('7 September', '28 September'),
    );
  });
});

describe('a crop that can be sown today', () => {
  it('says nothing extra, and its reason is the one sentence it always was', () => {
    // Radish in Seville on 1 March. Its spring band is open on the day, so there
    // is no day to name and the row reads exactly as it read before.
    const radish = rowFor(listIn(SEVILLE_KEY, '2026-03-01', 'thirty_minutes').offered, 'radish');
    expect(radish.reason).toBe(
      'Ready in 25 to 45 days, and it will take a cold night without minding.',
    );
    expect(radish.reason).not.toContain('I will not sow it');
  });

  it('stands beside a crop that cannot, on the same list', () => {
    // The whole of the change, on one screen: two of the four rows say when, and
    // two say nothing because there is nothing to say. A sentence that appeared
    // on every row would be noise on the screen where the gardener chooses.
    const said = listIn(SEVILLE_KEY, '2026-03-01', 'thirty_minutes').offered.map((row) => [
      row.crop.slug,
      row.reason.includes('I will not sow it'),
    ]);
    expect(said).toEqual([
      ['radish', false],
      ['calendula', true],
      ['bush-bean', false],
      ['marigold', true],
    ]);
  });
});

describe('a crop with no sowing window left at all this year', () => {
  it('keeps the calendar its own sentence and gains no date', () => {
    // Basil in Seville on 5 September, one day after its late window shut. The
    // year is what ran out, so it is on the list of what struggles with the
    // calendar's own words, and the day a sowing opens is a thing there is no
    // longer one of.
    const struggle = rowFor(listIn(SEVILLE_KEY, '2026-09-05', 'thirty_minutes').struggles, 'basil');
    expect(struggle.struggle?.kind).toBe('too_late_this_year');
    expect(struggle.reason).toContain('Too late to start this year.');
    expect(struggle.reason).not.toContain('I will not sow it');
  });

  it('is on no list that could have carried the sentence', () => {
    const late = listIn(SEVILLE_KEY, '2026-09-05', 'thirty_minutes');
    expect(late.offered.some((row) => row.crop.slug === 'basil')).toBe(false);
    expect(late.fits.some((row) => row.crop.slug === 'basil')).toBe(false);
  });

  it('still lets the gardener grow it anyway, because this list never refuses', () => {
    // `scenario-plant-list.html` states it as the rule the whole screen exists
    // to keep. The year running out is the product's judgement about a garden it
    // has never seen, so it is one of the eight a press may overrule.
    const struggle = rowFor(listIn(SEVILLE_KEY, '2026-09-05', 'thirty_minutes').struggles, 'basil');
    expect(refusesGrowAnyway(struggle.struggle)).toBe(false);
  });
});
