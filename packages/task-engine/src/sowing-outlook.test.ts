import { formatIsoDate, type Exposure } from '@trellis/domain';
import { beforeAll, describe, expect, it } from 'vitest';

import type { CropRecord } from '@trellis/crop-schema/pure';

import { nextSowWindow } from './dates.js';
import { MINNEAPOLIS, realCrops } from './fixtures.test-helper.js';
import { sowingOutlookFor, type SowingOutlook } from './sowing-outlook.js';

/**
 * What the product can still do about starting a crop, crop by crop and day by
 * day.
 *
 * The judgement onboarding asks before it offers a crop, and the one place it is
 * made. Three faults have walked in through a second copy of it, and all three
 * looked the same to the gardener: the crop is picked, no sowing job is ever
 * offered for it, and there is no Done to press. The first was confidence, the
 * second was the calendar and the third was the space. `apps/app/src/onboarding/silenced-sowing.test.ts` makes the
 * same claims through the gardener's own flow and ties each one to what the
 * engine really releases; these are the unit claims underneath it.
 *
 * Every claim is made against the real curated records rather than invented
 * ones, because the whole point of the check is that it agrees with what the
 * catalogue actually says.
 *
 * **A greenhouse changed sides on 20 August 2026.** The third fault was closed
 * by refusing a direct sowing anywhere the exposure was not `outdoor`, which was
 * the enumeration's own wording repeated back and which left a greenhouse
 * offered nothing at all from June. The enumeration now says a bed under glass
 * is a final position, so every claim that used a greenhouse to mean a covered
 * space uses a windowsill instead, and a greenhouse is claimed against the open
 * bed it now matches.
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

/** What the product could do about this crop in a space of this exposure, on this day. */
function outlookIn(exposure: Exposure, slug: string, day: string): SowingOutlook {
  return sowingOutlookFor(record(slug), MINNEAPOLIS, new Date(`${day}T00:00:00.000Z`), exposure);
}

/**
 * One curated record with its late sowing left uncurated, which is a real state.
 *
 * `not_curated` is the value the enumeration keeps so the engine's own
 * derivation stays visible, and seven ornamental annuals still answer it. A
 * record in that state whose days to maturity is marked low is silent from the
 * day its curated band shuts, because the derived window is the only one left
 * and it is dated from the figure the record will not stand behind. Sweet pea
 * was that record until 22 August 2026 and is the only one the catalogue has
 * ever had that is also direct-sown and nothing else, which is the pair the
 * ordering claim below needs.
 *
 * @param slug - The crop being asked about.
 * @returns The same record, answering `not_curated` for its late sowing.
 */
function withNoCuratedLateSowing(slug: string): CropRecord {
  const crop = record(slug);
  return { ...crop, sowing: { ...crop.sowing, late_sowing_habit: 'not_curated' } };
}

/** What the product could do about this crop in an outdoor Minneapolis bed on this day. */
function outlookOn(slug: string, day: string): SowingOutlook {
  return outlookIn('outdoor', slug, day);
}

/** Which of the four answers came back, as a word a claim can read. */
function kindOn(slug: string, day: string): SowingOutlook['kind'] {
  return outlookOn(slug, day).kind;
}

/** The same, in a space that is not outdoors. */
function kindIn(exposure: Exposure, slug: string, day: string): SowingOutlook['kind'] {
  return outlookIn(exposure, slug, day).kind;
}

/**
 * The day the next sowing of this crop opens, for a crop that is available.
 *
 * `null` where one is open on the day being asked about, which is the answer
 * that leaves a shortlist row saying nothing extra.
 */
function opensOn(slug: string, day: string): string | null {
  const outlook = outlookOn(slug, day);
  if (outlook.kind !== 'available') throw new Error(`${slug} is ${outlook.kind} on ${day}.`);
  return outlook.opens === null ? null : formatIsoDate(outlook.opens);
}

