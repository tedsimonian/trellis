import { guardFrostDates, loadClimateCells } from '@trellis/climate';
import type { CropRecord } from '@trellis/crop-schema/pure';
import type { ClimateCell } from '@trellis/domain';
import { TIME_INVESTMENT_BY_WEEKLY_BAND, formatIsoDate, minutesAWeekOf } from '@trellis/domain';
import { sowingOutlookFor } from '@trellis/task-engine';
import { beforeAll, describe, expect, it } from 'vitest';

import { dayAndMonth } from '../day/calendar';
import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import { tickedRows } from './chosen';
import { notSownUntilLine } from './copy';
import { refusesGrowAnyway } from './grow-anyway';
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
 * more wide, and it is written onto shortlist rows; both melons are far slower
 * than the eight crops this bed's own week has room for, so they sit on the long
 * list, where the reason said nothing about the calendar at all.
 *
 * **What crowds them out changed on 5 September 2026 and the finding did not.**
 * Setting up stopped asking what the bed is for that day and passes a literal
 * `trying_it`, which offers every category ordered easiest first, so the eight
 * are the easiest crops of the whole catalogue rather than the quickest food,
 * and the courgette that used to cover this category is left off beside the
 * melons. The clause that says so moves with it, from "the courgette already
 * covers this kind of crop" to the week having room for eight. Nothing about
 * the window, either date, or which list a melon lands on moved at all.
 *
 * **Saying it on the long list lasted one day, and then came back.** The change
 * of 21 August 2026 put both dates on every row of the long list, and finding 2
 * of the ninth walkthrough, the following day, measured what the gardener could
 * do with them: nothing. A row of the fitting group carried no tick, `PlantsBody`
 * handed that group no control at all, and neither melon reached the shortlist in
 * any of the eight situations probed, so the date named a plan neither party
 * would ever take up.
 *
 * The captain gave that group a control of its own later the same day, which
 * left the first half of that measurement standing on nothing, and settled the
 * rest on 24 August 2026: a row a crop can be taken from is a row a choice is
 * made on, so it carries the same two dates the shortlist row above it carries.
 * The alternative, saying the window will probably not open, is still refused,
 * because it would need the day a Minneapolis cell reaches the 18.3 C both
 * records publish and no curated figure anywhere states it.
 *
 * So the sentence is on every row a crop can be chosen from, in one wording out
 * of one function, which is what the second half of this file measures.
 *
 * These claims are about what a row says. Nothing here is about which crops are
 * offered: refusing them would refuse a crop that can finish, because a 3 May
 * sowing of either matures more than seven weeks before the frost. Nothing here
 * is about what the engine does either, and `pnpm simulate:season` is byte for
 * byte identical across this change.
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
 * The whole narrowing for a gardener with the longest week there is.
 *
 * The longest week on purpose: a list of eight is the most the product ever
 * offers, so a melon that is still not on it is one the shortlist genuinely has
 * no room for rather than one a short list crowded out.
 *
 * The purpose is `trying_it`, which is what setting up passes from the
 * captain's playtest of 5 September 2026: the question left the flow that day
 * and the literal took its place. It excludes no category, so no melon is off
 * the shortlist here for being the wrong kind of crop.
 *
 * @param day - The day the garden is being set up on.
 * @returns The whole narrowing.
 */
