import {
  BASE_URGENCY_BY_FAMILY,
  NOTIFICATION_POLICY,
  formatIsoDate,
  type ClimateCell,
  type TaskCandidate,
} from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import type { CropRecord } from '@trellis/crop-schema/pure';

import { dateOfFirstAutumnFrost } from './frost-anchor.js';
import { generateCandidates, type GenerationResult } from './generate.js';
import { validateCandidates } from './validate.js';
import {
  APRIL_DATES,
  MINNEAPOLIS,
  contextAt,
  forecastFrom,
  planting,
  realCrops,
} from './fixtures.test-helper.js';

/**
 * Succession sowing, which is the difference between a six week hobby and a season.
 *
 * Radish is the only crop in the curated set whose sources publish an interval,
 * so it is the crop every test here uses. Its record says 5 to 10 days and the
 * scheduler takes the top of that range, which is the most restrained reading of
 * three sources that agree on the practice and disagree on the pace.
 *
 * The arithmetic these tests pin down, for Minneapolis in 2027:
 *
 * - the outdoor sowing window runs 24 March to 2 June, counted from the average
 *   last frost on 21 April, because radish is hardy
 * - the first autumn frost is 14 October and radish takes at most 45 days from
 *   sowing to picking, so the last sowing that still matures is 30 August
 * - radish is sown at intervals, so its late window carries the season from the
 *   2nd of June to the 30th of August and the chain runs through it
 * - so the frost cutoff is what stops the chain here, and the sowing window only
 *   stops it where a record says the crop has no late sowing at all
 */

/** The succession candidate a pass produced, if it produced one. */
function successionOf(result: GenerationResult): TaskCandidate | undefined {
  return result.candidates.find((candidate) => candidate.family === 'sow.succession');
}

/** The reason a pass gave for declining to produce one. */
function heldReason(result: GenerationResult): string | undefined {
  return result.held.find((item) => item.family === 'sow.succession')?.reason;
}

/**
 * The curated set, with radish answering `none` to whether it has a late sowing.
 *
 * The one field under test and nothing else, so the sentence being asserted is
 * selected by a record rather than by a date. Every other crop is the real one.
 *
 * @returns The set, keyed by slug exactly as the real one is.
 */
async function cropsWithoutALateRadishSowing(): Promise<ReadonlyMap<string, CropRecord>> {
  const crops = new Map(await realCrops());
  const radish = crops.get('radish');
  if (radish === undefined) throw new Error('The curated set has no radish.');
  crops.set('radish', { ...radish, sowing: { ...radish.sowing, late_sowing_habit: 'none' } });
  return crops;
}

/** A radish batch that actually went into the ground on a date. */
function sownOn(id: string, date: string, overrides: Parameters<typeof planting>[0] | object = {}) {
  return planting({
    id,
    crop_slug: 'radish',
    status: 'active',
    current_stage_key: 'seedling',
    stage_entered_on: date,
    started_on: date,
    ...overrides,
  });
}

describe('the autumn frost anchor', () => {
  it('plans a hardy crop against the average first frost', () => {
    // Day 287 of 2027 is 14 October.
    expect(formatIsoDate(dateOfFirstAutumnFrost(MINNEAPOLIS, 2027, 'hardy'))).toBe('2027-10-14');
  });

  it('plans a crop a frost kills against the earliest tenth of years instead', () => {
    // Day 268 is 25 September. The same asymmetry as the spring anchor, and for
    // the same reason: at this end being wrong costs the crop, not a week.
    expect(formatIsoDate(dateOfFirstAutumnFrost(MINNEAPOLIS, 2027, 'very_tender'))).toBe(
      '2027-09-25',
    );
  });
});

