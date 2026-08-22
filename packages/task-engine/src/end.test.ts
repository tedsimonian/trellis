import { describe, expect, it } from 'vitest';

import type { ClimateCell, GardenSpace, GreenhouseProfile, Planting } from '@trellis/domain';

import { generateCandidates } from './generate.js';
import {
  KILLED_BY_THE_FIRST_AUTUMN_FROST,
  harvestTakesTheWholePlant,
  plantingAfterAutumn,
  plantingAfterHarvest,
  settledSpace,
} from './end.js';
import {
  APRIL_DATES,
  MINNEAPOLIS,
  contextAt,
  forecastFrom,
  planting,
  realCrops,
} from './fixtures.test-helper.js';

/**
 * A planting can end, which is what walkthrough 5 measured the absence of.
 *
 * Three authors and one closed vocabulary between them. The crop record ends the
 * plants that one picking takes, the gardener ends the ones picked again and
 * again, and the first autumn frost ends a tender one. Every case below is
 * against a real curated record rather than an invented one, so a re-curated
 * catalogue moves the tests with it.
 */

/**
 * The day the median first autumn frost falls on in Minneapolis in 2027.
 *
 * Day 287 of the fixture cell, stated as the date it works out to so a reader
 * can check the arithmetic without running it. It is the same day
 * `replaySeason` walks its plan to and the same day the season sheet counts its
 * weeks to; see `endOfTheGrowingSeason`.
 */
const FIRST_AUTUMN_FROST = '2027-10-14';

/** The day before it, which is a plant's last standing day. */
const THE_DAY_BEFORE = '2027-10-13';

/**
 * Flagstaff, whose derived frost dates the terrain guard pulls in at both ends.
 *
 * The same shape as the Minneapolis fixture and stated inline for the same
 * reason: a test claiming the guard moves an ending should fail loudly if the
 * guard stops moving it rather than quietly following a new number. The band
 * here is the derived one already shifted 34 days earlier, which is what every
 * caller in the product plans against; see `packages/climate/frost-confidence`.
 */
const FLAGSTAFF_GUARDED: ClimateCell = {
  ...MINNEAPOLIS,
  cell_key: '35.14,-111.67',
  latitude: 35.14,
  longitude: -111.67,
  // 253 is 10 September, which is 34 days earlier than Minneapolis's 287.
  first_autumn_frost: { p10_day_of_year: 234, p50_day_of_year: 253, p90_day_of_year: 265 },
  source_note: 'Inline test fixture standing for the guarded Flagstaff cell.',
};

/** An unheated house, which is the fixture garden's and gets no frost offset at all. */
const UNHEATED: GreenhouseProfile = {
  structure: 'freestanding_polycarbonate',
  heating: 'none',
  heater_set_point_c: undefined,
  ventilation: 'manual_vents_only',
  shading: 'none',
  thermometer: 'min_max_thermometer',
  glazing_layers: 1,
  floor_area_m2: 6,
};

/** The same house with a heater in it, which is the gardener's own answer to a frost. */
const HEATED: GreenhouseProfile = {
  ...UNHEATED,
  heating: 'thermostatic_heater',
  heater_set_point_c: 10,
};

/** A radish standing at its harvest stage, which is where walkthrough 5 found one. */
function radishReadyToPull(): Planting {
  return planting({
    id: 'radish-1',
    crop_slug: 'radish',
    status: 'active',
    current_stage_key: 'harvest',
    stage_entered_on: '2027-05-17',
    started_on: '2027-04-15',
  });
}

/**
 * A cherry tomato being picked, which is the crop that must not end at one
 * picking.
 *
 * Standing on the record's own `harvest` stage, which is the stage that carries
 * the `harvest` action and therefore the stage the gardener is taking fruit
 * from. `fruiting` is the stage before it and carries no harvest action at all.
 */
function tomatoBeingPicked(): Planting {
  return planting({
    id: 'tomato-1',
    crop_slug: 'cherry-tomato',
    status: 'active',
    current_stage_key: 'harvest',
    stage_entered_on: '2027-07-20',
    started_on: '2027-04-15',
    raised_under_cover: false,
  });
}

