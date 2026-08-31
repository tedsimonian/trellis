import { TASK_VOLUME_CAPS, type Task, type TaskCandidate } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import type { GenerationContext } from './context.js';
import { generateCandidates } from './generate.js';
import { synthesise } from './synthesise.js';
import { TEMPLATES } from './templates.js';
import { validateCandidates } from './validate.js';
import {
  APRIL_DATES,
  IMPERIAL_UNITS,
  METRIC_UNITS,
  contextAt,
  forecastFrom,
  planting,
} from './fixtures.test-helper.js';

/** Milliseconds in one hour. */
const MILLISECONDS_PER_HOUR = 60 * 60 * 1000;

async function firstSowCandidate(): Promise<{
  context: GenerationContext;
  candidate: TaskCandidate;
}> {
  const context = await contextAt('2027-04-15', [planting({ id: 'p1', crop_slug: 'radish' })]);
  const { candidates } = generateCandidates(context);
  const candidate = candidates.find((row) => row.family === 'sow.direct');
  if (candidate === undefined)
    throw new Error('The generator produced no sowing candidate to validate.');
  return { context, candidate };
}

/**
 * A greenhouse holding one cherry tomato at the seedling stage.
 *
 * The greenhouse profile is the same in every test that needs one, so it is here
 * rather than three times over.
 */
async function greenhouseContext(): Promise<GenerationContext> {
  const space = {
    ...(await contextAt('2027-04-15', [])).space,
    exposure: 'greenhouse' as const,
    greenhouse: {
      structure: 'freestanding_polycarbonate' as const,
      heating: 'none' as const,
      heater_set_point_c: undefined,
      ventilation: 'manual_vents_only' as const,
      shading: 'none' as const,
      thermometer: 'min_max_thermometer' as const,
      glazing_layers: 1,
      floor_area_m2: 6,
    },
    plantings: [
      planting({
        id: 'p1',
        crop_slug: 'cherry-tomato',
        status: 'active',
        current_stage_key: 'seedling',
      }),
    ],
  };
  return contextAt('2027-04-15', [], { space });
}

/** The greenhouse condition candidate that context produces. */
async function greenhouseConditionCandidate(): Promise<{
  context: GenerationContext;
  candidate: TaskCandidate;
}> {
  const context = await greenhouseContext();
  const candidate = generateCandidates(context).candidates.find(
    (row) => row.family === 'greenhouse.condition',
  );
  if (candidate === undefined) throw new Error('The generator produced no greenhouse candidate.');
  return { context, candidate };
}

/** A watering candidate, for a radish seedling in a dry spell. */
async function wateringCandidate(): Promise<{
  context: GenerationContext;
  candidate: TaskCandidate;
}> {
  const context = await contextAt('2027-04-15', [
    planting({
      id: 'p1',
      crop_slug: 'radish',
      status: 'active',
      current_stage_key: 'seedling',
      last_watered_on: '2027-04-11',
    }),
  ]);
  const candidate = generateCandidates(context).candidates.find(
    (row) => row.family === 'water.outdoor',
  );
  if (candidate === undefined) throw new Error('The generator produced no watering candidate.');
  return { context, candidate };
}

function reasonFor(context: GenerationContext, candidate: TaskCandidate): string {
  const { judged } = validateCandidates(context, [candidate]);
  return judged[0]?.reason ?? '';
}