/** The same, in a space that is not outdoors. */
function opensIn(exposure: Exposure, slug: string, day: string): string | null {
  const outlook = outlookIn(exposure, slug, day);
  if (outlook.kind !== 'available') throw new Error(`${slug} is ${outlook.kind} on ${day}.`);
  return outlook.opens === null ? null : formatIsoDate(outlook.opens);
}

/** The day that same sowing shuts, for a crop that is available. */
function closesOn(slug: string, day: string): string | null {
  const outlook = outlookOn(slug, day);
  if (outlook.kind !== 'available') throw new Error(`${slug} is ${outlook.kind} on ${day}.`);
  return outlook.closes === null ? null : formatIsoDate(outlook.closes);
}

/** The day the last real sowing of this crop closed, for a crop the year is out for. */
function shutOn(slug: string, day: string): string {
  const outlook = outlookOn(slug, day);
  if (outlook.kind !== 'shut') throw new Error(`${slug} is ${outlook.kind} on ${day}.`);
  return formatIsoDate(outlook.on);
}

/** The same, in a space that is not outdoors. */
function shutIn(exposure: Exposure, slug: string, day: string): string {
  const outlook = outlookIn(exposure, slug, day);
  if (outlook.kind !== 'shut') throw new Error(`${slug} is ${outlook.kind} on ${day}.`);
  return formatIsoDate(outlook.on);
}

describe('a crop that is only ever raised under cover', () => {
  it('is available inside its one window and out of year after it', () => {
    // Kale, and the whole reason this module exists. Its record states
    // `sow_indoor_transplant` and nothing else, so its only window is counted
    // back from the day the plants go out: 4 to 6 weeks before a planting-out
    // date five weeks before the last frost, which in this climate is 3 to 17
    // February. The shortlist modelled no indoor window at all, so it offered
    // kale on every day of the Minneapolis year.
    expect(kindOn('kale', '2027-02-10')).toBe('available');
    expect(kindOn('kale', '2027-02-17')).toBe('available');
    expect(kindOn('kale', '2027-02-18')).toBe('shut');
    expect(shutOn('kale', '2027-06-20')).toBe('2027-02-17');
  });

  it("says the same of the other three, on each record's own date", () => {
    // The dates are the records' rather than the calendar's: each one is that
    // crop's own lead time counted back from its own planting-out date, and the
    // three are ten days apart end to end. Sweet pepper was a fourth until it
    // stopped being offered outdoors at all; see the next block.
    expect(shutOn('celosia', '2027-06-20')).toBe('2027-03-22');
    expect(shutOn('aubergine', '2027-06-20')).toBe('2027-03-24');
    expect(shutOn('cherry-tomato', '2027-06-20')).toBe('2027-03-31');

    // And each is still available on the last day of its own window.
    expect(kindOn('celosia', '2027-03-22')).toBe('available');
    expect(kindOn('cherry-tomato', '2027-03-31')).toBe('available');
  });
});