/** The space a case stands in, built from the outdoor fixture so only the cover differs. */
async function spaceHolding(
  plantings: readonly Planting[],
  overrides: Partial<GardenSpace> = {},
): Promise<GardenSpace> {
  const context = await contextAt(APRIL_DATES[0]!, plantings);
  return { ...context.space, ...overrides };
}

describe('what the crop record already says about a harvest', () => {
  it('reads one picking off the record and never off a list of crops', async () => {
    const crops = await realCrops();

    // Every curated record, sorted by what its own `harvest_method` says. The
    // claim is that the reading is the catalogue's rather than this test's, so
    // a crop added to `data/crops` lands in one of these two lists by itself.
    const once = [...crops.values()].filter((crop) => harvestTakesTheWholePlant(crop));
    const again = [...crops.values()].filter((crop) => !harvestTakesTheWholePlant(crop));

    expect(new Set(once.map((crop) => crop.harvest.harvest_method))).toStrictEqual(
      new Set(['single_cut', 'lift_whole']),
    );
    expect(new Set(again.map((crop) => crop.harvest.harvest_method))).toStrictEqual(
      new Set(['cut_and_come_again', 'successive_pick']),
    );
    expect(harvestTakesTheWholePlant(crops.get('radish')!)).toBe(true);
    expect(harvestTakesTheWholePlant(crops.get('cherry-tomato')!)).toBe(false);
  });
});

describe('a harvest the gardener answered Done', () => {
  it('ends a radish at the first picking, with nobody asked', async () => {
    const crops = await realCrops();

    const after = plantingAfterHarvest(crops.get('radish')!, radishReadyToPull(), 'the_usual');

    // `lift_whole` on the record: "the whole plant is pulled and the planting
    // ends". This is the seventeen cards over 87 days that walkthrough 5
    // measured, reduced to one.
    expect(after.status).toBe('harvested');
  });

  it('leaves a cherry tomato picking, because the record says it is picked again', async () => {
    const crops = await realCrops();

    const after = plantingAfterHarvest(
      crops.get('cherry-tomato')!,
      tomatoBeingPicked(),
      'the_usual',
    );

    expect(after.status).toBe('active');
  });

  it('ends a cherry tomato when the gardener says that was the last of it', async () => {
    const crops = await realCrops();

    const after = plantingAfterHarvest(
      crops.get('cherry-tomato')!,
      tomatoBeingPicked(),
      'that_was_the_last_of_it',
    );

    expect(after.status).toBe('harvested');
  });

  it('leaves the stage exactly where it was, because the plant really stood there', async () => {
    const crops = await realCrops();
    const before = radishReadyToPull();

    const after = plantingAfterHarvest(crops.get('radish')!, before, 'the_usual');

    expect(after.current_stage_key).toBe(before.current_stage_key);
    expect(after.stage_entered_on).toBe(before.stage_entered_on);
  });

  it('ends a plant once, however many times the answer log is replayed', async () => {
    const crops = await realCrops();
    const radish = crops.get('radish')!;

    const once = plantingAfterHarvest(radish, radishReadyToPull(), 'the_usual');
    const twice = plantingAfterHarvest(radish, once, 'that_was_the_last_of_it');

    // The same object back on the second pass, which is the whole of the
    // idempotence: a stale list worked out from an earlier render ends nothing
    // again, and a whole log replays without moving anything twice.
    expect(twice).toBe(once);
  });

  it('does nothing to a plant that is not in the ground', async () => {
    const crops = await realCrops();
    const chosen = planting({ id: 'radish-2', crop_slug: 'radish' });

    expect(plantingAfterHarvest(crops.get('radish')!, chosen, 'that_was_the_last_of_it')).toBe(
      chosen,
    );
  });
});

