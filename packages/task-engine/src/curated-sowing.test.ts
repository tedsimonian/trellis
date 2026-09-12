import { formatIsoDate, type Exposure, type TaskCandidate } from '@trellis/domain';
import { beforeAll, describe, expect, it } from 'vitest';

import type { CropRecord } from '@trellis/crop-schema/pure';

import { nextSowWindow } from './dates.js';
import { generateCandidates } from './generate.js';
import { sowingOutlookFor } from './sowing-outlook.js';
import { validateCandidates } from './validate.js';
import {
  MINNEAPOLIS,
  contextAt,
  forecastFrom,
  planting,
  realCrops,
} from './fixtures.test-helper.js';

/**
 * The sowings the curation of 20 August 2026 gave back to the product.
 *
 * Four curated records marked a sowing figure `field_confidence: low`, and
 * `validateCandidates` refuses any candidate that cites a field a record marks
 * low. Bush bean and sweetcorn marked the outdoor offset, which every direct
 * sowing cites, so neither could be sown on any day of any year: two crops the
 * product carried a full record for and could not grow. Spring onion and sweet
 * pea marked days to maturity, which only a sowing counted back from the frost
 * cites, so each was real in spring and silent from the day its curated band
 * shut.
 *
 * Three of the four now rest on a published figure with a citation beside it.
 * The fourth, sweet pea, does not, and the last claims here are what hold that
 * honest: one source publishes a days-to-bloom figure for the crop and it is
 * written for the Arizona low desert, where the seed goes in in autumn and
 * carries a whole cool season a temperate spring sowing does not have. An
 * invented figure marked confident would be worse than the silence, so the
 * figure stays low and no job is dated from it.
 *
 * The silence went on 22 August 2026 without that figure moving an inch. The
 * crop's real late sowing is an autumn one that overwinters, which the
 * enumeration could not hold, so the engine had been dating a window off the
 * uncertain figure and then refusing every job built from it. `late-sowing.test.ts`
 * holds the habit and its dates; this file holds the pin on the figure.
 *
 * **Every claim is made against what the engine really releases**, meaning a
 * candidate the generator built and the validator kept, rather than against what
 * the record says or what the shortlist believes. Two faults have already walked
 * in through the gap between those, and `sowing-outlook.test.ts` says what each
 * one looked like to the gardener.
 */

/**
 * The bed every claim here is made about, which is a Minneapolis garden outside.
 *
 * `sowingOutlookFor` takes the exposure since #197, because a space that is not
 * outdoors is offered only the ways that start under cover. Every curated record
 * this file is about was curated for the open ground, so stating it once keeps
 * the claims what they were.
 */
const OUTDOORS: Exposure = 'outdoor';

/** One day in milliseconds, for stepping a fixture from one morning to the next. */
const DAY_MS = 24 * 60 * 60 * 1000;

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

/**
 * The sowing job the engine really releases for one crop planted alone.
 *
 * Generated and then validated, because the confidence gate lives in the
 * validator: a candidate a record has asked for silence about is built by the
 * generator and thrown away by `validateCandidates`, so a test that stopped at
 * the generator would pass on every crop this file is about.
 *
 * @param slug - The crop being sown.
 * @param date - The day the pass runs on.
 * @returns The validated sowing candidate, or undefined where none survived.
 */
async function sowingReleased(slug: string, date: string): Promise<TaskCandidate | undefined> {
  const context = await contextAt(date, [planting({ id: 'p1', crop_slug: slug })], {
    // Soil well above every germination minimum in this file, so a crop missing
    // below is missing because of its record rather than because of the weather.
    forecast: forecastFrom([date], [{ soil_temperature_c: 20 }]),
  });
  const { candidates } = generateCandidates(context);
  const { validated } = validateCandidates(context, candidates);
  return validated.find((candidate) => candidate.family === 'sow.direct');
}

