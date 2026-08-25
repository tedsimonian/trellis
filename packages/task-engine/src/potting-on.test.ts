import { withJobDone, type Planting } from '@trellis/domain';
import { beforeAll, describe, expect, it } from 'vitest';

import type { CropRecord } from '@trellis/crop-schema/pure';

import { contextAt, planting, realCrops } from './fixtures.test-helper.js';
import { generateCandidates } from './generate.js';
import { validateCandidates } from './validate.js';

/**
 * Potting on, which is the one step of a plant's route the product could not
 * carry at all.
 *
 * `pot_on` has been a declared task family since the catalogue was written, it
 * has been `true` in `MOVES_THE_PLANT_BY_FAMILY`, `apps/app/src/day/copy.ts` has
 * carried a window label and both completion verbs for it, and there was no
 * template anywhere, so the generator could not produce one card. A gardener
 * raising a cherry tomato under cover was told to sow it, asked what it looked
 * like, told to harden it off and told to plant it out, and was never once told
 * to move it out of the seed tray it had outgrown.
 *
 * Two claims matter here and neither can be made against the template alone.
 * The card really is raised for a plant the curated record asks it for, and it
 * really does stop once the gardener answers it, which is the half that was
 * declared wrongly: `REPEAT_BY_FAMILY` said `once_and_already_settled`, and no
 * curated record gates any stage on this family, so nothing would ever have
 * settled it.
 */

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
 * A cherry tomato raised under cover, standing where its record asks for a
 * bigger pot.
 *
 * `seedling` is the stage the record names, and `raised_under_cover` is the
 * gardener's own answer rather than something inferred, which is what this whole
 * branch is about.
 */
function raisedSeedling(overrides: Partial<Planting> = {}): Planting {
  return planting({
    id: 'planting-tomato',
    crop_slug: 'cherry-tomato',
    status: 'active',
    current_stage_key: 'seedling',
    stage_entered_on: '2027-04-10',
    started_on: '2027-03-20',
    raised_under_cover: true,
    ...overrides,
  });
}

/** The potting-on candidates the generator raises for a garden of one plant. */
async function pottingOnFor(item: Planting): Promise<readonly string[]> {
  const context = await contextAt('2027-04-15', [item]);
  return generateCandidates(context)
    .candidates.filter((candidate) => candidate.family === 'pot_on')
    .map((candidate) => candidate.template_id);
}

describe('the card exists at all', () => {
  it('raises one for a plant whose stage asks for it', async () => {
    expect(await pottingOnFor(raisedSeedling())).toEqual(['pot_on.into_a_bigger_pot']);
  });

  it('is released rather than held back', async () => {
    const context = await contextAt('2027-04-15', [raisedSeedling()]);
    const outcome = validateCandidates(context, generateCandidates(context).candidates, []);
    expect(outcome.validated.map((candidate) => candidate.family)).toContain('pot_on');
  });

  it('names the container the plant is standing in now', async () => {
    const context = await contextAt('2027-04-15', [raisedSeedling()]);
    const card = generateCandidates(context).candidates.find(
      (candidate) => candidate.family === 'pot_on',
    );
    expect(card?.slot_values['container_label']).toBe('test bed');
    expect(card?.slot_values['plant_name']).toBe('cherry tomato');
  });

  it('cites the stage actions it read and no figure it did not', async () => {
    const context = await contextAt('2027-04-15', [raisedSeedling()]);
    const card = generateCandidates(context).candidates.find(
      (candidate) => candidate.family === 'pot_on',
    );
    // No container size is stated on the card, so none is cited: the only
    // container figure a record publishes is the final one the crop is grown to
    // harvest in, and the pot a seedling steps through is curated nowhere.
    expect(card?.justification.crop_fields).toEqual(['stages.actions']);
  });
});

describe('which plants it is offered to', () => {
  it('is offered to no plant whose record never asks for it', async () => {
    // Radish is direct sown, has no tray in its life, and names no stage action
    // for this.
    const radish = record('radish');
    expect(radish.stages.some((stage) => stage.actions.includes('pot_on'))).toBe(false);
    expect(
      await pottingOnFor(
        planting({
          id: 'planting-radish',
          crop_slug: 'radish',
          status: 'active',
          current_stage_key: 'seedling',
          raised_under_cover: false,
        }),
      ),
    ).toEqual([]);
  });

  it('is offered to no plant sown where it will grow, however its record reads', async () => {
    // Basil names both routes and carries the action on its `seedling` stage, so
    // the stage gate alone would tell a gardener to lift a bed of basil into a
    // pot. `wasRaisedUnderCover` is the second gate and this is what it is for.
    const basil = record('basil');
    expect(
      basil.stages.some(
        (stage) => stage.stage_key === 'seedling' && stage.actions.includes('pot_on'),
      ),
    ).toBe(true);
    const sownInTheBed = planting({
      id: 'planting-basil',
      crop_slug: 'basil',
      status: 'active',
      current_stage_key: 'seedling',
      raised_under_cover: false,
    });
    expect(await pottingOnFor(sownInTheBed)).toEqual([]);
    const raisedInATray = { ...sownInTheBed, raised_under_cover: true };
    expect(await pottingOnFor(raisedInATray)).toEqual(['pot_on.into_a_bigger_pot']);
  });

  it('is offered to no plant that is only a choice on a list', async () => {
    expect(await pottingOnFor(raisedSeedling({ status: 'planned' }))).toEqual([]);
  });
});

describe('it stops once the gardener has answered it', () => {
  it('is withheld from a plant that has already been potted on', async () => {
    const done = withJobDone(raisedSeedling(), 'pot_on.into_a_bigger_pot', '2027-04-14');
    const context = await contextAt('2027-04-15', [done]);
    const outcome = validateCandidates(context, generateCandidates(context).candidates, []);
    expect(outcome.validated.map((candidate) => candidate.family)).not.toContain('pot_on');
    const judged = outcome.judged.find((each) => each.candidate.family === 'pot_on');
    expect(judged?.status).toBe('rejected');
    expect(judged?.reason).toContain('already');
  });

  it('would have come back every morning of the stage without that answer', async () => {
    // The measurement behind the `REPEAT_BY_FAMILY` correction. Cherry tomato's
    // `seedling` stage runs 21 to 35 days by its own record, and the card is
    // raised on every one of them until something settles it.
    const stage = record('cherry-tomato').stages.find((each) => each.stage_key === 'seedling');
    expect(stage?.typical_duration_days?.min).toBeGreaterThan(14);
    const mornings = ['2027-04-15', '2027-04-16', '2027-04-17'];
    for (const morning of mornings) {
      const context = await contextAt(morning, [raisedSeedling()]);
      const outcome = validateCandidates(context, generateCandidates(context).candidates, []);
      expect(
        outcome.validated.map((candidate) => candidate.family),
        morning,
      ).toContain('pot_on');
    }
  });
});