describe('sow.succession', () => {
  it('offers the next batch once the crop record says the interval has run', async () => {
    const context = await contextAt('2027-04-15', [sownOn('p1', '2027-04-05')]);
    const candidate = successionOf(generateCandidates(context));

    expect(candidate).toBeDefined();
    expect(candidate?.template_id).toBe('sow.succession.next_batch');
    expect(candidate?.slot_values['days_since_last_sowing']).toBe(10);
    expect(candidate?.justification.crop_fields).toContain('sowing.succession_interval_days');
    expect(candidate?.justification.precondition).toContain('2027-04-05');
  });

  it('still cites the span it counts the chain back from, unchanged', async () => {
    // The succession sowing has cited the span since it was written, because the
    // chain stops at the last sowing that still matures before the frost and
    // that date is counted back from it. Direct sowing gained the same citation
    // on 21 August 2026 for the other reason, that the card states the figure.
    // Two rules reaching one field by two roads is how a citation quietly turns
    // into a bibliography, so this holds the older road open while the newer one
    // is built beside it.
    const context = await contextAt('2027-04-15', [sownOn('p1', '2027-04-05')]);
    const candidate = successionOf(generateCandidates(context));

    expect(candidate?.justification.crop_fields).toContain('sowing.days_to_maturity');
  });

  it('says nothing at all about a crop that is not sown in succession', async () => {
    // Cherry tomato bears until the frost from one sowing, and its record says
    // so. Silence rather than a held reason, because the habit is a property of
    // the plant and repeating it every day would be noise, not honesty.
    const context = await contextAt('2027-06-15', [
      planting({
        id: 'p1',
        crop_slug: 'cherry-tomato',
        status: 'active',
        current_stage_key: 'vegetative',
        started_on: '2027-05-05',
      }),
    ]);
    const result = generateCandidates(context);

    expect(successionOf(result)).toBeUndefined();
    expect(result.held.some((item) => item.family === 'sow.succession')).toBe(false);
  });

  it('counts from the day the gardener actually sowed, not the day they meant to', async () => {
    // Two gardens, identical but for three days. The one sown on time is asked
    // on the 15th and the one sown three days late is not, because the whole
    // chain moves with the gardener for the rest of the season.
    const onTime = await contextAt('2027-04-15', [sownOn('p1', '2027-04-05')]);
    const late = await contextAt('2027-04-15', [sownOn('p1', '2027-04-08')]);
    const lateThreeDaysOn = await contextAt('2027-04-18', [sownOn('p1', '2027-04-08')]);

    expect(formatIsoDate(successionOf(generateCandidates(onTime))!.window_start)).toBe(
      '2027-04-15',
    );
    expect(successionOf(generateCandidates(late))).toBeUndefined();
    expect(heldReason(generateCandidates(late))).toContain('falls due on 2027-04-18');
    expect(formatIsoDate(successionOf(generateCandidates(lateThreeDaysOn))!.window_start)).toBe(
      '2027-04-18',
    );
  });

  it('will not ask for a second sowing when no first sowing is on record', async () => {
    // Growing, and the product was never told when it went in. There is nothing
    // to count an interval from, so it counts from nothing and says so.
    const context = await contextAt('2027-04-15', [
      planting({
        id: 'p1',
        crop_slug: 'radish',
        status: 'active',
        current_stage_key: 'seedling',
      }),
    ]);
    const result = generateCandidates(context);

    expect(successionOf(result)).toBeUndefined();
    expect(heldReason(result)).toContain('no sowing of this crop has been confirmed yet');
  });

  it('will not ask for a second sowing while the first is still only planned', async () => {
    // The confirmation the chain follows is the one the sowing task collects. A
    // gardener who has not answered it is not asked for the sowing after it.
    const context = await contextAt('2027-04-15', [planting({ id: 'p1', crop_slug: 'radish' })]);
    const result = generateCandidates(context);

    expect(successionOf(result)).toBeUndefined();
    expect(heldReason(result)).toContain('already on the list');
  });

  it('stands aside while a sowing is already on the gardener list', async () => {
    // The planned batch belongs to sow.direct, which is already telling the
    // gardener to sow it. Two cards for one row of seed is exactly the crowding
    // the four-card cap exists to prevent.
    const context = await contextAt('2027-04-15', [
      sownOn('p1', '2027-04-05'),
      planting({ id: 'p2', crop_slug: 'radish' }),
    ]);
    const result = generateCandidates(context);

    expect(successionOf(result)).toBeUndefined();
    expect(heldReason(result)).toContain('already on the list');
  });

  it('produces one card for a bed holding several batches, not one per batch', async () => {
    const context = await contextAt('2027-04-15', [
      sownOn('p1', '2027-03-19', { current_stage_key: 'harvest' }),
      sownOn('p2', '2027-03-29'),
      sownOn('p3', '2027-04-05'),
    ]);
    const result = generateCandidates(context);

    expect(result.candidates.filter((row) => row.family === 'sow.succession')).toHaveLength(1);
    // Counted from the batch that went in last, which is the only one that says
    // anything about when the next is due.
    expect(successionOf(result)?.slot_values['days_since_last_sowing']).toBe(10);
  });

  it('keeps the chain going after the first batch has been lifted', async () => {
    // The retention case in one assertion. A gardener whose only radish has been
    // harvested is exactly the gardener who otherwise has nothing left to do.
    const context = await contextAt('2027-04-15', [
      sownOn('p1', '2027-04-05', { status: 'harvested', current_stage_key: 'harvest' }),
    ]);

    expect(successionOf(generateCandidates(context))).toBeDefined();
  });
});

