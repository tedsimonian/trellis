import { TASK_VOLUME_CAPS, type Task, type TaskCandidate } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import type { GenerationContext } from './context.js';
import { generateCandidates } from './generate.js';
import { synthesise } from './synthesise.js';
import { TEMPLATES } from './templates.js';
import { validateCandidates } from './validate.js';
import { APRIL_DATES, contextAt, forecastFrom, planting } from './fixtures.test-helper.js';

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
      slot_values: { ...candidate.slot_values, sow_depth_mm: 40 },
    });

    expect(reason).toContain('outside the 6.4 to 12.7 the crop record states');
  });

  it('rejects a missing slot rather than filling it with nothing', async () => {
    const { context, candidate } = await firstSowCandidate();
    const slots = { ...candidate.slot_values };
    delete slots['spacing_cm'];
    const reason = reasonFor(context, { ...candidate, slot_values: slots });

    expect(reason).toContain('needs a spacing_cm slot');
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
    expect(reasonFor(context, harvest!)).toBe(
      'crop field radish.harvest.harvest_window_days is marked low confidence, so no task may be built from it',
    );
  });

  it('rejects a greenhouse task whose numbers do not match the curated target row', async () => {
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
    const context = await contextAt('2027-04-15', [], { space });
    const { candidates } = generateCandidates(context);
    const condition = candidates.find((row) => row.family === 'greenhouse.condition');

    expect(condition).toBeDefined();
    expect(validateCandidates(context, [condition!]).validated).toHaveLength(1);

    const tampered: TaskCandidate = {
      ...condition!,
      slot_values: { ...condition!.slot_values, day_temp_max_c: 35 },
    };
    expect(reasonFor(context, tampered)).toContain('do not match the curated target row');
  });

  it('rejects a greenhouse task that cites no curated target at all', async () => {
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
    const context = await contextAt('2027-04-15', [], { space });
    const condition = generateCandidates(context).candidates.find(
      (row) => row.family === 'greenhouse.condition',
    );
    const stripped: TaskCandidate = {
      ...condition!,
      justification: { ...condition!.justification, crop_fields: [] },
    };

    expect(reasonFor(context, stripped)).toContain('must cite the curated target row');
  });

  it('suppresses a duplicate of a task already open in an overlapping window', async () => {
    const { context, candidate } = await firstSowCandidate();
    const open: Task = {
      ...synthesise(candidate, context.at),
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
    const context = await contextAt('2027-04-15', [
      planting({ id: 'p1', crop_slug: 'radish' }),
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
        planting({ id: 'p1', crop_slug: 'radish' }),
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

describe('the safety carve-out', () => {
  it('gives every safety-critical template zero model-writable slots', () => {
    for (const template of TEMPLATES.filter((row) => row.safety_critical)) {
      expect(template.model_writable_slots).toHaveLength(0);
      expect(template.body).not.toContain('{connective_weather_clause}');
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
    const task = synthesise(candidate, context.at);

    expect(task.headline).toBe('Sow radish in the test bed');
    expect(task.instructions).not.toContain('{');
    expect(task.instructions).toContain('12.7 mm deep');
    expect(task.status).toBe('released');
  });

  it('uses the deterministic fallback clause, because no model runs in this slice', async () => {
    const { context, candidate } = await firstSowCandidate();
    const task = synthesise(candidate, context.at);

    expect(task.instructions).toContain('The ground is warm enough now');
  });

  it('throws rather than emitting a sentence with a hole in it', async () => {
    const { context, candidate } = await firstSowCandidate();
    const slots = { ...candidate.slot_values };
    delete slots['plant_name'];

    expect(() => synthesise({ ...candidate, slot_values: slots }, context.at)).toThrow(
      'has no value',
    );
  });
});