describe('a crop the product could never carry into the ground', () => {
  it('is refused outdoors on every day of the year, rather than dated', () => {
    // Finding 3 of MVP walkthrough 7. Sweet pepper's record marks
    // `sowing.hardening_off_days` low, the outdoor planting-out job cites that
    // field, and the validator therefore silences it: the plants can be raised
    // and can never be moved. Under the old reading the crop was `available`,
    // was sown on 1 March, and produced nothing at all after 30 March.
    //
    // It is a fact about the record and the roof rather than about the year, so
    // it reads the same in the middle of the window and six months past it.
    expect(kindOn('sweet-pepper', '2027-03-08')).toBe('never_reaches_the_ground');
    expect(kindOn('sweet-pepper', '2027-06-20')).toBe('never_reaches_the_ground');
    expect(kindOn('sweet-pepper', '2027-12-31')).toBe('never_reaches_the_ground');
  });

  it('is available under glass, where the run it cannot state is never asked for', () => {
    // The move itself is dated on figures nothing objects to. What the record
    // will not stand behind is how long to harden the plants off, and a plant
    // going from a tray on the bench into the bed under the same glass meets no
    // full sun, no wind and no night, so no day of the run is ever offered
    // there. The crop is whole under a roof and refused in the open.
    expect(kindIn('greenhouse', 'sweet-pepper', '2027-03-08')).toBe('available');
    expect(shutIn('greenhouse', 'sweet-pepper', '2027-06-20')).toBe('2027-03-08');
  });

  it('keeps the sowing it can still finish, where the record states one', () => {
    // Cantaloupe and watermelon mark the same field low and publish a direct
    // sowing beside the tray. Only the tray is refused, because a seed sown
    // where it will grow is already in the ground, so the crop is still dated
    // on the window it can actually complete.
    expect(kindOn('cantaloupe', '2027-03-01')).toBe('available');
    expect(opensOn('cantaloupe', '2027-03-01')).toBe('2027-05-03');
    expect(kindOn('watermelon', '2027-03-01')).toBe('available');
  });
});

describe('a crop the record starts both ways', () => {
  it('is available while either way is still ahead', () => {
    // Cucumber sows under cover to 19 April and outdoors to 17 July. The window
    // under cover shutting is not the crop shutting, which is the other half of
    // the same rule: this asks about every way and takes any of them.
    expect(kindOn('cucumber', '2027-05-20')).toBe('available');
    expect(shutOn('cucumber', '2027-08-01')).toBe('2027-07-17');
  });
});

describe('a record that marks its outdoor offset low', () => {
  it('is nothing the catalogue still does to a crop it cannot raise under cover', () => {
    // Bush bean and sweetcorn used to be here, and this claim used to read the
    // other way round: both marked `sow_outdoor_weeks_relative_to_last_frost`
    // low because both records closed the window by reading a calendar date
    // that does not transfer to another latitude, every direct sowing cites that
    // field, and neither record states an indoor sowing to fall back on. So
    // neither crop had a sowable day in any year. The curation of 20 August 2026
    // put a published interval behind the closing date instead, and
    // `curated-sowing.test.ts` proves the engine now really builds the sowing.
    // What is left here is the guard: re-marking either field low takes the
    // whole crop back out of the product, and it must not happen quietly.
    for (const slug of ['bush-bean', 'sweetcorn']) {
      expect(
        record(slug).sowing.field_confidence['sow_outdoor_weeks_relative_to_last_frost'],
      ).toBeUndefined();
      expect(kindOn(slug, '2027-05-10')).toBe('available');
    }
  });

  it('is left alone while the same record raises it under cover', () => {
    // Sunflower marks the same field low and is the reason this asks about every
    // way of sowing rather than about the first one. Its record also states
    // `sow_indoor_transplant`, and the three fields that sowing cites are ones
    // nothing objects to, so the product has a real job to offer for it and
    // refusing it outright would take a whole crop off the list for nothing.
    expect(
      record('sunflower').sowing.field_confidence['sow_outdoor_weeks_relative_to_last_frost'],
    ).toBe('low');
    expect(kindOn('sunflower', '2027-03-01')).toBe('available');
  });

  it('goes silent once that way under cover is the one that has closed', () => {
    // The fault this module was written for, on the crop the confidence gate
    // kept. Sunflower's window under cover closes on 19 April and the only two
    // windows left ahead of the gardener after it are the two the record asked
    // for silence about, so from 20 April there is nothing the product could
    // build. It was offered until the middle of July, which is when the
    // countback finally caught up with it.
    expect(kindOn('sunflower', '2027-04-19')).toBe('available');
    expect(kindOn('sunflower', '2027-04-20')).toBe('silenced');
    expect(kindOn('sunflower', '2027-05-15')).toBe('silenced');
  });

  it('comes back to the calendar once every window has passed', () => {
    // The fallback, and the reason it is not simply "silent for the rest of the
    // year". "Too late to start this year" promises the same crop is real in
    // March, and March really does have a sowing under cover for a sunflower, so
    // the calendar has something true to say about it once nothing is ahead.
    expect(shutOn('sunflower', '2027-06-01')).toBe('2027-04-19');
  });
});