function listOn(day: string): Shortlist {
  return shortlistFor({
    catalogue: CATALOGUE,
    facts: deepBedOn(day),
    purpose: 'trying_it',
    minutesAWeek: minutesAWeekOf(TIME_INVESTMENT_BY_WEEKLY_BAND.hour_plus),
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

  it('says what it is, why it is not on the shortlist, and when it would go in', () => {
    // Three sentences, and the third is the one the finding was about. A press
    // on this row takes the crop, so the gardener pressing it is owed the same
    // two dates as the gardener pressing a shortlist row.
    const list = listOn('2027-03-01');

    expect(rowFor(list.fits, 'cantaloupe').reason).toBe(
      'Ready in 75 to 85 days. Left off because your week has room for eight, and this one came after them. I will not sow it until 3 May, and I will take no sowing after 5 May.',
    );
    expect(rowFor(list.fits, 'watermelon').reason).toBe(
      'Ready in 80 to 100 days. Left off because your week has room for eight, and this one came after them. I will not sow it until 3 May, and I will take no sowing after 5 May.',
    );
  });

  it("writes those three days out of the engine's own window and not a second reading", () => {
    // The dates on the row are `SowWindow`'s own, rendered through the one
    // sentence `notSownUntilLine` publishes. Nothing in the shortlist derives a
    // sowing date for itself, which is the whole reason this seam exists.
    const list = listOn('2027-03-01');

    for (const slug of MELONS) {
      const [opens, closes] = windowOn(slug, '2027-03-01');
      expect(rowFor(list.fits, slug).reason).toContain(
        notSownUntilLine(dayAndMonth(opens), dayAndMonth(closes)),
      );
    }
  });

  it('names the two days the engine would really take a sowing on', () => {
    // The judgement did not move, and this is what says so. Both dates come off
    // the same `SowWindow` the sowing rule opens on and `sowingIsOverReason`
    // stops on, and they are the same two either side of this change. What
    // changed is which rows repeat them.
    for (const slug of MELONS) {
      expect(windowOn(slug, '2027-03-01')).toEqual(['2027-05-03', '2027-05-05']);
    }
  });

  it('names the same three days on every day the window is still ahead', () => {
    // The window does not move as the gardener's own day does, so the row reads
    // alike in January, in March and a fortnight before it opens. That is what
    // makes the sentence a fact about the year rather than about the visit.
    for (const day of ['2027-01-02', '2027-03-01', '2027-04-15']) {
      expect(rowFor(listOn(day).fits, 'cantaloupe').reason).toContain(
        'I will not sow it until 3 May, and I will take no sowing after 5 May.',
      );
    }
  });

  it('says so plainly once the window has gone, and still offers to grow it', () => {
    // The other end of the same sentence, and the reason the fitting group can
    // never carry a date that has passed: from 6 May the crop leaves the fitting
    // group for the list of what struggles, where the row names the day the
    // window shut instead of a day it will open. The record's own claim is
    // repeated back rather than a promise being made.
    const list = listOn('2027-06-01');
    for (const slug of MELONS) {
      const struggle = rowFor(list.struggles, slug);
      expect(struggle.struggle?.kind).toBe('no_sowing_left');
      expect(struggle.reason).toBe(
        'Past its sowing window. It shut 27 days ago and this crop has no second sowing.',
      );
      expect(struggle.reason).not.toContain('I will not sow it');
      expect(list.fits.some((row) => row.crop.slug === slug)).toBe(false);

      // And the screen still lets the gardener overrule it, which is the rule
      // `scenario-plant-list.html` states outright: this list never refuses.
      expect(refusesGrowAnyway(struggle.struggle)).toBe(false);
    }
  });
});

describe('the rest of the long list', () => {
  it('says it on every row with a day to name, and on no row without one', () => {
    // The whole of the change, stated over the whole list rather than over the
    // two crops that found it. On 1 June in this bed the courgette, the radish
    // and the bush bean can all go in today, so there is nothing for the product
    // to explain and those three rows say nothing; every other fitting row is
    // waiting on a day and names it.
    const list = listOn('2027-06-01');
    const waiting = (slug: string): boolean =>
      rowFor(list.fits, slug).reason.includes('I will not sow it');

    expect(waiting('courgette')).toBe(false);
    expect(waiting('radish')).toBe(false);
    expect(waiting('bush-bean')).toBe(false);
    expect(waiting('kohlrabi')).toBe(true);
    expect(waiting('spring-onion')).toBe(true);
  });

  it('names the last of every way to shut, not the far end of the way it names', () => {
    // Basil on 2 January in the same bed. Its tray opens on 22 March and shuts on
    // 5 April, and it is still sown outdoors until 3 July. A sentence naming the
    // tray's own far end would have been true of a window and false about the
    // crop, so the second date is the last day any sowing of it is taken here.
    //
    // It is read off the fitting row from 5 September 2026, because setting up
    // stopped asking what the bed is for that day and passes `trying_it`, which
    // orders the easiest crop first, and basil is no longer among the eight this
    // week has room for. The captain settled on 24 August 2026 that a fitting
    // row is a row a crop is chosen on, so the sentence is owed there for the
    // same reason it was owed on the shortlist.
    expect(rowFor(listOn('2027-01-02').fits, 'basil').reason).toContain(
      'I will not sow it until 22 March, and I will take no sowing after 3 July.',
    );
  });

  it('gives an offered crop one sentence, read alike off both lists', () => {
    // The acceptance the captain's decision turns on. The long list repeats an
    // offered crop's own reason rather than working one out for itself, and the
    // distinguishing clause is assigned across the whole offered set, so a
    // second reading here would drift. From 24 August 2026 nothing is dropped in
    // the carrying, so the two rows are one string.
    const list = listOn('2027-01-02');
    const offered = rowFor(list.offered, 'bush-bean').reason;
    const fits = rowFor(list.fits, 'bush-bean').reason;

    expect(fits).toBe(offered);
    expect(fits).toBe(
      'Ready in 50 to 60 days, and a second sowing still has time. I will not sow it until 3 May, and I will take no sowing after 27 July.',
    );
  });

  it('writes the same sowing sentence on both lists for every crop on both', () => {
    // The same claim over every crop the two lists share rather than over one,
    // so a wording that drifted for one category would fail here. There is one
    // source of the sentence and this is what says so.
    for (const day of ['2027-01-02', '2027-03-01', '2027-06-01']) {
      const list = listOn(day);
      for (const row of list.offered) {
        expect(rowFor(list.fits, row.crop.slug).reason).toBe(row.reason);
      }
    }
  });

  it('gives a crop that can be sown today no sowing sentence at all', () => {
    // Radish on 1 April in this bed. There is no day to name, because the
    // product is not holding the seed back, so this row is untouched by every
    // change to the sentence and reads on both lists as it always did.
    const list = listOn('2027-04-01');
    const radish = 'Ready in 25 to 45 days, and it will take a cold night without minding.';
    expect(rowFor(list.offered, 'radish').reason).toBe(radish);
    expect(rowFor(list.fits, 'radish').reason).toBe(radish);
  });

  it('keeps the shortlist row for a crop the gardener ticked', () => {
    // The plant-list card asks that a ticked crop keep "the same sentence the
    // shortlist gave. Never reworded, or it reads as a different crop". A ticked
    // crop is one the product will sow, so the wait it names is real, and
    // `everyRow` reaches for the offered row rather than the fitting one.
    const list = listOn('2027-01-02');
    const ticked = tickedRows(list, ['bush-bean']);

    expect(ticked.map((row) => row.reason)).toEqual([rowFor(list.offered, 'bush-bean').reason]);
  });
});
