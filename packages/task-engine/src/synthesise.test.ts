import type { TaskCandidate } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { synthesise } from './synthesise.js';
import { IMPERIAL_UNITS, METRIC_UNITS } from './fixtures.test-helper.js';

/**
 * The one slot a model may write, and what happens to it on the way to a card.
 *
 * A clause is a line of the template catalogue written for one task rather than
 * for every task, so it arrives as a sentence with slots in it. That is what
 * keeps amendment A6 true of it: the figures inside are the candidate's own
 * numbers, filled here in the gardener's units, so a change to a unit setting
 * re-renders the clause along with everything else on the card.
 */

/** The watering template, which is the one that carries both a clause and a measurement. */
const TEMPLATE_ID = 'water.outdoor.dry_spell';

/** A candidate for that template, with everything the template's slots require. */
function candidate(slotValues: Record<string, string | number>): TaskCandidate {
  return {
    id: 'candidate-1',
    garden_space_id: 'space-1',
    planting_id: 'planting-1',
    subject_task_id: null,
    family: 'water.outdoor',
    rule_id: 'rule.water',
    template_id: TEMPLATE_ID,
    slot_values: slotValues,
    urgency: 2,
    weather_dependent: true,
    window_start: new Date('2027-05-18T00:00:00Z'),
    window_end: new Date('2027-05-19T00:00:00Z'),
    justification: {
      crop_fields: ['water.weekly_need_mm'],
      crop_version: 3,
      weather_rows: [],
      observations: [],
      precondition: 'no rain is forecast',
    },
  };
}

/** The slots the watering template needs, before any clause is added. */
const SLOTS: Record<string, string | number> = {
  plant_name: 'lettuce',
  container_label: 'the raised bed',
  water_depth: 12,
  water_per_area: 12,
  rain_depth: 2,
};

const CREATED_AT = new Date('2027-05-18T07:00:00Z');

describe('the model-writable slot', () => {
  it('uses the template fallback when nothing supplied a clause', () => {
    const task = synthesise(candidate(SLOTS), CREATED_AT, METRIC_UNITS);
    expect(task.instructions).toContain('Only 2 mm of rain is forecast');
  });

  it('uses a supplied clause in place of the fallback', () => {
    const task = synthesise(
      candidate({ ...SLOTS, connective_weather_clause: 'The next few days stay dry.' }),
      CREATED_AT,
      METRIC_UNITS,
    );
    expect(task.instructions).toContain('The next few days stay dry.');
    expect(task.instructions).not.toContain('Only 2 mm of rain is forecast');
  });

  it('fills the slots inside a supplied clause rather than printing the braces', () => {
    // A clause substituted whole would reach the gardener carrying a literal
    // `{rain_depth}`, which is the defect this path exists to prevent.
    const task = synthesise(
      candidate({ ...SLOTS, connective_weather_clause: 'Only {rain_depth} is due this week.' }),
      CREATED_AT,
      METRIC_UNITS,
    );
    expect(task.instructions).toContain('Only 2 mm is due this week.');
    expect(task.instructions).not.toContain('{rain_depth}');
  });

  it('re-renders a supplied clause when the gardener changes their units', () => {
    const withClause = candidate({
      ...SLOTS,
      connective_weather_clause: 'Only {rain_depth} is due this week.',
    });
    const metric = synthesise(withClause, CREATED_AT, METRIC_UNITS);
    const imperial = synthesise(withClause, CREATED_AT, IMPERIAL_UNITS);
    expect(metric.instructions).toContain('2 mm');
    expect(imperial.instructions).not.toContain('2 mm');
    expect(imperial.instructions).toContain('is due this week.');
  });
});