describe('the validator', () => {
  it('passes a candidate the generator produced', async () => {
    const { context, candidate } = await firstSowCandidate();
    const { validated, judged } = validateCandidates(context, [candidate]);

    expect(validated).toHaveLength(1);
    expect(judged[0]?.status).toBe('validated');
    expect(judged[0]?.reason).toBeNull();
  });

  it('rejects a candidate naming a planting that is not in the space', async () => {
    const { context, candidate } = await firstSowCandidate();
    const reason = reasonFor(context, { ...candidate, planting_id: 'not-here' });

    expect(reason).toBe('no planting not-here in this space');
  });

  it('rejects a candidate naming another garden space', async () => {
    const { context, candidate } = await firstSowCandidate();
    const reason = reasonFor(context, { ...candidate, garden_space_id: 'space-elsewhere' });

    expect(reason).toContain('not the one being generated for');
  });

  it('rejects a slot value outside the range the crop record states', async () => {
    const { context, candidate } = await firstSowCandidate();
    const reason = reasonFor(context, {
      ...candidate,
      slot_values: { ...candidate.slot_values, sow_depth: 40 },
    });

    expect(reason).toContain('outside the 6.4 to 12.7 the crop record states');
  });

  it('rejects a missing slot rather than filling it with nothing', async () => {
    const { context, candidate } = await firstSowCandidate();
    const slots = { ...candidate.slot_values };
    delete slots['spacing'];
    const reason = reasonFor(context, { ...candidate, slot_values: slots });

    expect(reason).toContain('needs a spacing slot');
  });

  it('rejects an enumerated slot value that is not in the catalogue', async () => {
    const { context, candidate } = await firstSowCandidate();
    const reason = reasonFor(context, {
      ...candidate,
      slot_values: { ...candidate.slot_values, support_kind: 'obelisk' },
    });

    expect(reason).toContain('not a value of the support_required enumeration');
  });

  it('rejects a window longer than the family permits', async () => {
    const { context, candidate } = await firstSowCandidate();
    const reason = reasonFor(context, {
      ...candidate,
      window_end: new Date(candidate.window_start.getTime() + 40 * 24 * MILLISECONDS_PER_HOUR),
    });

    expect(reason).toContain('must be 168 to 504 hours');
  });

  it('rejects a window that ends before it starts', async () => {
    const { context, candidate } = await firstSowCandidate();
    const reason = reasonFor(context, { ...candidate, window_end: candidate.window_start });

    expect(reason).toBe('the window ends before it starts');
  });

  it('rejects a candidate citing a crop field the record marks low confidence', async () => {
    const context = await contextAt('2027-04-15', [
      planting({ id: 'p1', crop_slug: 'radish', status: 'active', current_stage_key: 'harvest' }),
    ]);
    const { candidates } = generateCandidates(context);
    const harvest = candidates.find((row) => row.family === 'harvest');
    expect(harvest).toBeDefined();

    // The generator does not cite `harvest_window_days`, because every record in
    // the set marks it low. This adds the citation back to prove the gate is
    // still the thing that would stop it.
    const cited: TaskCandidate = {
      ...harvest!,
      justification: {
        ...harvest!.justification,
        crop_fields: [...harvest!.justification.crop_fields, 'harvest.harvest_window_days'],
      },
    };
    expect(reasonFor(context, cited)).toBe(
      'crop field radish.harvest.harvest_window_days is marked low confidence, so no task may be built from it',
    );
  });

  it('still offers the harvest task, rather than losing it to a window nobody published', async () => {
    // The regression this replaces. Every record in the set marks
    // `harvest_window_days` low, because no consulted source publishes a
    // picking period in days, so citing it rejected the harvest task on every
    // crop and the product told nobody to pick anything.
    const context = await contextAt('2027-04-15', [
      planting({ id: 'p1', crop_slug: 'radish', status: 'active', current_stage_key: 'harvest' }),
    ]);
    const { candidates } = generateCandidates(context);
    const harvest = candidates.find((row) => row.family === 'harvest');

    expect(harvest).toBeDefined();
    expect(harvest?.justification.crop_fields).not.toContain('harvest.harvest_window_days');
    expect(reasonFor(context, harvest!)).toBe('');
  });

  it('rejects a greenhouse task whose numbers do not match the curated target row', async () => {
    const { context, candidate } = await greenhouseConditionCandidate();

    expect(validateCandidates(context, [candidate]).validated).toHaveLength(1);

    const tampered: TaskCandidate = {
      ...candidate,
      slot_values: { ...candidate.slot_values, day_temp_max: 35 },
    };
    expect(reasonFor(context, tampered)).toContain('do not match the curated target row');
  });

  it('rejects a greenhouse task that cites no curated target at all', async () => {
    const { context, candidate } = await greenhouseConditionCandidate();
    const stripped: TaskCandidate = {
      ...candidate,
      justification: { ...candidate.justification, crop_fields: [] },
    };

    expect(reasonFor(context, stripped)).toContain('must cite the curated target row');
  });

  it('suppresses a duplicate of a task already open in an overlapping window', async () => {
    const { context, candidate } = await firstSowCandidate();
    const open: Task = {
      ...synthesise(candidate, context.at, METRIC_UNITS),
      id: 'already-open',
    };
    const withOpen: GenerationContext = { ...context, openTasks: [open] };

    expect(reasonFor(withOpen, candidate)).toContain('already open in an overlapping window');
  });

  it('suppresses a second candidate of the same family in one pass', async () => {
    const { context, candidate } = await firstSowCandidate();
    const twin: TaskCandidate = { ...candidate, id: `${candidate.id}-twin` };
    const { validated, judged } = validateCandidates(context, [candidate, twin]);

    expect(validated).toHaveLength(1);
    expect(judged.find((row) => row.status === 'rejected')?.reason).toContain(
      'already produced a sow.direct task',
    );
  });

  it('records every drop when the volume cap binds, rather than truncating silently', async () => {
    // Every plant is already growing, so every candidate here is work the cap is
    // allowed to withhold. A `planned` one would add a sowing, which
    // `WITHHOLDING_COST_BY_FAMILY` puts outside the cap entirely.
    const context = await contextAt('2027-04-15', [
      planting({ id: 'p1', crop_slug: 'radish', status: 'active', current_stage_key: 'harvest' }),
      planting({ id: 'p2', crop_slug: 'radish', status: 'active', current_stage_key: 'seedling' }),
      planting({
        id: 'p3',
        crop_slug: 'radish',
        status: 'active',
        current_stage_key: 'germinated',
      }),
      planting({
        id: 'p4',
        crop_slug: 'radish',
        status: 'active',
        current_stage_key: 'vegetative',
      }),
    ]);
    const { candidates } = generateCandidates(context);
    const { validated, judged } = validateCandidates(context, candidates);

    expect(candidates.length).toBeGreaterThan(TASK_VOLUME_CAPS.maxReleasedPerSpacePerDay);
    expect(validated.length).toBe(TASK_VOLUME_CAPS.maxReleasedPerSpacePerDay);
    expect(judged).toHaveLength(candidates.length);
    for (const item of judged.filter((row) => row.status === 'rejected')) {
      expect(item.reason).toBeTruthy();
    }
  });

  it('drops the least urgent candidate when the cap binds', async () => {
    const context = await contextAt(
      '2027-04-15',
      [
        planting({
          id: 'p1',
          crop_slug: 'radish',
          status: 'active',
          current_stage_key: 'harvest',
        }),
        planting({
          id: 'p2',
          crop_slug: 'radish',
          status: 'active',
          current_stage_key: 'seedling',
        }),
        planting({
          id: 'p3',
          crop_slug: 'basil',
          status: 'active',
          current_stage_key: 'vegetative',
        }),
      ],
      {
        forecast: forecastFrom(APRIL_DATES, [
          { frost_probability: 1, frost_band: 'high', temperature_min_c: -2 },
        ]),
        releasedToday: TASK_VOLUME_CAPS.maxReleasedPerSpacePerDay - 1,
      },
    );
    const { candidates } = generateCandidates(context);
    const { validated } = validateCandidates(context, candidates);

    expect(validated).toHaveLength(1);
    expect(validated[0]?.family).toBe('frost.protect');
  });
});

