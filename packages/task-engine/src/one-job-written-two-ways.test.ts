import { describe, expect, it } from 'vitest';

import { generateCandidates } from './generate.js';
import { TEMPLATES, workGroupOf, type WorkGroup } from './templates.js';
import { validateCandidates } from './validate.js';
import { contextAt, planting } from './fixtures.test-helper.js';

/**
 * One piece of work written from more than one template.
 *
 * Several families re-issue one job under a second template as the day changes
 * around it, and until 30 August 2026 every rule that asked whether two cards
 * were the same job compared the templates. So the identity of the work changed
 * overnight while the gardener went on holding one job: the validator raised a
 * second card for it, the season sheet drew a run as four rows, the counted line
 * under the day held it back four times, and the task detail view told a gardener
 * the day had moved on from a card that day was showing.
 *
 * `WorkGroup` in the catalogue is the answer, and it is one statement rather than
 * a rule per surface. This file holds both halves of it: what the catalogue says,
 * and that the engine's own `isTheSameJob` reads what it says.
 */

/** Which templates the catalogue puts in each work group. */
function templatesByWorkGroup(): ReadonlyMap<WorkGroup, readonly string[]> {
  const found = new Map<WorkGroup, string[]>();
  for (const template of TEMPLATES) {
    const group = found.get(template.work_group) ?? [];
    group.push(template.id);
    found.set(template.work_group, group);
  }
  return found;
}

describe('what the catalogue says one job is', () => {
  it('keeps every template of one work group inside one family', () => {
    // The family is what `REPEAT_BY_FAMILY`, `WITHHOLDING_COST_BY_FAMILY` and
    // `JOB_SUBJECT_BY_FAMILY` are keyed on, so a group spanning two of them
    // would be one job with two repeat rules and two subject grains.
    // `isTheSameJob` reads the family off whichever of the two templates it was
    // handed, which is only safe because of this.
    const families = new Map<WorkGroup, Set<string>>();
    for (const template of TEMPLATES) {
      const seen = families.get(template.work_group) ?? new Set<string>();
      seen.add(template.family);
      families.set(template.work_group, seen);
    }

    const spanning = [...families].filter(([, seen]) => seen.size > 1);
    expect(spanning).toEqual([]);
  });

  it('gives every template a group the catalogue can be asked for', () => {
    for (const template of TEMPLATES) {
      expect(workGroupOf(template.id)).toBe(template.work_group);
    }
  });

  it('refuses an identifier the catalogue does not hold', () => {
    expect(() => workGroupOf('sow.direct.no_such_template')).toThrow(
      'sow.direct.no_such_template is not in the catalogue',
    );
  });

  it('folds each of the four templates that flip under one job into one group', () => {
    const groups = templatesByWorkGroup();

    // `acquisitionCopy`: the seed job is `acquire.seed` while the sowing is
    // still ahead and `acquire.seed.sowing_open` once it stands.
    expect(groups.get('acquire.seed')).toEqual(['acquire.seed', 'acquire.seed.sowing_open']);
    // `hardeningCopy`: one run walks four templates across a fortnight, flipping
    // on the mornings of day 2, day 10 and day 13.
    expect(groups.get('harden_off.run')).toEqual([
      'harden_off.first_day',
      'harden_off.sheltered',
      'harden_off.open_sun',
      'harden_off.overnight',
    ]);
    // `wateringCopy`: an outdoor watering flips the day the plant reaches a
    // stage its record names a consistency fault at.
    expect(groups.get('water.outdoor')).toEqual([
      'water.outdoor.dry_spell',
      'water.outdoor.keep_it_even',
    ]);
    // `finishedTemplate`: the empty-handed run fires, and then the picking
    // period runs out under it.
    expect(groups.get('end_of_life.is_it_finished')).toEqual([
      'end_of_life.is_it_finished',
      'end_of_life.is_it_finished.nothing_to_pick',
      'end_of_life.is_it_finished.picking_time_over',
    ]);
  });

  it('keeps the seed, the plants, the fill and the support four separate jobs', () => {
    // The ticket's own boundary, and the reason `familyOf` cannot stand in for
    // this: all four share the family `acquire`, and a rule reading the family
    // would fold two shopping trips into one.
    const groups = new Set(
      TEMPLATES.filter((template) => template.family === 'acquire').map(
        (template) => template.work_group,
      ),
    );

    expect([...groups].sort()).toEqual([
      'acquire.growing_medium',
      'acquire.plant',
      'acquire.seed',
      'acquire.support',
    ]);
  });

  it('keeps the six stage questions six jobs', () => {
    // Six different questions asked at six different points of one plant's life,
    // rather than one question written six ways. A plant moving from germination
    // to seedling really is being asked something else.
    const stages = TEMPLATES.filter((template) => template.id.startsWith('observe.confirm.'));
    const groups = new Set(stages.map((template) => template.work_group));

    expect(stages).toHaveLength(7);
    expect(groups.size).toBe(7);
  });
});