/**
 * The day this crop's sowing window closes, on the day being asked about.
 *
 * The task's own window is not that date: `WINDOW_BOUNDS_BY_FAMILY` floors a
 * sowing task at a week, so a job offered two days before the window shuts still
 * carries a week-long window. What the sowing is dated by is this.
 *
 * @param slug - The crop being sown.
 * @param date - The day the pass runs on.
 * @returns The closing date, as an ISO day.
 */
function windowClosing(slug: string, date: string): string {
  const crop = record(slug);
  const weeks = crop.sowing.sow_outdoor_weeks_relative_to_last_frost;
  if (weeks === undefined) throw new Error(`${slug} states no outdoor sowing window.`);
  const window = nextSowWindow(crop, MINNEAPOLIS, new Date(`${date}T00:00:00.000Z`), weeks);
  if (window === null) throw new Error(`${slug} has no sowing window left on ${date}.`);
  return formatIsoDate(window.closes);
}

/** Whether this record still asks the product to stay silent about one of its fields. */
function marksLow(slug: string, field: string): boolean {
  return record(slug).sowing.field_confidence[field] === 'low';
}

describe('a crop whose outdoor offset was the figure marked low', () => {
  it('is sown on a real day inside its own curated band', async () => {
    // Bush bean. Its band opens on the ninetieth-percentile last frost, because
    // the crop is tender, and closes three weeks past the median one: 3 to 12
    // May in this climate. Before the curation there was no day of any year the
    // validator would let this job through on.
    const sowing = await sowingReleased('bush-bean', '2027-05-10');

    expect(sowing?.template_id).toBe('sow.direct.open_window');
    expect(formatIsoDate(sowing?.window_start ?? new Date(0))).toBe('2027-05-10');
    expect(windowClosing('bush-bean', '2027-05-10')).toBe('2027-05-12');
  });

  it('cites the very field that used to silence it', async () => {
    // The mechanism, not just the outcome. The candidate carries the paths it
    // rested on, and the outdoor offset is one of them, so this job exists only
    // because that field is no longer marked low.
    const sowing = await sowingReleased('bush-bean', '2027-05-10');

    expect(sowing?.justification.crop_fields).toContain(
      'sowing.sow_outdoor_weeks_relative_to_last_frost',
    );
    expect(marksLow('bush-bean', 'sow_outdoor_weeks_relative_to_last_frost')).toBe(false);
  });

  it("says the same of sweetcorn, on that record's own dates", async () => {
    // Sweetcorn keeps four weeks where bush bean took three, because Georgia
    // names corn in both of its two published intervals to a later planting and
    // the record takes the outer one. So its band runs a week longer.
    const sowing = await sowingReleased('sweetcorn', '2027-05-10');

    expect(sowing?.template_id).toBe('sow.direct.open_window');
    expect(windowClosing('sweetcorn', '2027-05-10')).toBe('2027-05-19');
    expect(marksLow('sweetcorn', 'sow_outdoor_weeks_relative_to_last_frost')).toBe(false);
  });

  it('is on some day of the year for every crop the catalogue carries', () => {
    // The headline, and the one claim that is about the catalogue rather than
    // about a crop. Until this curation, bush bean and sweetcorn were silent on
    // all 365 days of a Minneapolis year.
    const silentAllYear = [...crops.values()].filter((crop) =>
      Array.from({ length: 365 }, (_unused, index) => new Date(Date.UTC(2027, 0, 1 + index))).every(
        (day) => sowingOutlookFor(crop, MINNEAPOLIS, day, OUTDOORS).kind === 'silenced',
      ),
    );

    expect(silentAllYear.map((crop) => crop.slug)).toStrictEqual([]);
  });
});

