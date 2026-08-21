import { guardFrostDates, loadClimateCells } from '@trellis/climate';
import type { CropRecord } from '@trellis/crop-schema/pure';
import type { ClimateCell } from '@trellis/domain';
import { formatIsoDate } from '@trellis/domain';
import { sowingOutlookFor } from '@trellis/task-engine';
import { beforeAll, describe, expect, it } from 'vitest';

import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import { shortlistFor, type Shortlist, type ShortlistRow, type SpaceFacts } from './shortlist';

/**
 * What the plant list says about a crop whose sowing window is three days wide.
 *
 * Finding 3 of MVP walkthrough 8, measured on 21 August 2026. Cantaloupe and
 * watermelon became reachable when the depth bands opened up to twenty-four
 * inches, and a deep Minneapolis bed holding both of them produced, across the
 * whole 245 day committed recording, its acquisition cards and nothing else:
 * `sow.direct` was generated on every one of the 490 candidate days and held by
 * a rule on every one of them. The walkthrough's own bed released five of those
 * cards and three questions about a plant; `data/fixtures/minneapolis-melon-bed.yaml`
 * is barer and releases two. The 490 are the same either way, because they are
 * two crops over 245 days.
 *
 * The engine is right on all 490. Both crops are `very_tender`, so the safety
 * anchor holds their opening to the ninth-in-ten frost on 3 May; both state a
 * curated band of nought to two weeks after the average frost, which closes on
 * 5 May; and both mark `hardening_off_days` low, which silences the tray and
 * leaves the direct sowing as the only way in. Three days, and on all three the
 * archived soil sat near 10 C against the 18.3 C both records publish as their
 * germination minimum.
 *
 * **The product was not wrong about the crop, it was silent about it.** Neither
 * date reached the gardener. The sowing sentence the fifth walkthrough added
 * names the near end only, on the stated reading that a window is a fortnight or
 * more wide, and it is written onto shortlist rows; in this bed the courgette is
 * faster and covers the same category, so both melons sit on the long list,
 * where the reason said nothing about the calendar at all.
 *
 * These claims are about what a row says. Nothing here is about which crops are
 * offered: refusing them would refuse a crop that can finish, because a 3 May
 * sowing of either matures more than seven weeks before the frost.
 *
 * **The cell is the real derived one**, because the fault is a fact about a
 * latitude: 21 April and 3 May are Minneapolis's own median and ninth-in-ten
 * last frost, and the twelve days between them are what leaves a fourteen-day
 * band three days wide. A cell typed in here could be given any shape a claim
 * needed.
 */

/** Where Minneapolis is, as `data/climate` keys it. */
const MINNEAPOLIS_KEY = '44.98,-93.26';

/** Every curated crop, which is the list the narrowing rule is given. */
const CATALOGUE: readonly CropRecord[] = Object.values(CROP_CATALOGUE);

/** The two crops the finding is about. */
const MELONS: readonly string[] = ['cantaloupe', 'watermelon'];

/** The cell, read once, as the app would hold it after the terrain guard. */
let cell: ClimateCell;

beforeAll(async () => {
  const cells = await loadClimateCells();
  const derived = cells.get(MINNEAPOLIS_KEY);
  if (derived === undefined) throw new Error(`data/climate has no ${MINNEAPOLIS_KEY}.`);
  cell = guardFrostDates(derived).cell;
});

/**
 * The bed the walkthrough measured: deep enough for a melon and sunny enough.
 *
 * Sixty-one centimetres is what both records ask for, so the container is not
 * what any claim below turns on.
 *
 * @param day - The day the garden is being set up on.
 * @returns The facts the narrowing is made against.
 */
function deepBedOn(day: string): SpaceFacts {
  return {
    exposure: 'outdoor',
    containers: [{ kind: 'raised_bed', depthCm: 61 }],
    sunHours: 8,
    climate: cell,
    today: new Date(`${day}T00:00:00.000Z`),
  };
}

/**
 * The whole narrowing for a gardener with a bed for food and the longest week.
 *
 * The longest week on purpose: a list of eight is the most the product ever
 * offers, so a melon that is still not on it is one the shortlist genuinely has
 * no room for rather than one a short list crowded out.
 *
 * @param day - The day the garden is being set up on.
 * @returns The whole narrowing.
 */