describe('heat provenance', () => {
  /** A radish in a heat run, which is the candidate every case below tampers with. */
  async function heatCandidate(): Promise<{
    context: GenerationContext;
    candidate: TaskCandidate;
  }> {
    const context = await contextAt(
      '2027-04-15',
      [
        planting({
          id: 'p1',
          crop_slug: 'radish',
          status: 'active',
          current_stage_key: 'vegetative',
        }),
      ],
      {
        forecast: forecastFrom(
          APRIL_DATES,
          APRIL_DATES.map(() => ({ temperature_max_c: 30 })),
        ),
      },
    );
    const { candidates } = generateCandidates(context);
    const candidate = candidates.find((row) => row.family === 'heat.protect');
    if (candidate === undefined) throw new Error('The generator produced no heat candidate.');
    return { context, candidate };
  }

  it('accepts the candidate the generator built from the record', async () => {
    const { context, candidate } = await heatCandidate();

    expect(reasonFor(context, candidate)).toBe('');
  });

  it('refuses an onset the crop record does not state', async () => {
    const { context, candidate } = await heatCandidate();
    const tampered: TaskCandidate = {
      ...candidate,
      slot_values: { ...candidate.slot_values, onset_temperature: 24 },
    };

    expect(reasonFor(context, tampered)).toContain('not the one the crop record states');
  });

  it('refuses a peak below the onset it says it fired on', async () => {
    const { context, candidate } = await heatCandidate();
    const tampered: TaskCandidate = {
      ...candidate,
      slot_values: { ...candidate.slot_values, peak_temperature: 20 },
    };

    expect(reasonFor(context, tampered)).toContain('peak below the onset');
  });
});

