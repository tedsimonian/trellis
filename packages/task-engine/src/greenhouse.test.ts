import { describe, expect, it } from 'vitest';
import type {
  FrostAnsweredDay,
  GardenSpace,
  GreenhouseProfile,
  GreenhouseReading,
  Planting,
} from '@trellis/domain';

import { generateCandidates } from './generate.js';
import { APRIL_DATES, contextAt, forecastFrom, planting } from './fixtures.test-helper.js';
import type { GenerationContext } from './context.js';

/**
 * The three greenhouse families and the frost rule that changes shape inside a
 * structure.
 *
 * Every case here is about what the engine may say from outdoor numbers alone.
 * The companion test over the template catalogue,
 * `greenhouse-phrasing.test.ts`, checks the other half: that the sentences
 * wired to these rules do not claim more than the rules concluded.
 */

/** The date every case runs at, which is the first day of the April fixture week. */
const TODAY = APRIL_DATES[0]!;

/**
 * The ventilation trigger the cherry tomato record states at its seedling
 * stage, in degrees Celsius.
 *
 * Read off `data/crops/cherry-tomato.yaml` rather than restated as an
 * expectation, so a corrected record moves these cases with it instead of
 * silently disagreeing with them.
 */
const SEEDLING_CEILING_C = 23.9;

/** An unheated house with a thermometer somebody can read, which is the fixture garden's. */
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

/** A tomato seedling standing in the house, which is what every rule here speaks for. */
function seedling(): Planting {
  return planting({
    id: 'gh1',
    crop_slug: 'cherry-tomato',
    container_id: 'bench',
    status: 'active',
    current_stage_key: 'seedling',
    stage_entered_on: '2027-04-08',
    started_on: '2027-03-15',
    last_watered_on: '2027-04-05',
  });
}

/** A greenhouse space, built from the outdoor fixture space so only the cover differs. */
function greenhouseSpace(
  base: GardenSpace,
  plantings: readonly Planting[],
  profile: GreenhouseProfile,
  readings: readonly GreenhouseReading[] = [],
): GardenSpace {
  return {
    ...base,
    exposure: 'greenhouse',
    placement: 'greenhouse_interior',
    greenhouse: profile,
    greenhouse_readings: [...readings],
    containers: [
      {
        id: 'bench',
        kind: 'pot',
        label: 'pots on the bench',
        depth_cm: 32,
        volume_l: 20,
        growing_medium: 'soilless_potting_mix',
        quantity: 3,
      },
    ],
    plantings: [...plantings],
  };
}

/** A context whose space is a greenhouse, with the forecast a case asks for. */
async function greenhouseAt(
  profile: GreenhouseProfile,
  overrides: {
    readonly readings?: readonly GreenhouseReading[];
    readonly forecast?: GenerationContext['forecast'];
    readonly plantings?: readonly Planting[];
  } = {},
): Promise<GenerationContext> {
  const plantings = overrides.plantings ?? [seedling()];
  const base = await contextAt(TODAY, [...plantings]);
  return {
    ...base,
    space: greenhouseSpace(base.space, plantings, profile, overrides.readings ?? []),
    ...(overrides.forecast === undefined ? {} : { forecast: overrides.forecast }),
  };
}

/** A week whose first day carries the sun and the outdoor high a case needs. */
function weekOpeningWith(overrides: Partial<FrostAnsweredDay>): GenerationContext['forecast'] {
  return forecastFrom(APRIL_DATES, [overrides]);
}

/** Every candidate of one family the pass produced. */
function candidatesOf(context: GenerationContext, family: string): readonly { rule_id: string }[] {
  return generateCandidates(context).candidates.filter((candidate) => candidate.family === family);
}

/** The held reason for one family, or undefined when nothing was held for it. */
function heldReason(context: GenerationContext, family: string): string | undefined {
  return generateCandidates(context).held.find((entry) => entry.family === family)?.reason;
}