function listOn(day: string): Shortlist {
  return shortlistFor({
    catalogue: CATALOGUE,
    facts: deepBedOn(day),
    purpose: 'food',
    timeBudget: 'hour_plus',
    depthOf: (centimetres) => `${String(Math.round(centimetres / 2.54))} in`,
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

/** The engine's own two dates for a crop in this bed, which the row must repeat. */
function windowOn(slug: string, day: string): readonly [string, string] {
  const crop = CATALOGUE.find((each) => each.slug === slug);
  if (crop === undefined) throw new Error(`The catalogue has no ${slug}.`);
  const outlook = sowingOutlookFor(crop, cell, new Date(`${day}T00:00:00.000Z`), 'outdoor');
  if (outlook.kind !== 'available' || outlook.opens === null || outlook.closes === null) {
    throw new Error(`${slug} has no window ahead of it on ${day}.`);
  }
  return [formatIsoDate(outlook.opens), formatIsoDate(outlook.closes)];
}

describe('a crop with a three-day sowing window', () => {
  it('is on the long list rather than the shortlist, which is where it was silent', () => {
    const list = listOn('2027-03-01');
    for (const slug of MELONS) {
      expect(list.offered.some((row) => row.crop.slug === slug)).toBe(false);
      expect(list.struggles.some((row) => row.crop.slug === slug)).toBe(false);
      expect(list.fits.some((row) => row.crop.slug === slug)).toBe(true);
    }
  });

  it('names both ends of the window on that row, on 1 March', () => {
    const list = listOn('2027-03-01');

    expect(rowFor(list.fits, 'cantaloupe').reason).toBe(
      'Ready in 75 to 85 days. Not on your shortlist only because the courgette already covers this kind of crop. I will not sow it until 3 May, and I will take no sowing after 5 May.',
    );
    expect(rowFor(list.fits, 'watermelon').reason).toBe(
      'Ready in 80 to 100 days. Not on your shortlist only because the courgette already covers this kind of crop. I will not sow it until 3 May, and I will take no sowing after 5 May.',
    );
  });

  it('names the two days the engine would really take a sowing on', () => {
    // The discipline of the seam. Both dates come off the same `SowWindow` the
    // sowing rule opens on and `sowingIsOverReason` stops on, so the row a
    // gardener reads in March cannot name a day the held reason contradicts in
    // May.
    for (const slug of MELONS) {
      expect(windowOn(slug, '2027-03-01')).toEqual(['2027-05-03', '2027-05-05']);
    }
  });

  it('says the same thing on 2 January, because neither date is about today', () => {
    const reason = rowFor(listOn('2027-01-02').fits, 'cantaloupe').reason;
    expect(reason).toContain(
      'I will not sow it until 3 May, and I will take no sowing after 5 May.',
    );
  });

  it('keeps the calendar its own sentence once the window has gone', () => {
    // Unchanged, and correct before this change as well. From 6 May the crop
    // leaves the long list for the list of what struggles, and the sentence
    // there is the record's own claim repeated back.
    const list = listOn('2027-06-01');
    for (const slug of MELONS) {
      const struggle = rowFor(list.struggles, slug);
      expect(struggle.struggle?.kind).toBe('no_sowing_left');
      expect(struggle.reason).toBe(
        'Past its sowing window. It shut 27 days ago and this crop has no second sowing.',
      );
      expect(struggle.reason).not.toContain('I will not sow it');
    }
  });
});

describe('the rest of the long list', () => {
  it('gains the sentence wherever a sowing is still ahead, and nowhere else', () => {
    // The sentence follows the same rule on the long list that it always
    // followed on the short one: a crop that can be sown today is not being held
    // back, so there is nothing for the product to explain. Bush bean is waiting
    // on 3 May in this bed and radish can go in on 1 April.
    const list = listOn('2027-04-01');
    expect(rowFor(list.fits, 'bush-bean').reason).toContain('I will not sow it until 3 May');
    expect(rowFor(list.fits, 'radish').reason).not.toContain('I will not sow it');
  });

  it('names the last day of the year rather than the far end of the first window', () => {
    // Basil on 2 January in the same bed. Its tray opens on 22 March and shuts on
    // 5 April, and it is still sown outdoors until 3 July. A sentence naming the
    // tray's own far end would have been true of a window and false about the
    // crop, so the second date is the last day any sowing of it is taken here.
    expect(rowFor(listOn('2027-01-02').offered, 'basil').reason).toContain(
      'I will not sow it until 22 March, and I will take no sowing after 3 July.',
    );
  });

  it('says it once per row, whichever list the row is on', () => {
    // The escape route repeats an offered crop's own reason word for word, so a
    // crop on both lists must not end up with the sentence twice.
    const list = listOn('2027-03-01');
    for (const row of [...list.offered, ...list.fits]) {
      const said = row.reason.split('I will not sow it until').length - 1;
      expect(said).toBeLessThanOrEqual(1);
    }
  });
});