describe('a crop whose days to maturity was the figure marked low', () => {
  it('is sown in the late window that figure dates', async () => {
    // Spring onion, and the late window is the half that was silent: only a
    // sowing counted back from the frost cites days to maturity. Minnesota's own
    // midsummer table closed the figure at 60 to 70 days, which moves the last
    // sowing to 5 August and makes the fortnight before it real.
    const sowing = await sowingReleased('spring-onion', '2027-08-01');

    expect(sowing?.justification.crop_fields).toContain('sowing.days_to_maturity');
    expect(windowClosing('spring-onion', '2027-08-01')).toBe('2027-08-05');
    expect(marksLow('spring-onion', 'days_to_maturity')).toBe(false);
  });

  it('is still sown in its curated band, which states that figure without dating from it', async () => {
    // The other end of the same year, and the half that always worked. A
    // curation that fixed August by moving March would not be a fix.
    //
    // The band cites the span as of 21 August 2026 and is still dated by the
    // record's own offset from the last frost, because the two are different
    // claims: the detail view draws a row for every figure the job cites, and
    // how long the crop takes is the fourth figure the sowing card draws.
    const sowing = await sowingReleased('spring-onion', '2027-03-25');

    expect(sowing?.template_id).toBe('sow.direct.open_window');
    expect(sowing?.justification.crop_fields).toContain('sowing.days_to_maturity');
  });
});

describe('the crop this curation left uncertain', () => {
  it('keeps the figure marked low, and still dates no sowing off it', async () => {
    // Sweet pea. One source publishes a days-to-bloom figure for this crop and
    // it is written for the Arizona low desert, where the seed goes in in
    // autumn and carries a whole cool season a temperate spring sowing does not
    // have. Nothing found since would settle it, so the record still marks the
    // field low and no job the product releases is dated from it.
    //
    // That is the half this record's own answer never depended on. The crop was
    // silent from the day its band shut because the engine was dating a late
    // window from the uncertain figure, and the record now says the late sowing
    // it really has: an autumn one that overwinters, dated from the germination
    // period instead. The uncertainty is unchanged and the silence is gone.
    const sowing = await sowingReleased('sweet-pea', '2027-09-10');

    expect(marksLow('sweet-pea', 'days_to_maturity')).toBe(true);
    expect(sowing?.justification.crop_fields).not.toContain('sowing.days_to_maturity');
    // The unread variant, because this record publishes no germination minimum
    // and the fuller template's clause states one. It used to take the fuller
    // template and carry a nought in place of the figure nobody curated.
    expect(sowing?.template_id).toBe('sow.direct.open_window_unread');
    expect(sowing?.slot_values['soil_temp']).toBeUndefined();
    expect(sowing?.slot_values['soil_temp_min']).toBeUndefined();
  });

  it('has an autumn sowing on a day the countback had nothing to say', () => {
    // 1 June 2027, which is the day this claim was made on when the answer was
    // silence: the curated band shut on 31 March and the only window ahead was
    // the countback's own, 26 May to 16 June, which the low figure silenced. The
    // outlook now names the day the autumn sowing opens, which is what the
    // shortlist puts on the crop's row.
    expect(
      sowingOutlookFor(
        record('sweet-pea'),
        MINNEAPOLIS,
        new Date('2027-06-01T00:00:00.000Z'),
        OUTDOORS,
      ),
    ).toStrictEqual({
      kind: 'available',
      opens: new Date('2027-09-02T00:00:00.000Z'),
      closes: new Date('2027-09-23T00:00:00.000Z'),
    });
  });
});

/**
 * The crop record decides which sowing template a planting is on, and the day
 * never does.
 *
 * `rejectForDuplicate` keys a job's identity on `template_id`, so a template
 * that follows the forecast makes one job look like two: the card raised on a
 * morning the forecast served a soil reading no longer matches the card raised
 * on a morning it served none, the validator finds no duplicate, and the
 * gardener gets a second identical sowing card for the same planting in an
 * overlapping window. `sow.direct` is `weather_dependent: false`, so nothing
 * ever stands either of them down.
 *
 * Open-Meteo serves `soil_temperature_0_to_7cm_mean` as null whenever it likes,
 * and the committed forecast recording behind the seeded season carries null on
 * all seven of its days, so this is an ordinary morning rather than an edge
 * case. Both arms are claimed here against what the engine really releases.
 */