describe('the first autumn frost', () => {
  it('ends a tender crop that has been picking all season, as harvested', async () => {
    const crops = await realCrops();
    const space = await spaceHolding([tomatoBeingPicked()]);

    const after = plantingAfterAutumn(
      space,
      crops.get('cherry-tomato')!,
      tomatoBeingPicked(),
      MINNEAPOLIS,
      FIRST_AUTUMN_FROST,
    );

    // `harvested` and not `failed`, because the plant reached the stage its own
    // record marks with the `harvest` action: a season of picking is finished
    // and taken, which is what the catalogue calls that value.
    expect(after.status).toBe('harvested');
  });

  it('leaves it standing the day before', async () => {
    const crops = await realCrops();
    const space = await spaceHolding([tomatoBeingPicked()]);
    const before = tomatoBeingPicked();

    expect(
      plantingAfterAutumn(space, crops.get('cherry-tomato')!, before, MINNEAPOLIS, THE_DAY_BEFORE),
    ).toBe(before);
  });

  it('calls a tender crop that never produced failed', async () => {
    const crops = await realCrops();
    const seedling = planting({
      id: 'basil-1',
      crop_slug: 'basil',
      status: 'active',
      current_stage_key: 'seedling',
      stage_entered_on: '2027-06-01',
      started_on: '2027-05-01',
      raised_under_cover: false,
    });
    const space = await spaceHolding([seedling]);

    const after = plantingAfterAutumn(
      space,
      crops.get('basil')!,
      seedling,
      MINNEAPOLIS,
      FIRST_AUTUMN_FROST,
    );

    // The catalogue's own words for that value: "died or never produced".
    expect(after.status).toBe('failed');
  });

  it('leaves a hardy crop alone, because a hardy crop survives a frost', async () => {
    const crops = await realCrops();
    const radish = radishReadyToPull();
    const space = await spaceHolding([radish]);

    // Radish is `hardy`: "survives light to moderate frost undamaged".
    expect(
      plantingAfterAutumn(space, crops.get('radish')!, radish, MINNEAPOLIS, FIRST_AUTUMN_FROST),
    ).toBe(radish);
  });

  it('reaches a plant in an unheated house, which sits close to outside by dawn', async () => {
    const crops = await realCrops();
    const tomato = tomatoBeingPicked();
    const house = await spaceHolding([tomato], {
      exposure: 'greenhouse',
      placement: 'greenhouse_interior',
      greenhouse: UNHEATED,
    });

    const after = plantingAfterAutumn(
      house,
      crops.get('cherry-tomato')!,
      tomato,
      MINNEAPOLIS,
      FIRST_AUTUMN_FROST,
    );

    expect(after.status).toBe('harvested');
  });

  it('leaves a plant in a heated house standing, because the heater is the answer', async () => {
    const crops = await realCrops();
    const tomato = tomatoBeingPicked();
    const house = await spaceHolding([tomato], {
      exposure: 'greenhouse',
      placement: 'greenhouse_interior',
      greenhouse: HEATED,
    });

    expect(
      plantingAfterAutumn(
        house,
        crops.get('cherry-tomato')!,
        tomato,
        MINNEAPOLIS,
        FIRST_AUTUMN_FROST,
      ),
    ).toBe(tomato);
  });

  it('ends a mountain garden 34 days sooner, because the guard already moved the cell', async () => {
    const crops = await realCrops();
    const tomato = tomatoBeingPicked();
    const space = await spaceHolding([tomato]);

    // 10 September, which is Flagstaff's guarded median. The same plant in
    // Minneapolis is still standing on that day.
    const mountain = plantingAfterAutumn(
      space,
      crops.get('cherry-tomato')!,
      tomato,
      FLAGSTAFF_GUARDED,
      '2027-09-10',
    );
    const lowland = plantingAfterAutumn(
      space,
      crops.get('cherry-tomato')!,
      tomato,
      MINNEAPOLIS,
      '2027-09-10',
    );

    expect(mountain.status).toBe('harvested');
    expect(lowland).toBe(tomato);
  });
});

/**
 * A basil standing at its harvest stage, which is the plant the year bug raised.
 *
 * `very_tender`, so the first autumn frost is the end of it, and started in the
 * season the frost dates below belong to.
 */
