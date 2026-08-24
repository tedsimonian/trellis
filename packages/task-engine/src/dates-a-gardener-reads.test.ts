import { addDays, dayAndShortMonth, formatIsoDate, parseIsoDate, type Task } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { generateCandidates } from './generate.js';
import { synthesise } from './synthesise.js';
import { TEMPLATES } from './templates.js';
import {
  IMPERIAL_UNITS,
  METRIC_UNITS,
  candidateForTemplate,
  contextAt,
  planting,
  taskProse,
} from './fixtures.test-helper.js';

/**
 * Every date a gardener reads is said the way a gardener writes one.
 *
 * Walkthrough 11's finding 1: four families stated a raw `2027-04-19` in the
 * middle of a sentence, on a screen where every row around them read `19 Apr`.
 * Three slots carried it, `needed_by`, `planting_out_date` and `closed_on`, and
 * twenty-five template lines stated one across card bodies, instruction blocks
 * and diary notes. It was fourteen hardening-off mornings in a row each reading
 * "Planting out on about 2027-05-10".
 *
 * The cure is that `dayAndShortMonth` is one function held in `@trellis/domain`
 * and read from both sides of the product, so the date the engine writes into a
 * card and the date the app draws on the row beside it cannot be two forms.
 *
 * So the gate is written against what a gardener reads rather than against those
 * three slots. It has two halves and neither covers the other: the catalogue
 * sweep renders every template from the fixture slot values, which is what
 * catches the next template line to state a date; the walk runs the real
 * generator over a spring, which is what proves the fixture is honest about the
 * form the generator really writes.
 *
 * `count-agreement.test.ts` beside it is the same shape for a different half of
 * the same problem.
 */

/** A calendar date in the form the engine reasons in and no gardener writes. */
const ISO_DATE = /\d{4}-\d{2}-\d{2}/u;

/** The stretch the walk covers, which holds both ends of every window below. */
const WALK_FROM = '2027-03-01';
const WALK_TO = '2027-05-20';

/**
 * The garden the walk runs over.
 *
 * A radish sown where it grows, which is the seed and the fill. A cherry tomato
 * somebody else raised and part way through its run outside, which is the
 * hardening-off mornings. A second one still only chosen, which is the plants
 * and the stake, because an acquisition speaks only for a plant that is not in
 * the ground yet.
 */
function mixedBed() {
  return [
    planting({ id: 'p-radish', crop_slug: 'radish', quantity: 40 }),
    planting({
      id: 'p-tomato',
      crop_slug: 'cherry-tomato',
      quantity: 3,
      source: 'seedling',
      status: 'active',
      current_stage_key: 'seedling',
      stage_entered_on: '2027-04-01',
      started_on: '2027-04-01',
      hardening_off_days_done: 6,
      last_hardened_off_on: '2027-04-20',
    }),
    planting({
      id: 'p-tomato-planned',
      crop_slug: 'cherry-tomato',
      quantity: 2,
      source: 'seedling',
      current_stage_key: 'seedling',
    }),
  ];
}

/**
 * A released job whose window closed before the day of the pass, which is what
 * raises the question that carries `closed_on`.
 */
function missedJob(on: string): Task {
  const end = addDays(parseIsoDate(on), -1);
  return {
    id: 'task-missed',
    garden_space_id: 'space-test',
    planting_id: 'p-radish',
    subject_task_id: null,
    candidate_id: 'candidate-missed',
    template_id: 'water.outdoor.dry_spell',
    slot_values: {},
    crop_version: 1,
    headline: 'A job that was offered',
    card_body: 'And nothing was ever said about it.',
    instructions: 'The full instruction.',
    diary_headline: 'Watered them',
    diary_note: 'On the day it was offered.',
    success_criterion: 'The soil is damp a knuckle down.',
    urgency: 3,
    weather_dependent: false,
    window_start: addDays(end, -1),
    window_end: end,
    status: 'released',
    created_at: addDays(end, -1),
  };
}