describe('a record that marks only a late-window field low', () => {
  it('is silent in the late window and not in its curated band', () => {
    // Nasturtium marks `days_to_maturity` low, and only a sowing counted back
    // from the frost rests on it. Judging the crop once for the year would
    // either hide it in March, when it is real, or offer it in late May, when
    // the derived window is the only one there is and the validator refuses it.
    //
    // Sweet pea stood here until 22 August 2026, when the catalogue gained a
    // value for the autumn sowing it really has and stopped dating a window off
    // the uncertain figure. Nasturtium is the record left in the shape this
    // claim is about: its late window is still the derivation, because no fall
    // gardening publication read for that field names an ornamental annual.
    expect(kindOn('nasturtium', '2027-03-25')).toBe('available');
    expect(kindOn('nasturtium', '2027-05-20')).toBe('silenced');
  });

  it('no longer says it of spring onion, whose figure is now published', () => {
    // Spring onion was the other half of that pair until 20 August 2026: its
    // days to maturity was one open-ended Utah State figure and the record
    // marked it low, so the crop went silent the day its curated band shut and
    // stayed silent through the only window a gardener setting up in August has.
    // Minnesota's own midsummer table closed the figure at 60 to 70 days, and
    // both ends of the crop's year are real again.
    expect(kindOn('spring-onion', '2027-03-25')).toBe('available');
    expect(kindOn('spring-onion', '2027-08-01')).toBe('available');
  });

  it('catches nasturtium in the gap between its own two windows', () => {
    // Nasturtium marks the same field low, and its curated band shuts on 3 May
    // while the late window it is silent about opens on 7 May. Between those two
    // dates the only window ahead of the gardener is the silent one, and the
    // window under cover closed on 29 March, so the product has nothing at all.
    // It was on the list of what fits for all of it.
    expect(kindOn('nasturtium', '2027-05-03')).toBe('available');
    expect(kindOn('nasturtium', '2027-05-04')).toBe('silenced');
    expect(shutOn('nasturtium', '2027-06-01')).toBe('2027-05-03');
  });
});

describe('a record whose sowing figures are all supported', () => {
  it('is available on every day its windows are open', () => {
    // Radish, which the seeded season is built on. Nothing about this check may
    // reach a record that has asked for no silence.
    for (const day of ['2027-03-25', '2027-06-20', '2026-08-13']) {
      expect(kindOn('radish', day)).toBe('available');
    }
  });

  it('is out of year rather than silent once its windows have all shut', () => {
    // 20 November, past every sowing radish has. A shut window is the calendar
    // rather than the confidence gate, and the gardener is told so in the
    // calendar's own words, so this must not answer for it.
    expect(kindOn('radish', '2026-11-20')).toBe('shut');
  });
});