function basilBeingPicked(): Planting {
  return planting({
    id: 'basil-1',
    crop_slug: 'basil',
    status: 'active',
    current_stage_key: 'harvest',
    stage_entered_on: '2027-07-01',
    started_on: '2027-05-01',
    raised_under_cover: false,
  });
}

/**
 * Every day one plant is asked about, walking across a new year.
 *
 * The two days either side of the ending, the last day of that calendar year and
 * the first day of the next, the spring a gardener comes back in, and the day
 * before the following autumn's frost. The middle four are the whole of what was
 * broken: the ending was recomputed from the year of the day being asked about,
 * so 1 January started a season the plant was never in.
 */
const ACROSS_THE_NEW_YEAR: readonly string[] = [
  THE_DAY_BEFORE,
  FIRST_AUTUMN_FROST,
  '2027-12-31',
  '2028-01-01',
  '2028-06-15',
  '2028-10-12',
];

describe('a plant the frost ended, asked about in a later year', () => {
  it('stays ended on every day after its own season stopped', async () => {
    const crops = await realCrops();
    const basil = basilBeingPicked();
    const space = await spaceHolding([basil]);

    const walked = ACROSS_THE_NEW_YEAR.map(
      (on) => plantingAfterAutumn(space, crops.get('basil')!, basil, MINNEAPOLIS, on).status,
    );

    // Standing on the day before, and over from the frost onwards. Nothing in
    // that run is `active` again, which is what a plant coming back to life on
    // 1 January looked like.
    expect(walked).toStrictEqual([
      'active',
      'harvested',
      'harvested',
      'harvested',
      'harvested',
      'harvested',
    ]);
  });

  it('reads the year off the plant and not off the day it is asked about', async () => {
    const crops = await realCrops();
    // Started a year later, so the same June morning falls before its own first
    // autumn frost rather than after it. One planting is over and the other is
    // standing, on one day, which is the whole of the rule.
    const thisSeason = basilBeingPicked();
    const nextSeason = planting({
      ...basilBeingPicked(),
      id: 'basil-2',
      stage_entered_on: '2028-07-01',
      started_on: '2028-05-01',
    });
    const space = await spaceHolding([thisSeason, nextSeason]);
    const record = crops.get('basil')!;

    expect(plantingAfterAutumn(space, record, thisSeason, MINNEAPOLIS, '2028-06-15').status).toBe(
      'harvested',
    );
    expect(plantingAfterAutumn(space, record, nextSeason, MINNEAPOLIS, '2028-06-15')).toBe(
      nextSeason,
    );
  });

  it('falls back to the day the plant last moved, where nothing says when it started', async () => {
    const crops = await realCrops();
    const unsaid = planting({ ...basilBeingPicked(), started_on: undefined });
    const space = await spaceHolding([unsaid]);

    // `stage_entered_on` is 1 July 2027, so the season is still 2027 and the
    // plant is still over on a morning in the following June.
    expect(
      plantingAfterAutumn(space, crops.get('basil')!, unsaid, MINNEAPOLIS, '2028-06-15').status,
    ).toBe('harvested');
  });

  it('leaves the garden settled the same way, through the composition the app calls', async () => {
    const crops = await realCrops();
    const space = await spaceHolding([basilBeingPicked()]);

    // `settledSpace` is what `withGrowth` in the app runs on every device day,
    // and it recomputes the ending from scratch rather than storing it, which is
    // why the year bug was met every morning of the spring rather than once.
    const settled = settledSpace(space, crops, MINNEAPOLIS, '2028-06-15');

    expect(settled.plantings.map((one) => one.status)).toStrictEqual(['harvested']);
  });
});

describe('a garden the day has settled', () => {
  it('hands the same space back on a day that ended nothing', async () => {
    const crops = await realCrops();
    const space = await spaceHolding([tomatoBeingPicked()]);

    expect(settledSpace(space, crops, MINNEAPOLIS, THE_DAY_BEFORE)).toBe(space);
  });

  it('ends every tender plant in it on the day the season stops', async () => {
    const crops = await realCrops();
    const space = await spaceHolding([tomatoBeingPicked(), radishReadyToPull()]);

    const settled = settledSpace(space, crops, MINNEAPOLIS, FIRST_AUTUMN_FROST);

    expect(settled.plantings.map((one) => one.status)).toStrictEqual(['harvested', 'active']);
  });
});