/**
 * A climate cell whose autumn arrives in June.
 *
 * Invented, and deliberately so: no cell in `data/climate` has a season short
 * enough for the frost cutoff to bind before the sowing window closes, and the
 * cutoff is the rule that stops the product wasting somebody's seed. The rest of
 * the cell is the real Minneapolis one, so only the thing under test changes.
 * Day 160 of 2027 is 9 June, and radish takes at most 45 days, so the last
 * sowing that still matures goes in on 25 April.
 */
const SHORT_SEASON: ClimateCell = {
  ...MINNEAPOLIS,
  first_autumn_frost: { p10_day_of_year: 150, p50_day_of_year: 160, p90_day_of_year: 170 },
};

describe('the last sowing before the frost', () => {
  it('stops the chain when the next sowing could not be picked in time', async () => {
    const context = await contextAt('2027-04-22', [sownOn('p1', '2027-04-20')], {
      climate: SHORT_SEASON,
    });
    const result = generateCandidates(context);

    expect(successionOf(result)).toBeUndefined();
    expect(heldReason(result)).toContain('the next sowing would fall on 2027-04-30');
    expect(heldReason(result)).toContain(
      'after 2027-04-25, the last day a sowing could still be picked before the frost on 2027-06-09',
    );
  });

  it('keeps the chain running after the curated band has shut', async () => {
    // 12 June, ten days after radish's curated band closes on the 2nd. The chain
    // used to be bounded by that band and stopped dead here, so a gardener who
    // sowed on 1 June was told "sowing this crop again stopped for the season on
    // 2027-06-02" while all three of the record's own sources say to keep going.
    // It now runs to the last sowing that still matures, which is 30 August.
    const context = await contextAt('2027-06-12', [sownOn('p1', '2027-06-01')]);

    expect(successionOf(generateCandidates(context))).toBeDefined();
  });

  it('says the sowing window closed when that is what stopped it, not the frost', async () => {
    // The other branch of the same sentence, and the record is what selects it.
    // A crop sown at intervals whose record says it has no late sowing runs out
    // of window on the day its curated band shuts, months before the last sowing
    // that could still be picked, and blaming the frost for that would be wrong.
    // No curated record pairs those two answers today, so this is radish with
    // the one field under test changed and nothing else.
    const context = await contextAt('2027-06-12', [sownOn('p1', '2027-06-01')], {
      crops: await cropsWithoutALateRadishSowing(),
    });

    expect(heldReason(generateCandidates(context))).toBe(
      'sowing this crop again stopped for the season on 2027-06-02, when the outdoor sowing window for this crop closes',
    );
  });

  it('still offers a sowing that does have time, in the same short season', async () => {
    const context = await contextAt('2027-04-15', [sownOn('p1', '2027-04-05')], {
      climate: SHORT_SEASON,
    });

    expect(successionOf(generateCandidates(context))).toBeDefined();
  });

  it('stops earlier where the terrain guard has widened the margin', async () => {
    // The guard pulls both frost bands in by 34 days at a location whose derived
    // and official hardiness disagree by more than a half-zone, and the cell it
    // returns is what the simulator plans against. So the cutoff moves with it,
    // without this rule knowing anything about terrain.
    const raw: ClimateCell = {
      ...MINNEAPOLIS,
      first_autumn_frost: { p10_day_of_year: 170, p50_day_of_year: 180, p90_day_of_year: 190 },
    };
    const guarded: ClimateCell = {
      ...raw,
      first_autumn_frost: { p10_day_of_year: 136, p50_day_of_year: 146, p90_day_of_year: 156 },
    };
    const plantings = [sownOn('p1', '2027-04-05')];

    const onRaw = await contextAt('2027-04-15', plantings, { climate: raw });
    const onGuarded = await contextAt('2027-04-15', plantings, { climate: guarded });

    // Day 180 is 29 June, so the raw cutoff is 15 May and a sowing on 15 April
    // has time. Day 146 is 26 May, so the guarded cutoff is 11 April and the
    // same sowing, in the same garden, on the same day, does not.
    expect(successionOf(generateCandidates(onRaw))).toBeDefined();
    expect(successionOf(generateCandidates(onGuarded))).toBeUndefined();
    expect(heldReason(generateCandidates(onGuarded))).toContain(
      '2027-04-11, the last day a sowing could still be picked before the frost on 2027-05-26',
    );
  });

  it('never draws a card before the day the sowing is due', async () => {
    // No lookahead here, unlike a direct sowing. A sowing window opens once a
    // season and is worth knowing about early; a succession sowing comes round
    // every few days, and offering one early would put a card with an unopened
    // window on the screen every few days, all summer.
    const context = await contextAt('2027-04-14', [sownOn('p1', '2027-04-05')], {
      climate: SHORT_SEASON,
    });
    const result = generateCandidates(context);

    expect(successionOf(result)).toBeUndefined();
    expect(heldReason(result)).toContain('falls due on 2027-04-15, 10 days after the last one');
  });
});

