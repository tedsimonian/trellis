import type { TaskCandidate } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { synthesise } from './synthesise.js';
import { IMPERIAL_UNITS, METRIC_UNITS } from './fixtures.test-helper.js';

/**
 * The one slot a model has a say over, and what happens to it on the way to a card.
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

/**
 * The slot values a frost candidate stored on a device before 23 August 2026
 * carries.
 *
 * Written out rather than derived from the template, because deriving them
 * would ask today's catalogue what a candidate written months ago holds and
 * would therefore agree with itself whatever the catalogue does. These four are
 * what `pushFrostProtect` really wrote, and a phone can hold a season built
 * from them for a whole year.
 */
const STORED_FROST_SLOTS: Readonly<Record<string, string | number>> = {
  plant_name: 'tomato',
  container_label: 'two pots on the bench',
  frost_probability_percent: 70,
  temperature_min: -1,
};

/** Both frost templates, which are the two a stored frost candidate can name. */
const FROST_TEMPLATE_IDS = ['frost.protect.cover', 'frost.protect.cover_greenhouse'] as const;

describe('a frost card that was stored before the catalogue moved', () => {
  for (const templateId of FROST_TEMPLATE_IDS) {
    it(`renders ${templateId} from the slots a device already holds`, () => {
      // A required slot added to a shipped template makes every candidate
      // already on a phone unrenderable: `fill` throws on a slot with no value,
      // `synthesise` is called unguarded from five places, and there is no
      // error boundary anywhere under `apps/app/src`. That is what a
      // `frost_night` slot did between 22 and 23 August 2026, and it is why the
      // night came off the card rather than being carried across.
      //
      // So this gate is about the slot set and not about the wording: it fails
      // the day a frost template asks for anything a stored candidate does not
      // carry, and it names the crash rather than leaving it to be found on a
      // handset.
      const stored: TaskCandidate = {
        ...candidate(STORED_FROST_SLOTS),
        family: 'frost.protect',
        rule_id: 'frost.protect.cover',
        template_id: templateId,
      };

      const task = synthesise(stored, CREATED_AT, METRIC_UNITS);

      expect(task.headline).toContain('tomato');
      expect(task.card_body).toContain('70 percent');
      for (const sentence of [task.headline, task.card_body, task.instructions]) {
        expect(sentence).not.toContain('{');
      }
    });
  }
});
