import type { CropRecord } from '@trellis/crop-schema/pure';
import { describe, expect, it } from 'vitest';

import { batchPlantingId, batchSownBySuccession, spaceAfterSuccessionSowing } from './batch.js';
import { outdoorSpaceNamed, planting, realCrops } from './fixtures.test-helper.js';

/**
 * The batch a succession sowing puts in the ground.
 *
 * The curated radish record rather than an invented one, because what the batch
 * takes from the crop is the stage a completed sowing enters and a made-up
 * record would prove only that the rule agrees with the test author.
 */

const crops = await realCrops();

/** The crop every claim below is made about, which is the one the fixtures sow. */
function radish(): CropRecord {
  const crop = crops.get('radish');
  if (crop === undefined) throw new Error('The catalogue no longer holds radish.');
  return crop;
}

/** The bed, holding one batch of radish that went in on the day it says. */
function bedSownOn(startedOn: string) {
  return outdoorSpaceNamed('space-bed', [
    planting({
      id: 'planting-radish',
      crop_slug: 'radish',
      cultivar: 'Cherry Belle',
      quantity: 40,
      status: 'active',
      current_stage_key: 'seedling',
      stage_entered_on: startedOn,
      started_on: startedOn,
    }),
  ]);
}

/** The card the gardener answered: due on the first day, sown on the second. */
const CARD = { dueOn: '2027-04-15', afterPlantingId: 'planting-radish', on: '2027-04-16' };

describe('the batch a succession sowing puts in', () => {
  it('is a second planting of the same crop in the same container', () => {
    const batch = batchSownBySuccession(bedSownOn('2027-04-05'), radish(), CARD);

    expect(batch?.crop_slug).toBe('radish');
    expect(batch?.container_id).toBe('bed');
    expect(batch?.status).toBe('active');
    expect(batch?.source).toBe('seed');
  });

  it('carries the row it follows on behind, because no record can say how many', () => {
    // A curated record cannot say how many plants a gardener sowed. The card
    // asks for one short row behind the row already growing, so the row that is
    // already there is the only honest measure of the one going in beside it.
    const batch = batchSownBySuccession(bedSownOn('2027-04-05'), radish(), CARD);

    expect(batch?.quantity).toBe(40);
    expect(batch?.cultivar).toBe('Cherry Belle');
  });

  it('is dated from the day the gardener says the seed went in, not the day it fell due', () => {
    const batch = batchSownBySuccession(bedSownOn('2027-04-05'), radish(), CARD);

    expect(batch?.started_on).toBe('2027-04-16');
    expect(batch?.stage_entered_on).toBe('2027-04-16');
  });

  it('stands on the stage the crop record says a completed sowing enters', () => {
    const stated = radish().stages.find(
      (stage) =>
        stage.entry_condition.kind === 'task_completed' &&
        stage.entry_condition.family === 'sow.direct',
    );

    const batch = batchSownBySuccession(bedSownOn('2027-04-05'), radish(), CARD);

    expect(stated).toBeDefined();
    expect(batch?.current_stage_key).toBe(stated?.stage_key);
  });

  it('is in the bed rather than under cover, because the rule fires nowhere else', () => {
    const batch = batchSownBySuccession(bedSownOn('2027-04-05'), radish(), CARD);

    expect(batch?.raised_under_cover).toBe(false);
    expect(batch?.hardening_off_days_done).toBe(0);
  });

  it('is named after the card that sowed it, so reading the answer twice sows one', () => {
    const bed = bedSownOn('2027-04-05');
    const once = spaceAfterSuccessionSowing(bed, radish(), CARD);
    const twice = spaceAfterSuccessionSowing(once, radish(), CARD);

    expect(once.plantings.map((one) => one.id)).toStrictEqual([
      'planting-radish',
      batchPlantingId('space-bed', 'radish', '2027-04-15'),
    ]);
    expect(twice).toBe(once);
  });

  it('sows nothing where the planting the card spoke for is gone', () => {
    const bed = bedSownOn('2027-04-05');

    const gone = { ...CARD, afterPlantingId: 'planting-nobody-has' };

    expect(batchSownBySuccession(bed, radish(), gone)).toBeNull();
    expect(spaceAfterSuccessionSowing(bed, radish(), gone)).toBe(bed);
  });

  it('sows nothing where the record names no sowing stage at all', () => {
    const silent: CropRecord = { ...radish(), stages: [] };

    expect(batchSownBySuccession(bedSownOn('2027-04-05'), silent, CARD)).toBeNull();
  });

  it('moves the anchor the chain is counted from', () => {
    // The whole point of writing it. The chain reads `started_on` off the
    // plantings, so a batch that is never written leaves the anchor on the first
    // sowing and the card's own figure climbs all summer.
    const grown = spaceAfterSuccessionSowing(bedSownOn('2027-04-05'), radish(), CARD);

    expect(grown.plantings.map((one) => one.started_on)).toStrictEqual([
      '2027-04-05',
      '2027-04-16',
    ]);
  });
});