/** The families one garden is asked for on one day, in generation order. */
async function familiesFor(plantings: readonly Planting[], on: string): Promise<readonly string[]> {
  const context = await contextAt(on, plantings, {
    forecast: forecastFrom([on, '2027-05-21', '2027-05-22']),
  });
  return generateCandidates(context).candidates.map((candidate) => candidate.family);
}

describe('what a finished plant is asked for', () => {
  it('is asked nothing at all, where the crop is sown once', async () => {
    const picking = tomatoBeingPicked();
    const over = { ...picking, status: 'harvested' as const };

    const standing = await familiesFor([picking], '2027-07-25');
    const finished = await familiesFor([over], '2027-07-25');

    // The plant that is still standing is asked for something, so the second
    // assertion is a silence rather than an empty fixture. This is the case the
    // gardener's own answer produces: `successive_pick` and `single_sowing`, so
    // there is no chain behind it and nothing left to say.
    expect(standing.length).toBeGreaterThan(0);
    expect(finished).toStrictEqual([]);
  });

  it('keeps only the succession sowing it anchors, and no job about itself', async () => {
    const still = radishReadyToPull();
    const over = { ...still, status: 'harvested' as const };

    const standing = await familiesFor([still], '2027-05-20');
    const finished = await familiesFor([over], '2027-05-20');

    // Radish is `interval`, so pulling one batch is exactly when the next is
    // due. The chain is counted from the day the anchor went into the ground,
    // which an ending does not change, so `sow.succession` deliberately outlives
    // the plant it names: it speaks for the next batch and names this one only
    // as the date to count from. `season/sown.ts` already refuses to treat it as
    // a sowing of the planting it names, for the same reason.
    expect(standing).toContain('harvest');
    expect(finished).toStrictEqual(['sow.succession']);
  });
});

describe('the premise that a season and a calendar year are one span', () => {
  /**
   * The tripwire for what `seasonYearOf` rests on, over the real records.
   *
   * That reader dates an ending from the planting's own `started_on`, which is
   * only safe while no plant the first autumn frost kills can be started after
   * its own year's frost. Nothing in the code enforces that: `planningDays`
   * walks to the later of the season end and the forecast end, so a plan really
   * can cross 1 January. What enforces it is the catalogue, where the one crop
   * carrying an autumn sowing is `half_hardy` at every stage.
   *
   * So this asks the curated records rather than a fixture, and curating a
   * `tender` or `very_tender` crop with an autumn sowing fails here rather than
   * quietly reopening the year-crossing fault.
   */

  /** The habit that puts a sowing after the frost that ends this crop's year. */
  const SOWN_IN_AUTUMN = 'overwinters_from_autumn_sowing';

  it('is not a crop the first autumn frost kills, on any record that sows in autumn', async () => {
    const crops = await realCrops();
    const autumnSown = [...crops.values()].filter(
      (crop) => crop.sowing.late_sowing_habit === SOWN_IN_AUTUMN,
    );
    // Both readings `frostToleranceAtStage` can take: each stage's own, and the
    // record's, which is what it falls back to for a stage the record has no
    // entry for.
    const killed = autumnSown.filter(
      (crop) =>
        KILLED_BY_THE_FIRST_AUTUMN_FROST.includes(crop.suitability.frost_tolerance) ||
        crop.stages.some((stage) =>
          KILLED_BY_THE_FIRST_AUTUMN_FROST.includes(stage.frost_tolerance_at_stage),
        ),
    );

    // The catalogue really does carry such a crop, so the second assertion is a
    // silence rather than an empty filter over an empty list.
    expect(autumnSown.length).toBeGreaterThan(0);
    expect(killed.map((crop) => crop.slug)).toStrictEqual([]);
  });
});
