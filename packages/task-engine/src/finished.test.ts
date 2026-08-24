import type { CropRecord } from '@trellis/crop-schema/pure';
import type { GardenSpace, Lifecycle, Planting } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { plantingAfterAutumn, plantingAfterHarvest, settledSpace } from './end.js';
import {
  EMPTY_HANDED_PICKINGS_BEFORE_ASKING,
  askIfFinished,
  carriesOverBetweenSeasons,
  plantingAfterPickings,
  plantingAfterFinished,
  plantingAfterMorePickingToCome,
  pickingPeriodEndsOn,
} from './finished.js';
import { generateCandidates } from './generate.js';
import {
  APRIL_DATES,
  MINNEAPOLIS,
  contextAt,
  forecastFrom,
  planting,
  realCrops,
} from './fixtures.test-helper.js';

/**
 * Four crops, four endings, and only two of them are ever asked about.
 *
 * `voice-is-it-finished.html` and the captain's decision of 24 August 2026.
 * `end.test.ts` beside this walks the two the product settles for itself; this
 * walks the two it cannot, and the reproduction the whole decision came out of.
 *
 * Every case is against a real curated record except the perennial, which the
 * catalogue does not hold one of yet and which is therefore built by moving one
 * field on a real one. That is stated where it is done: a made-up record proves
 * the engine agrees with the test author and nothing else, so the fixture moves
 * the one field the rule reads and leaves the other two hundred alone.
 */

/** The day the median first autumn frost falls on in Minneapolis in 2027. */
const FIRST_AUTUMN_FROST = '2027-10-14';

/** A week of the following April, which is where the reproduction was measured. */
const APRIL_2028: readonly string[] = [
  '2028-04-15',
  '2028-04-16',
  '2028-04-17',
  '2028-04-18',
  '2028-04-19',
  '2028-04-20',
  '2028-04-21',
];

/** The first of them, which every reproduction below is asked on. */
const A_YEAR_LATER = APRIL_2028[0]!;

/**
 * One of the two radish sowings the captain's decision was measured on.
 *
 * Sown in April 2027 and standing at its harvest stage, which is where a radish
 * nobody pulled stands for ever: `lift_whole` means its ending is an answer, and
 * `hardy` at every stage means the autumn frost never reaches it.
 */
function radishNobodyPulled(overrides: Partial<Planting> = {}): Planting {
  return planting({
    id: 'radish-2027',
    crop_slug: 'radish',
    status: 'active',
    current_stage_key: 'harvest',
    stage_entered_on: '2027-05-17',
    started_on: '2027-04-15',
    raised_under_cover: false,
    ...overrides,
  });
}

/** A bush bean standing at its picking stage, which is a crop picked again and again. */
function beanBeingPicked(overrides: Partial<Planting> = {}): Planting {
  return planting({
    id: 'bean-1',
    crop_slug: 'bush-bean',
    status: 'active',
    current_stage_key: 'harvest',
    stage_entered_on: '2027-07-20',
    started_on: '2027-05-20',
    raised_under_cover: false,
    ...overrides,
  });
}

/** The space a case stands in, on the day it is asked about. */
async function spaceHolding(plantings: readonly Planting[]): Promise<GardenSpace> {
  const context = await contextAt(APRIL_DATES[0]!, plantings);
  return context.space;
}

/** Every candidate the day would hand the gardener about one plant. */
async function cardsFor(
  plantings: readonly Planting[],
  on: string,
  dates: readonly string[],
): Promise<readonly string[]> {
  const context = await contextAt(on, plantings, { forecast: forecastFrom(dates) });
  const pass = generateCandidates(context);
  return pass.candidates.map((candidate) => candidate.template_id).sort();
}

/**
 * A curated record with one field moved, for a kind of crop the catalogue does
 * not hold yet.
 *
 * The bush bean, because it is the one record that publishes both a picking
 * method that repeats and a picking period at usable confidence, so a perennial
 * built from it fires both triggers and both have to be refused for the right
 * reason rather than for want of data.
 */