describe('a record that states nothing but a direct sowing', () => {
  it('has no way at all onto a windowsill', () => {
    // Radish, and the third fault. `direct_sow` is seed straight into its final
    // position, and a dwelling holds none, so an indoor space can be offered
    // nothing for this crop on any day of any year. The shortlist modelled no
    // exposure, so it was counted the whole outdoor band.
    for (const day of ['2027-02-10', '2027-04-15', '2027-06-01', '2026-08-13']) {
      expect(kindIn('indoor', 'radish', day)).toBe('needs_outdoors');
    }
  });

  it('says the same of every other record in that state', () => {
    // Fourteen of the thirty-five curated records state no way of starting but a
    // direct sowing. Four of them are named here rather than all fourteen,
    // because the claim is about the propagation method and not about the crop.
    for (const slug of ['lettuce', 'carrot', 'pea', 'swiss-chard']) {
      expect(kindIn('indoor', slug, '2027-06-01')).toBe('needs_outdoors');
    }
  });

  it('is answered before the confidence gate is, and hides nothing it silenced', () => {
    // A record that is direct-sown and nothing else, whose late sowing nobody
    // has curated, and whose days to maturity is marked low. Outdoors the
    // product stays silent about it from the day its curated band shuts,
    // because the derived window is dated off the figure the record will not
    // stand behind. On a windowsill the refusal rests on the propagation method
    // instead, which no record marks low, so the plant list has something true
    // to say and says it. The space is asked first, and that is the claim.
    //
    // The catalogue no longer holds a record in both halves of that shape at
    // once, so the second half is stated here rather than found: sweet pea is
    // direct-sown and nothing else and marks the figure low, and this is the
    // late sowing it answered until 22 August 2026. Bush bean stood here until
    // 20 August 2026, when #196 curated the outdoor offset it had marked low.
    const day = new Date('2027-06-01T00:00:00.000Z');
    const uncurated = withNoCuratedLateSowing('sweet-pea');

    expect(sowingOutlookFor(uncurated, MINNEAPOLIS, day, 'outdoor').kind).toBe('silenced');
    expect(sowingOutlookFor(uncurated, MINNEAPOLIS, day, 'indoor').kind).toBe('needs_outdoors');
  });

  it('leaves an outdoor space exactly as it was', () => {
    expect(kindOn('radish', '2027-06-01')).toBe('available');
    expect(kindOn('radish', '2026-08-13')).toBe('available');
  });
});

describe('a bed under glass', () => {
  it('is a final position, so it reads a direct sowing exactly as an open bed does', () => {
    // The change of 20 August 2026, and the crop a gardener would notice first:
    // radish states nothing but a direct sowing, and sowing it straight into a
    // greenhouse bed is ordinary practice. Until the enumeration widened, every
    // one of these days answered `needs_outdoors` and the greenhouse was offered
    // nothing whatsoever from June onward.
    for (const day of ['2027-02-10', '2027-04-15', '2027-06-01', '2026-08-13']) {
      expect(kindIn('greenhouse', 'radish', day)).toBe(kindOn('radish', day));
    }
    expect(kindIn('greenhouse', 'radish', '2027-06-01')).toBe('available');
  });

  it('reads the same calendar as an open bed, closing day for closing day', () => {
    // Not merely available: the same window. The greenhouse takes the cell's own
    // frost-anchored band, because the climate cell is the only dated evidence
    // there is and plan section 6.1 forbids guessing an interior offset.
    expect(shutIn('greenhouse', 'radish', '2026-11-20')).toBe(shutOn('radish', '2026-11-20'));
    expect(kindIn('greenhouse', 'nasturtium', '2027-05-20')).toBe(
      kindOn('nasturtium', '2027-05-20'),
    );
    expect(kindIn('greenhouse', 'nasturtium', '2027-05-20')).toBe('silenced');
  });
});

describe('a record the space can take one of the two ways of', () => {
  it('is judged on the window under cover alone', () => {
    // Basil sows both ways. Outdoors on 15 April its curated band is wide open;
    // on a windowsill the only way in is the tray, and that window shut on 5
    // April. Reading the outdoor band there is what left the shortlist offering
    // it with nothing behind it.
    expect(kindOn('basil', '2027-04-15')).toBe('available');
    expect(kindIn('indoor', 'basil', '2027-04-15')).toBe('shut');
    expect(shutIn('indoor', 'basil', '2027-04-15')).toBe('2027-04-05');
  });

  it('is available inside that window and shut the day after it', () => {
    expect(kindIn('indoor', 'basil', '2027-04-05')).toBe('available');
    expect(kindIn('indoor', 'basil', '2027-04-06')).toBe('shut');
  });

  it('keeps both ways in a greenhouse, which is the half that changed', () => {
    // The same crop on the same day, under glass. The tray shut on 5 April and
    // the bed is open, so the greenhouse answers on the bed.
    expect(kindIn('greenhouse', 'basil', '2027-04-15')).toBe('available');
  });
});

