import { beforeAll, describe, expect, it } from 'vitest';

import type { CropRecord } from '@trellis/crop-schema/pure';

import { nextSowWindow, type SowWindow } from './dates.js';
import { MINNEAPOLIS, realCrops } from './fixtures.test-helper.js';
import { sowDirectFields, sowingIsSilencedFor } from './sowing-confidence.js';

/**
 * Which crops the confidence gate leaves nothing to say about.
 *
 * `validateCandidates` refuses a candidate citing a crop field the record marks
 * `low`, and the sowing rules cite the fields in this module, so between them
 * they decide whether a sowing task can exist for a crop at all. Onboarding
 * needs that answer before it offers a crop, and until 20 August 2026 it made
 * its own: it read `sowing.late_sowing_habit` and the sowing window and offered
 * seven of thirty-five curated crops the validator would then build no job from.
 *
 * These claims are made against the real curated records rather than invented
 * ones, because the whole point of the check is that it agrees with what the
 * catalogue actually says.
 */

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

/** Whether the product could sow this crop in Minneapolis on this day. */
function silencedOn(slug: string, day: string): boolean {
  return sowingIsSilencedFor(record(slug), MINNEAPOLIS, new Date(`${day}T00:00:00.000Z`));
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

describe('the fields a sowing rests on', () => {
  it('leaves the two late-window fields off the curated band', () => {
    // 25 March 2027, inside the band spring onion's own offset opens.
    const spring = windowOn('spring-onion', '2027-03-25');

    expect(spring.countedBackFromFrost).toBe(false);
    expect(sowDirectFields(spring)).not.toContain('sowing.days_to_maturity');
    expect(sowDirectFields(spring)).not.toContain('sowing.late_sowing_habit');
  });

  it('adds them to a sowing counted back from the frost', () => {
    const late = windowOn('spring-onion', '2026-08-13');

    expect(late.countedBackFromFrost).toBe(true);
    expect(sowDirectFields(late)).toContain('sowing.days_to_maturity');
    expect(sowDirectFields(late)).toContain('sowing.late_sowing_habit');
  });
});

describe('a record that marks its outdoor offset low', () => {
  it('is silenced whichever window the day falls in', () => {
    // Bush bean and sweetcorn both mark `sow_outdoor_weeks_relative_to_last_frost`
    // low, because both sources close the window with a South Carolina calendar
    // date that does not transfer to another latitude. Every direct sowing cites
    // that field, so no day of the year has one to offer, and neither record
    // states an indoor sowing to fall back on.
    expect(silencedOn('bush-bean', '2027-03-01')).toBe(true);
    expect(silencedOn('bush-bean', '2027-06-20')).toBe(true);
    expect(silencedOn('sweetcorn', '2027-03-01')).toBe(true);
    expect(silencedOn('sweetcorn', '2027-06-20')).toBe(true);
  });

  it('is not silenced where the same record raises it under cover', () => {
    // Sunflower marks the same field low and is the reason this asks about every
    // way of sowing rather than about the first one. Its record also states
    // `sow_indoor_transplant`, and the three fields that sowing cites are ones
    // nothing objects to, so the product has a real job to offer for it and
    // refusing it outright would take a whole crop off the list for nothing.
    expect(
      record('sunflower').sowing.field_confidence['sow_outdoor_weeks_relative_to_last_frost'],
    ).toBe('low');
    expect(silencedOn('sunflower', '2027-03-01')).toBe(false);
  });
});

describe('a record that marks only a late-window field low', () => {
  it('is silenced in the late window and not in its curated band', () => {
    // Spring onion marks `days_to_maturity` low, and only a sowing counted back
    // from the frost rests on it. Judging the crop once for the year would
    // either hide it in March, when it is real, or offer it in August, when the
    // late window is the only one there is and the validator refuses it.
    expect(silencedOn('spring-onion', '2027-03-25')).toBe(false);
    expect(silencedOn('spring-onion', '2026-08-13')).toBe(true);
  });

  it('says the same of sweet pea, whose band shuts a fortnight earlier', () => {
    // The same pair of answers on a different crop, and the dates are the
    // record's rather than the calendar's: sweet pea sows 4 to 3 weeks before
    // the last frost, so its band has shut by mid-April where spring onion's is
    // still open a week later.
    expect(silencedOn('sweet-pea', '2027-03-25')).toBe(false);
    expect(silencedOn('sweet-pea', '2027-04-15')).toBe(true);
  });
});

describe('a record whose sowing figures are all supported', () => {
  it('is silenced on no day of the year', () => {
    // Radish, which the seeded season is built on. Nothing about this check may
    // reach a record that has asked for no silence.
    for (const day of ['2027-03-25', '2027-06-20', '2026-08-13']) {
      expect(silencedOn('radish', day)).toBe(false);
    }
  });

  it('leaves a crop alone once its windows have all shut', () => {
    // 20 November, past every sowing radish has. A shut window is the calendar
    // rather than the confidence gate, and the gardener is told so in the
    // calendar's own words, so this must not answer for it.
    expect(silencedOn('radish', '2026-11-20')).toBe(false);
  });

  it('still silences a record the curated band silences, once they have', () => {
    // The other side of the same fallback. "Too late to start this year" says
    // the crop is real in March, so it may only be said of a crop March has a
    // sowing for, and bush bean's band is silent too.
    expect(silencedOn('bush-bean', '2026-11-20')).toBe(true);
  });
});
