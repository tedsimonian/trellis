import { type TaskCandidate } from '@trellis/domain';
import { beforeAll, describe, expect, it } from 'vitest';

import { lintCropSet, type CropRecord } from '@trellis/crop-schema/pure';

import { generateCandidates } from './generate.js';
import { validateCandidates } from './validate.js';
import { contextAt, forecastFrom, planting, realCrops } from './fixtures.test-helper.js';

/**
 * The silence a direct sowing with no standing spacing produced, and the rule
 * that now makes it unreachable.
 *
 * `spacing` is a required slot on both direct sowing templates, and
 * `sowDirectCopy` leaves it out where the record states no
 * `sowing.spacing_in_row_cm`. The candidate is then dropped by
 * `rejectForMissingSlots`, which is the worst shape this product has: the crop
 * is chosen, no card is ever offered for it, and there is no Done to press.
 * Nothing surfaces a validator rejection to a gardener, so it was silent in both
 * directions.
 *
 * It was never reachable, because all thirty-five curated records state the
 * figure and the schema marks it optional, so only a new record could trip it.
 * `propagation-completeness` in `packages/crop-schema/src/lint.ts` is what makes
 * sure a new record cannot, and that rule holds the argument for refusing the
 * record rather than giving it a template variant the way the germination
 * minimum beside it gets one.
 *
 * Both halves are held here, in the order they matter. The engine half measures
 * the silence itself, against what the engine really releases rather than
 * against what the templates say, because a claim about the validator is worth
 * nothing asserted from the generator. The curation half then proves the linter
 * refuses the very record that produced it, so the two are tied together rather
 * than each standing on its own description of the same fault.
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

/** The same record with its standing spacing taken away, as a new record would be. */
function withoutSpacing(slug: string): CropRecord {
  const draft = structuredClone(record(slug));
  (draft.sowing as { spacing_in_row_cm?: unknown }).spacing_in_row_cm = undefined;
  return draft;
}

/** A day inside the radish's own spring sowing band in this climate. */
const SOWING_DAY = '2027-04-20';

/**
 * The sowing job the engine really releases for one crop planted alone.
 *
 * Generated and then validated, because the slot gate lives in the validator: a
 * candidate with a slot its template requires and the caller could not fill is
 * built by the generator and thrown away by `validateCandidates`, so a test that
 * stopped at the generator would see the job the gardener never gets.
 *
 * @param crop - The record being sown, which may be one this test broke.
 * @returns The validated sowing candidate, or undefined where none survived.
 */
async function sowingReleased(crop: CropRecord): Promise<TaskCandidate | undefined> {
  const context = await contextAt(SOWING_DAY, [planting({ id: 'p1', crop_slug: crop.slug })], {
    crops: new Map([[crop.slug, crop]]),
    // Soil well above the germination minimum, so a missing job is missing
    // because of the record rather than because of the weather.
    forecast: forecastFrom([SOWING_DAY], [{ soil_temperature_c: 20 }]),
  });
  const { candidates } = generateCandidates(context);
  const { validated } = validateCandidates(context, candidates);
  return validated.find((candidate) => candidate.family === 'sow.direct');
}

describe('a direct sowing whose record states no standing spacing', () => {
  it('is released for the curated record, which is the control', async () => {
    // The arm that proves the day and the bed are honest. Without it the arm
    // below would pass on a fixture that releases nothing for its own reasons.
    const sowing = await sowingReleased(record('radish'));

    expect(sowing).toBeDefined();
    expect(sowing?.slot_values['spacing']).toBeDefined();
  });

  it('is dropped by the validator with nothing said to anybody', async () => {
    const broken = withoutSpacing('radish');
    const context = await contextAt(SOWING_DAY, [planting({ id: 'p1', crop_slug: broken.slug })], {
      crops: new Map([[broken.slug, broken]]),
      forecast: forecastFrom([SOWING_DAY], [{ soil_temperature_c: 20 }]),
    });
    const { candidates } = generateCandidates(context);
    const { validated, judged } = validateCandidates(context, candidates);

    // The generator proposes the job and the validator takes it away, which is
    // the whole shape of the silence: something was asked for and nothing came
    // of it.
    expect(candidates.some((candidate) => candidate.family === 'sow.direct')).toBe(true);
    expect(validated.some((candidate) => candidate.family === 'sow.direct')).toBe(false);
    expect(
      judged.some(
        (entry) =>
          entry.status === 'rejected' &&
          (entry.reason ?? '').includes('needs a spacing slot and none was supplied'),
      ),
    ).toBe(true);
  });

  it('cannot be curated, because the linter refuses the record', () => {
    const issues = lintCropSet([withoutSpacing('radish')]).filter(
      (issue) => issue.path === 'sowing.spacing_in_row_cm',
    );

    expect(issues).toHaveLength(1);
    expect(issues[0]?.rule).toBe('propagation-completeness');
    expect(issues[0]?.message).toContain('chosen and never sown');
  });

  it('leaves a crop that is only ever started under cover alone', () => {
    // The figure is asked for because the crop claims it can be sown where it
    // will grow. Sweet pepper cannot, so no direct sowing card would ever state
    // a spacing for it and the record is not held to one on this rule's account.
    const issues = lintCropSet([withoutSpacing('sweet-pepper')]).filter(
      (issue) => issue.rule === 'propagation-completeness',
    );

    expect(issues).toHaveLength(0);
  });
});