describe('a record that is only ever raised under cover', () => {
  it('answers the same whatever the space is exposed to', () => {
    // Kale states `sow_indoor_transplant` and nothing else, so no exposure can
    // take anything away from it. Its window is 3 to 17 February here and it is
    // the same window in all three kinds of space.
    for (const exposure of ['outdoor', 'greenhouse', 'indoor'] as const) {
      expect(kindIn(exposure, 'kale', '2027-02-10')).toBe('available');
      expect(kindIn(exposure, 'kale', '2027-02-18')).toBe('shut');
      expect(shutIn(exposure, 'kale', '2027-06-01')).toBe('2027-02-17');
    }
  });
});

describe('a record whose only real window is the one under cover', () => {
  it('is out of year under cover on the day it is silent outdoors', () => {
    // Sunflower marks its outdoor offset low, so outdoors the two ways still
    // ahead of the gardener on 20 April are both ways the record asked for
    // silence about, and the crop gets no row at all. On a windowsill neither of
    // those ways was ever on offer, so nothing is left to be silent about and
    // the calendar has something true to say: the tray shut on 19 April.
    expect(kindOn('sunflower', '2027-04-20')).toBe('silenced');
    expect(kindIn('indoor', 'sunflower', '2027-04-20')).toBe('shut');
    expect(shutIn('indoor', 'sunflower', '2027-04-20')).toBe('2027-04-19');

    // A greenhouse now answers with the open bed, which is the one it can take.
    expect(kindIn('greenhouse', 'sunflower', '2027-04-20')).toBe('silenced');
  });
});