describe('the safety carve-out', () => {
  it('gives every safety-critical template zero model-writable slots', () => {
    for (const template of TEMPLATES.filter((row) => row.safety_critical)) {
      expect(template.model_writable_slots).toHaveLength(0);
      expect(template.card_body).not.toContain('{connective_weather_clause}');
      expect(template.instructions).not.toContain('{connective_weather_clause}');
    }
  });

  it('marks every greenhouse condition template safety critical', () => {
    for (const template of TEMPLATES.filter((row) => row.family === 'greenhouse.condition')) {
      expect(template.safety_critical).toBe(true);
    }
  });

  it('gives every model-writable slot a deterministic fallback clause', () => {
    for (const template of TEMPLATES) {
      for (const slot of template.model_writable_slots) {
        expect(template.fallback_clauses[slot]).toBeTruthy();
      }
    }
  });

  it('rejects a safety-critical candidate that arrived carrying a connective clause', async () => {
    const space = {
      ...(await contextAt('2027-04-15', [])).space,
      plantings: [
        planting({
          id: 'p1',
          crop_slug: 'basil',
          status: 'active',
          current_stage_key: 'vegetative',
        }),
      ],
    };
    const context = await contextAt('2027-04-15', [], {
      space,
      forecast: forecastFrom(APRIL_DATES, [
        { frost_probability: 1, frost_band: 'high', temperature_min_c: -2 },
      ]),
    });
    const frost = generateCandidates(context).candidates.find(
      (row) => row.family === 'frost.protect',
    );
    const tampered: TaskCandidate = {
      ...frost!,
      slot_values: { ...frost!.slot_values, connective_weather_clause: 'It might get chilly.' },
    };

    expect(reasonFor(context, tampered)).toContain('safety critical');
  });
});