/**
 * A bush bean standing at its picking stage, with a run of empty-handed trips
 * already behind it.
 *
 * Bush bean because it is one of the three curated records that publishes
 * `harvest.harvest_window_days` at anything but low confidence, so the second of
 * the two triggers can fire at all. Entering the picking stage on 1 July with a
 * published period of up to 21 days puts the day it runs out on 22 July.
 */
function beanPastItsRun() {
  return planting({
    id: 'p1',
    crop_slug: 'bush-bean',
    status: 'active',
    current_stage_key: 'harvest',
    stage_entered_on: '2027-07-01',
    empty_handed_pickings: 3,
  });
}

describe('a template that flips inside an open window', () => {
  it('does not ask a gardener the same question twice', async () => {
    // The one flip whose two windows really overlap: the question stays open for
    // a week, so a card raised on the empty-handed run alone is still standing
    // the morning the picking period runs out under it and the pass proposes the
    // combined body. Keyed on the template, that was a second card on the day
    // asking exactly what the first one asks.
    const asked = await contextAt('2027-07-21', [beanPastItsRun()]);
    const [first] = validateCandidates(
      asked,
      generateCandidates(asked).candidates,
    ).validated.filter((row) => row.family === 'end_of_life');
    expect(first?.template_id).toBe('end_of_life.is_it_finished.nothing_to_pick');

    const next = await contextAt('2027-07-22', [beanPastItsRun()]);
    const proposed = generateCandidates(next).candidates.find(
      (row) => row.family === 'end_of_life',
    );
    expect(proposed?.template_id).toBe('end_of_life.is_it_finished');
    // The two windows overlap, which is what makes this the duplicate check's
    // question rather than the app's.
    expect(proposed!.window_start.getTime()).toBeLessThan(first!.window_end.getTime());

    const { judged } = validateCandidates(
      {
        ...next,
        openTasks: [
          {
            ...first!,
            id: 'raised-yesterday',
            status: 'released' as const,
            headline: '',
            card_body: '',
            instructions: '',
            success_criterion: '',
            diary_headline: null,
            diary_note: null,
            candidate_id: first!.id,
            crop_version: 1,
            created_at: next.at,
          },
        ],
      },
      [proposed!],
    );

    expect(judged[0]?.status).toBe('rejected');
    expect(judged[0]?.reason).toContain('already open in an overlapping window');
  });

  it('still hands over the seed and the fill on one morning', async () => {
    // The other half of the boundary, end to end. Both are `acquire`, both are
    // about one planting, and both windows are the same, so a check that folded
    // the family rather than the work group would drop one of them and the
    // gardener would go to the garden centre for seed and come home without the
    // compost.
    const context = await contextAt('2027-04-15', [planting({ id: 'p1', crop_slug: 'radish' })]);
    const { validated } = validateCandidates(context, generateCandidates(context).candidates);

    expect(
      validated.filter((row) => row.family === 'acquire').map((row) => row.template_id),
    ).toEqual(['acquire.seed.sowing_open', 'acquire.growing_medium.sowing_open']);
  });
});