describe('the day the next sowing opens', () => {
  /*
   * Finding 5 of the fifth walkthrough. `available` used to mean two different
   * things at once: a sowing open today, and a sowing months off with nothing
   * said about it. In Seville on 1 March the shortlist offered basil first, its
   * next sowing was on 14 August, and a hundred and ten days later it had never
   * been offered. The captain settled it on 20 August 2026: say the date, and do
   * not narrow the offer. So the answer carries the day, and the two states are
   * told apart by whether there is one.
   */

  it('is nothing at all while a window is open on the day', () => {
    // Radish is inside its curated band on both of these, so there is no day to
    // name and every reader of this stays exactly as it was.
    expect(opensOn('radish', '2027-04-15')).toBeNull();
    expect(opensOn('radish', '2026-08-13')).toBeNull();
  });

  it('is the day itself on the first morning a window is open', () => {
    // The boundary, from the closed side and the open one. Basil's curated band
    // in this cell is one day wide, 3 May, and 2 May is the last morning the
    // gardener is told to wait.
    expect(opensOn('basil', '2027-05-02')).toBe('2027-05-03');
    expect(opensOn('basil', '2027-05-03')).toBeNull();
  });

  it('names the late window once the spring one has shut', () => {
    // The shape of the Seville fault, in the cell the repository ships. Basil's
    // one-day band is behind the gardener on 20 May and the next chance is the
    // late window, counted back from the first autumn frost.
    expect(opensOn('basil', '2027-05-20')).toBe('2027-06-12');
    expect(opensOn('basil', '2027-06-12')).toBeNull();
  });

  it('is the earliest of the ways this space can take, not the earliest stated', () => {
    // Basil sows both ways. Outdoors on 1 March the tray is still the earlier of
    // the two and is what the gardener is waiting on; on a windowsill the tray is
    // the only way in, so both spaces name the same day here for two different
    // reasons and would part company the moment the tray shut.
    expect(opensOn('basil', '2027-03-01')).toBe('2027-03-22');
    expect(opensIn('indoor', 'basil', '2027-03-01')).toBe('2027-03-22');
  });

  it('is nothing on a crop whose record states no sowing to date', () => {
    // A crop the product only ever starts from a bought plant has no window for
    // a calendar to shut and none for it to open, so there is nothing to say
    // rather than a day to guess at.
    for (const crop of crops.values()) {
      const stated =
        crop.sowing.propagation_methods.includes('direct_sow') ||
        crop.sowing.propagation_methods.includes('sow_indoor_transplant');
      if (stated) continue;
      expect(opensOn(crop.slug, '2027-06-01')).toBeNull();
    }
  });

  it('carries the far end of the same window, which on two crops is three days off', () => {
    // Finding 3 of MVP walkthrough 8. Cantaloupe and watermelon are both
    // `very_tender`, so the safety anchor holds their opening to the ninth-in-ten
    // frost on 3 May; their curated band is nought to two weeks after the average
    // frost, so it closes on 5 May. Three days, and `late_sowing_habit: none` on
    // both records means nothing follows it. The near end alone said none of
    // that.
    expect(opensOn('cantaloupe', '2027-03-01')).toBe('2027-05-03');
    expect(closesOn('cantaloupe', '2027-03-01')).toBe('2027-05-05');
    expect(opensOn('watermelon', '2027-03-01')).toBe('2027-05-03');
    expect(closesOn('watermelon', '2027-03-01')).toBe('2027-05-05');
  });

  it('carries the far end on a crop whose window is open today, where the near end is nothing', () => {
    // Radish on 1 April. Its band is open, so there is no day it is waiting for
    // and the shortlist row says nothing extra; there is still a last day this
    // year and this variant carries it, so a later reader that wants it has it.
    // 30 August is the close of radish's late window rather than of the band it
    // is standing in, which is the claim below.
    expect(opensOn('radish', '2027-04-01')).toBeNull();
    expect(closesOn('radish', '2027-04-01')).toBe('2027-08-30');
  });

  it('is the last of every way still ahead, not the far end of the one that opens first', () => {
    // Basil on 2 January. Its tray opens on 22 March and shuts on 5 April; it is
    // still sown outdoors until 3 July, and the late window is what says so. The
    // two dates therefore come off two different ways, which is what makes the
    // pair a claim about the year rather than about one window. A row reading
    // 5 April would have been true of a window and false about the crop.
    expect(opensOn('basil', '2027-01-02')).toBe('2027-03-22');
    expect(closesOn('basil', '2027-01-02')).toBe('2027-07-03');
  });

  it('is nothing at either end on a crop whose record states no sowing to date', () => {
    // The one case `opens` is null for a reason other than the window being open
    // today, which is what `closes` is what tells the two apart by.
    for (const crop of crops.values()) {
      const stated =
        crop.sowing.propagation_methods.includes('direct_sow') ||
        crop.sowing.propagation_methods.includes('sow_indoor_transplant');
      if (stated) continue;
      expect(closesOn(crop.slug, '2027-06-01')).toBeNull();
    }
  });

  it('is the same day the sowing rule holds its job for', () => {
    // The whole discipline of this seam. `sowDirectHold` writes "the outdoor
    // sowing window opens on <date>" into the held reason a gardener reads on
    // the Tasks screen, off `SowWindow.opens`; this reads the same field of the
    // same window, so the shortlist row and that reason cannot name two days.
    const weeks = record('basil').sowing.sow_outdoor_weeks_relative_to_last_frost;
    if (weeks === undefined) throw new Error('basil states no outdoor offset.');
    const window = nextSowWindow(record('basil'), MINNEAPOLIS, new Date('2027-05-20'), weeks);
    expect(window === null ? null : formatIsoDate(window.opens)).toBe(
      opensOn('basil', '2027-05-20'),
    );
  });
});