function asLifecycle(crop: CropRecord, lifecycle: Lifecycle): CropRecord {
  return { ...crop, lifecycle };
}

describe('the reproduction the decision came out of', () => {
  it('leaves a 2027 radish standing and carding in April 2028 with nothing able to end it', async () => {
    const before = radishNobodyPulled();
    const crops = await realCrops();
    const space = await spaceHolding([before]);

    // Neither of the two endings the product settles for itself reaches it. One
    // picking would end it and nobody answered one; the frost ends a tender crop
    // and a radish is hardy at every stage.
    const settled = settledSpace(space, crops, MINNEAPOLIS, A_YEAR_LATER);
    expect(settled.plantings[0]?.status).toBe('active');
    expect(
      plantingAfterAutumn(space, crops.get('radish')!, before, MINNEAPOLIS, A_YEAR_LATER).status,
    ).toBe('active');

    // And a year after it was sown it is still being handed work.
    expect((await cardsFor([before], A_YEAR_LATER, APRIL_2028)).length).toBeGreaterThan(0);
  });

  it('asks the gardener once they have been out for it three times with nothing to pick', async () => {
    const plant = plantingAfterPickings(radishNobodyPulled(), EMPTY_HANDED_PICKINGS_BEFORE_ASKING);

    expect(await cardsFor([plant], A_YEAR_LATER, APRIL_2028)).toContain(
      'end_of_life.is_it_finished.nothing_to_pick',
    );
  });

  it('ends the plant on the answer, and every card it was generating stops', async () => {
    const crops = await realCrops();
    const plant = plantingAfterPickings(radishNobodyPulled(), EMPTY_HANDED_PICKINGS_BEFORE_ASKING);

    const finished = plantingAfterFinished(crops.get('radish')!, plant);

    // `harvested` rather than `removed`: saying a crop is finished is not saying
    // to take it out, and the confirmation screen is where that second question
    // is asked.
    expect(finished.status).toBe('harvested');

    // Every card the plant's own life was generating stops. The one that
    // remains is not one of them: a succession sowing is a job about the crop in
    // the bed rather than about this plant, anchored on the day the last batch
    // went in, and sowing the next batch is exactly what a gardener does once a
    // row of radish is finished.
    const before = await cardsFor([radishNobodyPulled()], A_YEAR_LATER, APRIL_2028);
    expect(before).toContain('harvest.pick');
    expect(await cardsFor([finished], A_YEAR_LATER, APRIL_2028)).toStrictEqual([
      'sow.succession.next_batch',
    ]);

    // And the day cannot put it back: the ending is recomputed from the garden
    // on every device day, so a status that did not survive that walk would be a
    // plant that stood up again the next morning.
    const space = await spaceHolding([finished]);
    expect(settledSpace(space, crops, MINNEAPOLIS, A_YEAR_LATER).plantings[0]?.status).toBe(
      'harvested',
    );
  });
});

describe('case one: a crop that gives one picking', () => {
  it('is ended by the picking, with nobody asked', async () => {
    const crops = await realCrops();

    const after = plantingAfterHarvest(crops.get('radish')!, radishNobodyPulled(), 'the_usual');

    expect(after.status).toBe('harvested');
    // And the question is never asked of a plant that has ended, however many
    // empty-handed trips are recorded against it.
    expect(
      askIfFinished(crops.get('radish')!, { ...after, empty_handed_pickings: 9 }, A_YEAR_LATER),
    ).toBeNull();
  });
});

describe('case two: a tender crop still standing at the first autumn frost', () => {
  it('is ended by the frost, with nobody asked', async () => {
    const crops = await realCrops();
    const tomato = planting({
      id: 'tomato-1',
      crop_slug: 'cherry-tomato',
      status: 'active',
      current_stage_key: 'harvest',
      stage_entered_on: '2027-07-20',
      started_on: '2027-04-15',
      raised_under_cover: false,
    });
    const space = await spaceHolding([tomato]);

    const after = plantingAfterAutumn(
      space,
      crops.get('cherry-tomato')!,
      tomato,
      MINNEAPOLIS,
      FIRST_AUTUMN_FROST,
    );

    expect(after.status).toBe('harvested');
    expect(askIfFinished(crops.get('cherry-tomato')!, after, FIRST_AUTUMN_FROST)).toBeNull();
  });
});

