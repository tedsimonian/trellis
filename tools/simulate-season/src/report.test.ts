import { TASK_FAMILY_VALUES, type Task, type TaskFamily } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { reportLines, silentFamilies } from './report.js';
import type { Resolution, SeasonResult } from './simulate.js';

/**
 * What the report is allowed to say.
 *
 * The single rule this file holds is the one the report was written against: a
 * block it cannot compute is named, never printed as a zero, because a report
 * that prints a zero it did not measure reads exactly like one that did.
 */

/** The three blocks the current slice cannot fill, by the label the report prints. */
const UNMEASURED_BLOCKS = ['notifications', 'engine cancellations', 'the garden itself'] as const;

/** A task carrying only what the report reads off one. */
function task(id: string, releasedOn: string): Task {
  return {
    id,
    garden_space_id: 'space',
    planting_id: null,
    subject_task_id: null,
    candidate_id: id,
    template_id: 'water.outdoor.dry_spell',
    slot_values: {},
    crop_version: null,
    headline: 'headline',
    card_body: 'body',
    instructions: 'instructions',
    diary_headline: 'diary headline',
    diary_note: 'diary note',
    success_criterion: 'criterion',
    urgency: 3,
    weather_dependent: false,
    window_start: new Date(`${releasedOn}T00:00:00Z`),
    window_end: new Date(`${releasedOn}T00:00:00Z`),
    status: 'pending',
    created_at: new Date(`${releasedOn}T00:00:00Z`),
  };
}

function resolution(
  id: string,
  family: TaskFamily,
  releasedOn: string,
  outcome: Resolution['outcome'],
  /**
   * Who decided. An expiry is either, which is the one thing the report has to
   * keep apart: the engine assuming and the gardener declining are different
   * facts and adding them together would read the wrong signal.
   */
  actor: Resolution['actor'] = outcome === 'completed' ? 'user' : 'engine',
): Resolution {
  return {
    task: task(id, releasedOn),
    family,
    // The report counts families and never rules, so nothing here reads it.
    ruleId: null,
    releasedOn,
    outcome,
    actor: outcome === null ? null : actor,
    on: outcome === null ? null : releasedOn,
  };
}

/** A run carrying one of each outcome, which is the smallest report worth reading. */
function result(): SeasonResult {
  return {
    days: ['2027-05-03', '2027-05-08'],
    resolutions: [
      resolution('a', 'water.outdoor', '2027-05-03', 'completed'),
      resolution('b', 'water.outdoor', '2027-05-03', 'expired'),
      resolution('c', 'harvest', '2027-05-08', null),
    ],
    held: [],
    rejections: [],
    candidates: 3,
    // The report says nothing about the garden, so an empty one is honest here
    // rather than a fixture nothing reads.
    spaces: [],
  };
}

const META = { behaviour: 'realistic', seed: 'trellis', provenance: 'a recording' };

describe('the report', () => {
  it('names every block it could not measure, rather than printing a zero for it', () => {
    const text = reportLines(result(), META).join('\n');
    for (const block of UNMEASURED_BLOCKS) {
      expect(text).toContain(block);
    }
  });

  it('states the behaviour, the seed and where the weather came from', () => {
    const text = reportLines(result(), META).join('\n');
    expect(text).toContain('behaviour realistic');
    expect(text).toContain('seed trellis');
    expect(text).toContain('a recording');
  });

  it('counts each outcome once, and shares them against the total', () => {
    const text = reportLines(result(), META).join('\n');
    expect(text).toMatch(/completed\s+1\s+\(33%\)/);
    expect(text).toMatch(/expired\s+1\s+\(33%\)/);
    expect(text).toMatch(/still open at the end\s*1/);
  });

  it('keeps an assumption and a decline apart in the expiry count', () => {
    // Plan section 5.10's own measure. An engine expiry is the product talking
    // to itself; a user expiry is the gardener saying the job did not happen,
    // which `observe.confirm` is what hears.
    const text = reportLines(
      {
        ...result(),
        resolutions: [
          resolution('a', 'water.outdoor', '2027-05-03', 'expired', 'engine'),
          resolution('b', 'water.outdoor', '2027-05-03', 'expired', 'user'),
        ],
      },
      META,
    ).join('\n');

    expect(text).toMatch(/the engine assumed\s+1\s+\(50%\)/);
    expect(text).toMatch(/the gardener declined\s+1\s+\(50%\)/);
  });

  it('says nothing about the greenhouse where the garden has none', () => {
    expect(reportLines(result(), META).join('\n')).not.toContain('under glass');
  });

  it('breaks the greenhouse out where the garden has one', () => {
    const withGlass: SeasonResult = {
      ...result(),
      resolutions: [
        ...result().resolutions,
        resolution('d', 'greenhouse.vent', '2027-05-03', 'completed'),
        resolution('e', 'water.greenhouse', '2027-05-03', 'expired'),
      ],
    };
    const text = reportLines(withGlass, META).join('\n');
    expect(text).toContain('under glass');
    expect(text).toContain('greenhouse.vent');
    // The two greenhouse profiles differ in the answer rate and not in what the
    // engine knew, and a reader comparing them will assume otherwise unless the
    // block says so beside its own figures.
    expect(text).toContain('does not store a reading here');
  });

  it('survives a run that released nothing at all', () => {
    const empty: SeasonResult = { ...result(), resolutions: [], candidates: 0 };
    expect(() => reportLines(empty, META)).not.toThrow();
  });
});

describe('the families that said nothing', () => {
  it('lists every family the run never released', () => {
    const silent = silentFamilies(result(), TASK_FAMILY_VALUES);
    expect(silent).not.toContain('water.outdoor');
    expect(silent).not.toContain('harvest');
    expect(silent).toContain('frost.protect');
  });

  it('lists nothing where every family spoke', () => {
    const everything: SeasonResult = {
      ...result(),
      resolutions: TASK_FAMILY_VALUES.map((family, index) =>
        resolution(`t${String(index)}`, family, '2027-05-03', 'completed'),
      ),
    };
    expect(silentFamilies(everything, TASK_FAMILY_VALUES)).toHaveLength(0);
  });
});