describe('synthesis', () => {
  it('fills every slot from validated values and leaves no placeholder behind', async () => {
    const { context, candidate } = await firstSowCandidate();
    const task = synthesise(candidate, context.at, METRIC_UNITS);

    expect(task.headline).toBe('Sow radish outdoors');
    // The container the headline no longer names, because a headline may not
    // carry text the gardener typed. See copy-length.test.ts.
    expect(task.card_body).toContain('in the test bed');
    expect(task.card_body).not.toContain('{');
    expect(task.instructions).not.toContain('{');
    // The record says 12.7 mm, which is Utah State's half inch written to a
    // tenth of a millimetre nobody measured. The sentence states 13 mm.
    expect(task.instructions).toContain('13 mm deep');
    expect(task.status).toBe('released');
  });

  it('uses the deterministic fallback clause, because no model runs in this slice', async () => {
    const { context, candidate } = await firstSowCandidate();
    const task = synthesise(candidate, context.at, METRIC_UNITS);

    // The clause states the crop record's own germination minimum and never the
    // day's soil reading, which is what keeps the card the same card on a
    // morning the forecast serves no reading.
    expect(task.instructions).toContain('It wants the ground at 4\u00b0C');
    expect(task.instructions).not.toContain('{soil_temp}');
    // And it closes on the verdict rather than on the requirement. A clause
    // that names a condition and leaves it hanging reads as a hold on the one
    // card that is only ever raised once the condition is met. The verdict is
    // the agent's own decision rather than a reading of the soil, so it is true
    // on a pass that had no reading to take.
    expect(task.instructions).toContain('I am not holding the sowing back.');
  });

  it('throws rather than emitting a sentence with a hole in it', async () => {
    const { context, candidate } = await firstSowCandidate();
    const slots = { ...candidate.slot_values };
    delete slots['plant_name'];

    expect(() =>
      synthesise({ ...candidate, slot_values: slots }, context.at, METRIC_UNITS),
    ).toThrow('has no value');
  });

  it('writes the same task in the units the account reads', async () => {
    const { context, candidate } = await firstSowCandidate();
    const metric = synthesise(candidate, context.at, METRIC_UNITS);
    const imperial = synthesise(candidate, context.at, IMPERIAL_UNITS);

    // One template, one set of figures, two readings. Utah State published the
    // half inch and the four inches that the record holds as 12.7 mm and 10.2 cm.
    expect(metric.instructions).toContain('13 mm deep');
    expect(metric.instructions).toContain('10 cm apart');
    expect(imperial.instructions).toContain('1/2 in deep');
    expect(imperial.instructions).toContain('4 in apart');
  });

  it('keeps the source-native figures on the task, so a changed setting re-renders', async () => {
    const { context, candidate } = await firstSowCandidate();
    const imperial = synthesise(candidate, context.at, IMPERIAL_UNITS);

    // The task stores the record's own metric figure rather than the inches it
    // was written in, which is what lets the same stored candidate be written
    // again the day the gardener changes the setting.
    expect(imperial.slot_values['sow_depth']).toBe(12.7);
    expect(imperial.instructions).toContain('1/2 in deep');
    expect(synthesise(candidate, context.at, METRIC_UNITS).instructions).toContain('13 mm deep');
  });

  it('states a temperature in the scale the account reads, independently of length', async () => {
    const { context, candidate } = await greenhouseConditionCandidate();
    const celsius = synthesise(candidate, context.at, METRIC_UNITS);
    const fahrenheit = synthesise(candidate, context.at, IMPERIAL_UNITS);
    const mixed = synthesise(candidate, context.at, {
      length: 'imperial',
      temperature: 'celsius',
    });

    // The curated seedling band is 18.3 to 23.9 C, which is NC State Table 16-3's
    // 65 to 75 F. Reading it back in Fahrenheit lands on the published figures.
    expect(celsius.instructions).toContain('18°C to 24°C by day');
    expect(fahrenheit.instructions).toContain('65°F to 75°F by day');
    // Length imperial, temperature Celsius: the two settings do not touch.
    expect(mixed.instructions).toContain('18°C to 24°C by day');
  });

  it('states the water volume as the same figure as the depth, in either system', async () => {
    const { context, candidate } = await wateringCandidate();
    const metric = synthesise(candidate, context.at, METRIC_UNITS);
    const imperial = synthesise(candidate, context.at, IMPERIAL_UNITS);

    // A depth of water over an area is a volume exactly, so the two sentences
    // state one figure twice and never two figures. The volume is derived from
    // the rounded depth, which is what stops them disagreeing.
    expect(metric.instructions).toContain('11 mm of water');
    expect(metric.instructions).toContain('11 litres for every square metre of bed');
    expect(imperial.instructions).toContain('1/2 in of water');
    expect(imperial.instructions).toContain('2.8 gallons for every square yard of bed');
  });
});