/** Every day of the walk, as the dates the pass runs on. */
function walkDates(): readonly string[] {
  const last = parseIsoDate(WALK_TO);
  const dates: string[] = [];
  for (let at = parseIsoDate(WALK_FROM); at.getTime() <= last.getTime(); at = addDays(at, 1)) {
    dates.push(formatIsoDate(at));
  }
  return dates;
}

/** What one pass wrote: the templates it reached, and every sentence it produced. */
interface PassWords {
  readonly templateIds: readonly string[];
  readonly sentences: readonly string[];
}

/** Every sentence the pass on one day would put in front of the gardener. */
async function wordsOn(date: string): Promise<PassWords> {
  const context = await contextAt(date, mixedBed(), { unanswered: [missedJob(date)] });
  const { candidates } = generateCandidates(context);
  const at = parseIsoDate(date);
  return {
    templateIds: candidates.map((candidate) => candidate.template_id),
    sentences: candidates.flatMap((candidate) => [
      ...taskProse(synthesise(candidate, at, METRIC_UNITS)),
      ...taskProse(synthesise(candidate, at, IMPERIAL_UNITS)),
    ]),
  };
}

/** The one candidate of a family a pass on a stated day produced, if it produced one. */
async function candidateOfFamily(date: string, family: string) {
  const context = await contextAt(date, mixedBed(), { unanswered: [missedJob(date)] });
  return generateCandidates(context).candidates.find((candidate) => candidate.family === family);
}

describe('every template in the catalogue', () => {
  it('states no date in the form the engine reasons in', () => {
    const offenders = TEMPLATES.flatMap((template) => {
      const candidate = candidateForTemplate(template);
      const at = parseIsoDate('2027-04-15');
      return [
        ...taskProse(synthesise(candidate, at, METRIC_UNITS)),
        ...taskProse(synthesise(candidate, at, IMPERIAL_UNITS)),
      ]
        .filter((sentence) => ISO_DATE.test(sentence))
        .map((sentence) => `${template.id}: ${sentence}`);
    });

    expect(offenders).toEqual([]);
  });
});

describe('a spring of real passes', () => {
  it('never hands the gardener a date in the form the engine reasons in', async () => {
    const offenders: string[] = [];
    for (const date of walkDates()) {
      const { sentences } = await wordsOn(date);
      offenders.push(...sentences.filter((sentence) => ISO_DATE.test(sentence)));
    }

    expect(offenders).toEqual([]);
  });

  it('reaches the templates the three date slots are stated on', async () => {
    // Otherwise the sweep above passes on a spring that said nothing at all.
    const reached = new Set<string>();
    for (const date of walkDates()) {
      const { templateIds } = await wordsOn(date);
      for (const id of templateIds) reached.add(id);
    }

    expect([...reached].sort()).toEqual(
      expect.arrayContaining([
        'acquire.growing_medium.sowing_open',
        'acquire.plant',
        'acquire.seed',
        'acquire.seed.sowing_open',
        'acquire.support',
        'harden_off.sheltered',
        'observe.confirm.missed_job',
      ]),
    );
  });
});

describe('the three slots a date reaches a card through', () => {
  it('says the day the seed is wanted by as the day and the short month', async () => {
    const seed = await candidateOfFamily('2027-03-01', 'acquire');

    expect(seed?.slot_values['needed_by']).toBe(dayAndShortMonth('2027-03-10'));
  });

  it('says the day the plants go in the same way', async () => {
    const hardening = await candidateOfFamily('2027-04-21', 'harden_off');

    expect(hardening?.slot_values['planting_out_date']).toBe(dayAndShortMonth('2027-05-05'));
  });

  it('says the day a missed job closed the same way', async () => {
    const question = await candidateOfFamily('2027-04-15', 'observe.confirm');

    expect(question?.slot_values['closed_on']).toBe(dayAndShortMonth('2027-04-13'));
  });
});