describe('case three: a crop picked again and again through one season', () => {
  it('asks when the published picking period has run out', async () => {
    const crops = await realCrops();
    const bean = beanBeingPicked();

    // The record publishes 14 to 21 days at high confidence, and the far end is
    // what the period runs to: 21 days after 20 July is 10 August.
    expect(pickingPeriodEndsOn(crops.get('bush-bean')!, bean)).toBe('2027-08-10');
    expect(askIfFinished(crops.get('bush-bean')!, bean, '2027-08-09')).toBeNull();
    expect(askIfFinished(crops.get('bush-bean')!, bean, '2027-08-10')).toStrictEqual({
      emptyHanded: null,
      pickingRanOutOn: '2027-08-10',
    });
  });

  it('says nothing about a picking period the record does not stand behind', async () => {
    const crops = await realCrops();

    // Thirty-two of the thirty-five records mark the figure low, radish among
    // them, and its own conflict note says no source publishes one. A date
    // derived from it and stated to a gardener is what the confidence gate
    // refuses, so this trigger is simply not available for those crops.
    const citable = [...crops.values()].filter(
      (crop) => pickingPeriodEndsOn(crop, radishNobodyPulled()) !== null,
    );
    expect(citable.map((crop) => crop.slug).sort()).toStrictEqual([
      'bush-bean',
      'pea',
      'sweetcorn',
    ]);
    expect(pickingPeriodEndsOn(crops.get('radish')!, radishNobodyPulled())).toBeNull();
  });

  it('asks at three empty-handed pickings in a row and not at two', async () => {
    const crops = await realCrops();
    const radish = crops.get('radish')!;
    let plant = radishNobodyPulled();

    plant = plantingAfterPickings(plant, 2);
    expect(plant.empty_handed_pickings).toBe(2);
    expect(askIfFinished(radish, plant, A_YEAR_LATER)).toBeNull();

    plant = plantingAfterPickings(plant, EMPTY_HANDED_PICKINGS_BEFORE_ASKING);
    expect(askIfFinished(radish, plant, A_YEAR_LATER)).toStrictEqual({
      emptyHanded: EMPTY_HANDED_PICKINGS_BEFORE_ASKING,
      pickingRanOutOn: null,
    });
  });

  it('counts the run in a row, so a picking that found something ends it', async () => {
    const crops = await realCrops();
    let plant = radishNobodyPulled();

    // Two trips out with nothing, then one that found something, then one more:
    // the log the device folds says one in a row rather than three altogether.
    plant = plantingAfterPickings(plant, 2);
    plant = plantingAfterPickings(plant, 0);
    plant = plantingAfterPickings(plant, 1);

    expect(plant.empty_handed_pickings).toBe(1);
    expect(askIfFinished(crops.get('radish')!, plant, A_YEAR_LATER)).toBeNull();
  });

  it('draws both halves where both fired', async () => {
    const crops = await realCrops();
    const bean = plantingAfterPickings(beanBeingPicked(), EMPTY_HANDED_PICKINGS_BEFORE_ASKING);

    expect(askIfFinished(crops.get('bush-bean')!, bean, '2027-08-10')).toStrictEqual({
      emptyHanded: 3,
      pickingRanOutOn: '2027-08-10',
    });
    expect(await cardsFor([bean], '2027-08-10', ['2027-08-10'])).toContain(
      'end_of_life.is_it_finished',
    );
  });

  it('stops asking off the calendar once the gardener has said there is more to come', async () => {
    const crops = await realCrops();
    const bean = plantingAfterMorePickingToCome(beanBeingPicked(), '2027-08-10');

    expect(bean.still_picking_said_on).toBe('2027-08-10');
    expect(askIfFinished(crops.get('bush-bean')!, bean, '2027-08-20')).toBeNull();

    // The empty-handed run can still ask, and it starts again from nought: the
    // three trips that produced the question have been answered.
    const after = plantingAfterPickings(bean, EMPTY_HANDED_PICKINGS_BEFORE_ASKING);
    expect(askIfFinished(crops.get('bush-bean')!, after, '2027-08-20')).toStrictEqual({
      emptyHanded: 3,
      pickingRanOutOn: null,
    });
  });

  it('never asks about a plant that never reached its picking stage', async () => {
    const crops = await realCrops();
    const seedling = radishNobodyPulled({
      current_stage_key: 'seedling',
      empty_handed_pickings: 9,
    });

    expect(askIfFinished(crops.get('radish')!, seedling, A_YEAR_LATER)).toBeNull();
  });
});

