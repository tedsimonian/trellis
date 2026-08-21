import { beforeAll, describe, expect, it } from 'vitest';

import type { CropRecord } from '@trellis/crop-schema/pure';

import { nextSowWindow, type SowWindow } from './dates.js';
import { MINNEAPOLIS, realCrops } from './fixtures.test-helper.js';
import { sowDirectFields } from './sowing-confidence.js';

/**
 * Which curated fields each sowing rests on.
 *
 * `validateCandidates` refuses a candidate citing a crop field the record marks
 * `low`, and the sowing rules cite the fields in this module, so between them
 * they decide whether a sowing task can exist for a crop at all. What that adds
 * up to for one crop on one day is `sowing-outlook.ts`, and its own test makes
 * those claims.
 *
 * These claims are made against the real curated records rather than invented
 * ones, because the whole point of the check is that it agrees with what the
 * catalogue actually says.
 */

/** The dotted path these tests are about. */
const SPAN = 'sowing.days_to_maturity';

/** The real curated catalogue, which is what the app carries too. */
let crops: ReadonlyMap<string, CropRecord>;

beforeAll(async () => {
  crops = await realCrops();
});

/** One curated record, by slug. */
function record(slug: string): CropRecord {
  const crop = crops.get(slug);
  if (crop === undefined) throw new Error(`The catalogue has no ${slug}.`);
  return crop;
}

/** The window a direct sowing of this crop would fall in on a day. */
function windowOn(slug: string, day: string): SowWindow {
  const crop = record(slug);
  const weeks = crop.sowing.sow_outdoor_weeks_relative_to_last_frost;
  if (weeks === undefined) throw new Error(`${slug} states no outdoor sowing.`);
  const window = nextSowWindow(crop, MINNEAPOLIS, new Date(`${day}T00:00:00.000Z`), weeks);
  if (window === null) throw new Error(`${slug} has no sowing window left on ${day}.`);
  return window;
}

/** What a direct sowing of this crop on this day would cite. */
function fieldsOn(slug: string, day: string): readonly string[] {
  return sowDirectFields(record(slug), windowOn(slug, day));
}

describe('the fields a sowing rests on', () => {
  it('states the span in the curated band, which is the fourth figure the card draws', () => {
    // 25 March 2027, inside the band spring onion's own offset opens. The band
    // is dated by the offset and not by the span, and it cites the span all the
    // same, because the detail view's figures table draws what the job cites and
    // the sowing card has always drawn how long the crop takes.
    const spring = windowOn('spring-onion', '2027-03-25');

    expect(spring.countedBackFromFrost).toBe(false);
    expect(fieldsOn('spring-onion', '2027-03-25')).toContain(SPAN);
  });

  it('leaves the two late-window fields off that band', () => {
    const spring = fieldsOn('spring-onion', '2027-03-25');

    expect(spring).not.toContain('sowing.late_sowing_habit');
    expect(spring).not.toContain('sowing.succession_habit');
  });

  it('adds them to a sowing counted back from the frost, and still cites the span once', () => {
    // 1 August 2027, inside the late window spring onion's own days to maturity
    // dates: 15 July to 5 August, counted back from the first autumn frost. The
    // span reaches this window twice over, once as the figure the closing date
    // is counted back from and once as the figure the card states, and a
    // justification that named it twice would be a list with a duplicate in it.
    const late = windowOn('spring-onion', '2027-08-01');
    const fields = fieldsOn('spring-onion', '2027-08-01');

    expect(late.countedBackFromFrost).toBe(true);
    expect(fields).toContain('sowing.late_sowing_habit');
    expect(fields.filter((field) => field === SPAN)).toStrictEqual([SPAN]);
  });

  it('drops the span from a band whose record marks it low, and keeps the sowing', () => {
    // Sweet pea, whose only published figure is an Arizona days-to-bloom for a
    // low-desert autumn sowing, so the record will not stand behind it. This is
    // `harvestWindow`'s rule: a figure the job merely states is dropped when the
    // record marks it low, rather than cited and taken down with the whole task.
    // Sweet pea is direct-sown and nothing else, so citing it here would have
    // ended the crop; it keeps all ninety of its sowable days and states three
    // figures instead of four.
    const band = windowOn('sweet-pea', '2027-03-25');

    expect(band.countedBackFromFrost).toBe(false);
    expect(fieldsOn('sweet-pea', '2027-03-25')).not.toContain(SPAN);
  });

  it('drops the span from a band whose record counts it from transplanting', () => {
    // Cabbage is direct-sown and counts its sixty to eighty days from the plant
    // going out, so a sowing says nothing about the span and the detail view
    // draws no row for it. Citing it would be a bibliography rather than a
    // claim, which is the difference this module exists to keep.
    const band = windowOn('cabbage', '2027-03-25');

    expect(band.countedBackFromFrost).toBe(false);
    expect(record('cabbage').sowing.days_to_maturity_basis).toBe('transplant');
    expect(fieldsOn('cabbage', '2027-03-25')).not.toContain(SPAN);
  });
});