describe('the restraint a succession sowing is held to', () => {
  it('sits below the urgency at which anything reaches the daily digest', () => {
    expect(BASE_URGENCY_BY_FAMILY['sow.succession']).toBeLessThan(
      NOTIFICATION_POLICY.minimumDigestUrgency,
    );
    expect(BASE_URGENCY_BY_FAMILY['sow.succession']).toBeLessThan(
      BASE_URGENCY_BY_FAMILY['sow.direct'],
    );
  });

  it('carries a window no longer than the gap it repeats on', async () => {
    const context = await contextAt('2027-04-15', [sownOn('p1', '2027-04-05')]);
    const candidate = successionOf(generateCandidates(context));
    const days =
      (candidate!.window_end.getTime() - candidate!.window_start.getTime()) / (24 * 60 * 60 * 1000);

    // Longer than the interval and this task would still be open when the next
    // sowing fell due, and duplicate suppression would swallow it.
    expect(days).toBeLessThanOrEqual(10);
  });

  it('is the card the volume cap drops when something time-critical needs the room', async () => {
    const context = await contextAt(
      '2027-04-15',
      [
        planting({
          id: 'basil',
          crop_slug: 'basil',
          status: 'active',
          current_stage_key: 'vegetative',
          started_on: '2027-04-01',
        }),
        sownOn('radish', '2027-04-05'),
      ],
      {
        forecast: forecastFrom(APRIL_DATES, [
          { frost_band: 'high', frost_probability: 0.8, temperature_min_c: -2 },
        ]),
        // Two tasks have gone out today already, so there is room for one more.
        releasedToday: 2,
      },
    );
    const { candidates } = generateCandidates(context);
    const { validated } = validateCandidates(context, candidates);

    expect(validated.map((row) => row.family)).toContain('frost.protect');
    expect(validated.map((row) => row.family)).not.toContain('sow.succession');
  });
});