describe('opening the greenhouse', () => {
  it('speaks when a bright day carries the outside past the crop ceiling', async () => {
    // The ceiling is 23.9 and a thermometer earns the cautious 5.6 assumed rise,
    // so 19 outside is the first whole degree that reaches it.
    const context = await greenhouseAt(UNHEATED, {
      forecast: weekOpeningWith({ temperature_max_c: 19, sunshine_fraction: 0.9 }),
    });

    const [vent] = candidatesOf(context, 'greenhouse.vent');
    expect(vent?.rule_id).toBe('greenhouse.vent.excursion_likely');
  });

  it('stays quiet on a warm day with no sun in it', async () => {
    const context = await greenhouseAt(UNHEATED, {
      forecast: weekOpeningWith({ temperature_max_c: 24, sunshine_fraction: 0.1 }),
    });

    expect(candidatesOf(context, 'greenhouse.vent')).toHaveLength(0);
    expect(heldReason(context, 'greenhouse.vent')).toContain('not forecast to carry enough sun');
  });

  it('holds and says so when the forecast published no sunshine at all', async () => {
    const context = await greenhouseAt(UNHEATED, {
      forecast: weekOpeningWith({ temperature_max_c: 24, sunshine_fraction: null }),
    });

    expect(candidatesOf(context, 'greenhouse.vent')).toHaveLength(0);
    expect(heldReason(context, 'greenhouse.vent')).toContain('does not say how much sun');
  });

  it('speaks earlier where there is no thermometer to correct it', async () => {
    // The same outdoor high, one degree under what a read house needs. A house
    // with nothing to read takes the other end of the published band, so this
    // day reaches the ceiling for it and not for the other.
    const forecast = weekOpeningWith({ temperature_max_c: 18, sunshine_fraction: 0.9 });
    const read = await greenhouseAt(UNHEATED, { forecast });
    const unread = await greenhouseAt({ ...UNHEATED, thermometer: 'none' }, { forecast });

    expect(candidatesOf(read, 'greenhouse.vent')).toHaveLength(0);
    expect(candidatesOf(unread, 'greenhouse.vent')).toHaveLength(1);
  });

  it('says nothing at all where the vents open themselves', async () => {
    const context = await greenhouseAt(
      { ...UNHEATED, ventilation: 'automatic_vent_openers' },
      { forecast: weekOpeningWith({ temperature_max_c: 30, sunshine_fraction: 0.95 }) },
    );

    expect(candidatesOf(context, 'greenhouse.vent')).toHaveLength(0);
    expect(heldReason(context, 'greenhouse.vent')).toBeUndefined();
  });

  it('reads the day it is standing on, and never tomorrow because today went missing', async () => {
    // A forecast that opens on tomorrow, which is what a day the edge dropped
    // leaves behind: the aggregate gave an incomplete reading for this morning
    // and answered in full for the rest of the week. Tomorrow is bright and hot enough to open the vents
    // and today is not, and the task this rule pushes carries today's window,
    // so taking the first row in the list would ask the gardener to open the
    // house now for a high that arrives after the window has shut.
    const tomorrowOnwards = forecastFrom(APRIL_DATES.slice(1), [
      { temperature_max_c: 30, sunshine_fraction: 0.95 },
    ]);
    const context = await greenhouseAt(UNHEATED, { forecast: tomorrowOnwards });

    expect(candidatesOf(context, 'greenhouse.vent')).toHaveLength(0);
    expect(heldReason(context, 'greenhouse.vent')).toBeUndefined();
  });

  it('raises one task for the house and speaks for the crop that suffers first', async () => {
    const context = await greenhouseAt(UNHEATED, {
      plantings: [seedling(), { ...seedling(), id: 'gh2' }],
      forecast: weekOpeningWith({ temperature_max_c: 19, sunshine_fraction: 0.9 }),
    });

    expect(candidatesOf(context, 'greenhouse.vent')).toHaveLength(1);
  });
});