describe('the template a direct sowing takes', () => {
  /**
   * The sowing job the engine releases for one crop on one day, at a stated
   * soil reading or none at all.
   *
   * @param slug - The crop being sown.
   * @param date - The day the pass runs on.
   * @param soil - The day's soil temperature in Celsius, or null where the
   *        forecast states none.
   * @returns The validated sowing candidate, or undefined where none survived.
   */
  async function sowingAtSoil(
    slug: string,
    date: string,
    soil: number | null,
  ): Promise<TaskCandidate | undefined> {
    // The gardener said this seed goes straight into the bed, which is what
    // `sow.direct` is the sowing for. Mustard names both ways of starting, so
    // without the answer the pass offers neither; see `sowingRouteFor`.
    const context = await contextAt(
      date,
      [planting({ id: 'p1', crop_slug: slug, raised_under_cover: false })],
      { forecast: forecastFrom([date], [{ soil_temperature_c: soil }]) },
    );
    const { candidates } = generateCandidates(context);
    const { validated } = validateCandidates(context, candidates);
    return validated.find((candidate) => candidate.family === 'sow.direct');
  }

  /**
   * The day this crop's next outdoor sowing window opens, counted from the turn
   * of the year so the answer is the first sowing of the season.
   *
   * @param slug - The crop being sown.
   * @returns The opening date, as an ISO day.
   */
  function windowOpening(slug: string): string {
    const crop = record(slug);
    const weeks = crop.sowing.sow_outdoor_weeks_relative_to_last_frost;
    if (weeks === undefined) throw new Error(`${slug} states no outdoor sowing window.`);
    const window = nextSowWindow(crop, MINNEAPOLIS, new Date('2027-01-01T00:00:00.000Z'), weeks);
    if (window === null) throw new Error(`${slug} has no sowing window in 2027.`);
    return formatIsoDate(window.opens);
  }

  /**
   * The morning after a stated one.
   *
   * @param date - An ISO day.
   * @returns The next ISO day.
   */
  function dayAfter(date: string): string {
    return formatIsoDate(new Date(new Date(`${date}T00:00:00.000Z`).getTime() + DAY_MS));
  }

  it('does not move when the forecast stops serving a soil reading', async () => {
    // Radish, which publishes 4.4 C, so this is the arm that used to move: with
    // a reading it took the fuller template and without one it took the unread
    // one, and the two cards then had different identities. The two days are the
    // same planting in the same bed one morning apart, and the only thing that
    // differs between them is whether the vendor answered.
    const opens = windowOpening('radish');

    const read = await sowingAtSoil('radish', opens, 18);
    const unread = await sowingAtSoil('radish', dayAfter(opens), null);

    expect(read?.template_id).toBe('sow.direct.open_window');
    expect(unread?.template_id).toBe(read?.template_id);
  });

  it("states the crop record's own minimum and never the day's reading", async () => {
    // The reason the identity holds. The card carries the figure the record
    // publishes, which cannot move mid-season, and carries the reading nowhere:
    // a slot filled from the forecast is a slot the clause writer may state to a
    // gardener, and until 23 August 2026 it was filled with a nought on every
    // day the vendor served nothing.
    const opens = windowOpening('radish');

    const read = await sowingAtSoil('radish', opens, 18);
    const unread = await sowingAtSoil('radish', dayAfter(opens), null);

    expect(read?.slot_values['soil_temp_min']).toBe(
      record('radish').sowing.soil_temp_germination_min_c,
    );
    expect(read?.slot_values['soil_temp']).toBeUndefined();
    expect(unread?.slot_values).toStrictEqual(read?.slot_values);
  });

  it('is the unread one, for a record that publishes no minimum at all', async () => {
    // Mustard, one of the eight. Its record asks nothing of the soil, so there
    // is no figure for the fuller template's sentence to state and no morning on
    // which it could take that template.
    const opens = windowOpening('mustard');

    const read = await sowingAtSoil('mustard', opens, 18);
    const unread = await sowingAtSoil('mustard', dayAfter(opens), null);

    expect(read?.template_id).toBe('sow.direct.open_window_unread');
    expect(unread?.template_id).toBe(read?.template_id);
    expect(read?.slot_values['soil_temp_min']).toBeUndefined();
  });
});