describe('case four: a crop picked across more than one season', () => {
  it('reads which crops carry over off the record rather than off a list of names', async () => {
    const crops = await realCrops();

    // Nothing in the curated catalogue comes back across seasons today, which is
    // why the spring question the card draws is dormant and nothing here builds
    // it. The claim is that the reading is the catalogue's.
    expect([...crops.values()].filter((crop) => carriesOverBetweenSeasons(crop))).toStrictEqual([]);
    // Eight of the thirty-five are biennial and none of them carries over, which
    // is the row that reads as though it should: the crop is the year-one root
    // or leaf, taken in the season it was sown.
    expect(
      [...crops.values()].filter((crop) => crop.lifecycle === 'biennial').map((crop) => crop.slug)
        .length,
    ).toBe(8);
    expect(
      carriesOverBetweenSeasons(asLifecycle(crops.get('bush-bean')!, 'herbaceous_perennial')),
    ).toBe(true);
    // The row that reads the other way round from its name: the catalogue says
    // the engine must still run the annual calendar for it in a cold zone.
    expect(
      carriesOverBetweenSeasons(asLifecycle(crops.get('bush-bean')!, 'tender_perennial')),
    ).toBe(false);
  });

  it('survives the first autumn frost and the season boundary after it, untouched', async () => {
    const crops = await realCrops();
    // Tender at every stage as well as perennial, so the only thing standing
    // between it and the frost ending is the lifecycle.
    const rhubarb = asLifecycle(crops.get('cherry-tomato')!, 'herbaceous_perennial');
    const plant = planting({
      id: 'perennial-1',
      crop_slug: 'cherry-tomato',
      status: 'active',
      current_stage_key: 'harvest',
      stage_entered_on: '2027-07-20',
      started_on: '2027-04-15',
      raised_under_cover: false,
    });
    const space = await spaceHolding([plant]);
    const carriesOver = new Map([['cherry-tomato', rhubarb]]);

    expect(plantingAfterAutumn(space, rhubarb, plant, MINNEAPOLIS, FIRST_AUTUMN_FROST).status).toBe(
      'active',
    );
    expect(settledSpace(space, carriesOver, MINNEAPOLIS, A_YEAR_LATER).plantings[0]?.status).toBe(
      'active',
    );
  });

  it('is never asked whether it is finished, however both triggers stand', async () => {
    const crops = await realCrops();
    const perennial = asLifecycle(crops.get('bush-bean')!, 'herbaceous_perennial');
    const plant = plantingAfterPickings(beanBeingPicked(), EMPTY_HANDED_PICKINGS_BEFORE_ASKING + 2);

    // Both halves of the evidence are there and the answer is still no: a crop
    // that comes back is asked whether it came back, in the spring, and that
    // question is drawn and dormant until the catalogue holds one.
    expect(pickingPeriodEndsOn(perennial, plant)).toBe('2027-08-10');
    expect(askIfFinished(perennial, plant, '2027-08-20')).toBeNull();
  });
});