describe('asking for a reading', () => {
  it('asks when the house has never been read', async () => {
    const context = await greenhouseAt(UNHEATED);
    const [read] = candidatesOf(context, 'greenhouse.read');
    expect(read?.rule_id).toBe('greenhouse.read.min_max');
  });

  it('holds while the last reading is still worth something', async () => {
    const context = await greenhouseAt(UNHEATED, {
      readings: [
        {
          kind: 'air_temp_max',
          value: 27.5,
          observed_at: `${TODAY}T09:00:00-05:00`,
          source: 'user_reported',
        },
      ],
    });

    expect(candidatesOf(context, 'greenhouse.read')).toHaveLength(0);
    expect(heldReason(context, 'greenhouse.read')).toContain('recent enough');
  });

  it('never asks a house with nothing in it to read', async () => {
    const context = await greenhouseAt({ ...UNHEATED, thermometer: 'none' });

    expect(candidatesOf(context, 'greenhouse.read')).toHaveLength(0);
    // Silence rather than a hold. A hold is a record of a job the engine wanted
    // and could not have; there is no job here, and plan section 6.5 refuses to
    // nag about equipment nobody has bought.
    expect(heldReason(context, 'greenhouse.read')).toBeUndefined();
  });
});

describe('frost inside a structure', () => {
  /** A night cold enough to reach the protective band, at the fixture coordinate. */
  const FROSTY = { temperature_min_c: -2, frost_probability: 0.75, frost_band: 'high' } as const;

  it('warns exactly as it would outdoors, and says the glass will not help', async () => {
    const context = await greenhouseAt(UNHEATED, {
      forecast: forecastFrom(APRIL_DATES, [FROSTY]),
    });

    const candidates = generateCandidates(context).candidates.filter(
      (entry) => entry.family === 'frost.protect',
    );
    expect(candidates[0]?.template_id).toBe('frost.protect.cover_greenhouse');
  });

  it('stays quiet only while the gardener s own set point covers the night', async () => {
    const heated: GreenhouseProfile = {
      ...UNHEATED,
      heating: 'thermostatic_heater',
      heater_set_point_c: 10,
    };
    // Cold enough to reach the band and still above the set point, which is the
    // only shape in which a heater is allowed to silence this rule at all.
    const mild = { temperature_min_c: 12, frost_probability: 0.75, frost_band: 'high' } as const;
    const context = await greenhouseAt(heated, { forecast: forecastFrom(APRIL_DATES, [mild]) });

    expect(candidatesOf(context, 'frost.protect')).toHaveLength(0);
    expect(heldReason(context, 'frost.protect')).toContain('heater is set to hold');
  });

  it('warns anyway once the night drops below the set point', async () => {
    const heated: GreenhouseProfile = {
      ...UNHEATED,
      heating: 'frost_free_heater',
      heater_set_point_c: 4,
    };
    const context = await greenhouseAt(heated, { forecast: forecastFrom(APRIL_DATES, [FROSTY]) });

    expect(candidatesOf(context, 'frost.protect')).toHaveLength(1);
  });
});

describe('watering under glass', () => {
  it('waters a greenhouse planting the outdoor rule would never reach', async () => {
    const context = await greenhouseAt(UNHEATED);
    const [water] = candidatesOf(context, 'water.greenhouse');

    expect(water?.rule_id).toBe('water.greenhouse.under_cover');
    expect(candidatesOf(context, 'water.outdoor')).toHaveLength(0);
  });

  it('is never satisfied by rain, however much of it is forecast', async () => {
    const soaked = forecastFrom(
      APRIL_DATES,
      APRIL_DATES.map(() => ({ precipitation_mm: 40 })),
    );
    const context = await greenhouseAt(UNHEATED, { forecast: soaked });

    expect(candidatesOf(context, 'water.greenhouse')).toHaveLength(1);
  });
});

describe('the condition task', () => {
  it('says what it is working from where there is no instrument', async () => {
    const context = await greenhouseAt({ ...UNHEATED, thermometer: 'none' });
    const candidates = generateCandidates(context).candidates.filter(
      (entry) => entry.family === 'greenhouse.condition',
    );

    expect(candidates[0]?.template_id).toBe('greenhouse.condition.hold_band_unread');
  });

  it('states the crop s own ceiling and never one it worked out', async () => {
    const context = await greenhouseAt(UNHEATED);
    const candidates = generateCandidates(context).candidates.filter(
      (entry) => entry.family === 'greenhouse.condition',
    );

    expect(candidates[0]?.slot_values['day_temp_max']).toBe(SEEDLING_CEILING_C);
  });
});
