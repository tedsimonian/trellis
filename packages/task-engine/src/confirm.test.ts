import { tokens } from '@trellis/design-tokens';
import {
  CONFIRMATION_GRACE_DAYS_BY_FAMILY,
  CONFIRMATION_WINDOW_DAYS,
  addDays,
  parseIsoDate,
  type Task,
  type TaskCandidate,
} from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { confirmationsDue } from './confirm.js';
import { generateCandidates } from './generate.js';
import { synthesise } from './synthesise.js';
import { validateCandidates } from './validate.js';
import { COMPLETION_WORDS_BY_FAMILY } from './verbs.js';
import {
  APRIL_DATES,
  METRIC_UNITS,
  contextAt,
  forecastFrom,
  planting,
} from './fixtures.test-helper.js';

/**
 * The question the engine asks instead of assuming.
 *
 * Every date here is counted from one day, 2027-04-15, so a test states how many
 * days ago a window closed rather than a calendar date the reader has to convert.
 * Radish is the crop, because the fixture space already plants it and nothing in
 * this rule reads a crop field: a confirmation cites none, which is the point.
 */

/** The day every test in this file runs its pass on. */
const TODAY = '2027-04-15';

/** A watering job, which is the family with the shortest grace period of the two. */
const WATERING_TEMPLATE = 'water.outdoor.dry_spell';

/** A sowing job, which is the family with the longer one. */
const SOWING_TEMPLATE = 'sow.direct.open_window';

/** The grace the watering family waits before the question is raised, in days. */
const WATER_GRACE = CONFIRMATION_GRACE_DAYS_BY_FAMILY['water.outdoor'] ?? 0;

/**
 * A released task whose window closed a stated number of days before today.
 *
 * Only the fields this rule reads are real. It takes no crop field and no
 * forecast row, so a task shaped for a confidence check or a weather lookup would
 * be scenery.
 */
function missed(templateId: string, closedDaysAgo: number, overrides: Partial<Task> = {}): Task {
  const end = addDays(parseIsoDate(TODAY), -closedDaysAgo);
  return {
    id: `task-${templateId}-${String(closedDaysAgo)}`,
    garden_space_id: 'space-test',
    planting_id: 'planting-radish',
    subject_task_id: null,
    candidate_id: `candidate-${templateId}`,
    template_id: templateId,
    slot_values: {},
    crop_version: 1,
    headline: 'A job that was offered',
    card_body: 'And nothing was ever said about it.',
    instructions: 'The full instruction.',
    diary_headline: 'Did the job',
    diary_note: 'On the day it was offered.',
    success_criterion: 'It looks done.',
    urgency: 3,
    weather_dependent: false,
    window_start: addDays(end, -1),
    window_end: end,
    status: 'released',
    created_at: addDays(end, -1),
    ...overrides,
  };
}

/** The fixture garden, holding one radish sowing, with a stated set of gaps in its record. */
async function contextWith(unanswered: readonly Task[], openTasks: readonly Task[] = []) {
  return contextAt(
    TODAY,
    [
      planting({
        id: 'planting-radish',
        crop_slug: 'radish',
        status: 'active',
        current_stage_key: 'sown',
      }),
    ],
    { unanswered, openTasks, forecast: forecastFrom(APRIL_DATES) },
  );
}

describe('when the question is due', () => {
  it('says nothing on the day the window closes', async () => {
    // A window closing is not evidence of anything. Asking the same morning
    // would be a product that hurries somebody through their own garden.
    const context = await contextWith([missed(WATERING_TEMPLATE, 0)]);

    expect(confirmationsDue(context)).toHaveLength(0);
  });

  it('asks once the family has waited its own grace period out', async () => {
    const context = await contextWith([missed(WATERING_TEMPLATE, WATER_GRACE)]);

    expect(confirmationsDue(context)).toHaveLength(1);
  });

  it('waits longer for a job whose window was measured in weeks', async () => {
    // The two anchors plan section 5.10 gives: 24 hours for watering, 3 days for
    // a sowing window. On the day a watering job is asked about, a sowing job
    // that closed the same day is still inside its own grace.
    const context = await contextWith([missed(SOWING_TEMPLATE, WATER_GRACE)]);

    expect(confirmationsDue(context)).toHaveLength(0);
  });

  it('stops asking once the band has passed, rather than asking again a week later', async () => {
    const lastDay = WATER_GRACE + CONFIRMATION_WINDOW_DAYS - 1;
    const inBand = await contextWith([missed(WATERING_TEMPLATE, lastDay)]);
    const past = await contextWith([missed(WATERING_TEMPLATE, lastDay + 1)]);

    expect(confirmationsDue(inBand)).toHaveLength(1);
    expect(confirmationsDue(past)).toHaveLength(0);
  });

  it('never asks a second time about one job', async () => {
    // The whole band is covered by the first question's own window, so the only
    // way a second could be raised is if this check were missing.
    const job = missed(WATERING_TEMPLATE, WATER_GRACE);
    const question = missed('observe.confirm.missed_job', -CONFIRMATION_WINDOW_DAYS, {
      id: 'task-question',
      subject_task_id: job.id,
    });
    const context = await contextWith([job], [question]);

    expect(confirmationsDue(context)).toHaveLength(0);
  });

  it('leaves the two families that are questions themselves alone', async () => {
    // A question about a question is a loop, and an unanswered reading request
    // already degrades the greenhouse feature honestly.
    const context = await contextWith([
      missed('observe.confirm.missed_job', WATER_GRACE),
      missed('greenhouse.read.min_max', WATER_GRACE),
    ]);

    expect(confirmationsDue(context)).toHaveLength(0);
  });

  it('asks about the oldest gap first', async () => {
    const older = missed(WATERING_TEMPLATE, WATER_GRACE + 2, { id: 'task-older' });
    const newer = missed(WATERING_TEMPLATE, WATER_GRACE, { id: 'task-newer' });
    const context = await contextWith([newer, older]);

    expect(confirmationsDue(context).map((request) => request.missed.id)).toEqual([
      'task-older',
      'task-newer',
    ]);
  });

  it('says nothing about a job that belongs to the space rather than to a plant', async () => {
    const context = await contextWith([
      missed(WATERING_TEMPLATE, WATER_GRACE, { planting_id: null }),
    ]);

    expect(confirmationsDue(context)).toHaveLength(0);
  });
});

describe('the question the gardener is handed', () => {
  /** The one confirmation a whole pass produced, run all the way through synthesis. */
  async function questionAboutAWatering(): Promise<{
    readonly candidate: TaskCandidate;
    readonly task: Task;
  }> {
    const context = await contextWith([missed(WATERING_TEMPLATE, WATER_GRACE)]);
    const { candidates } = generateCandidates(context);
    const { validated } = validateCandidates(context, candidates);
    const candidate = validated.find((each) => each.family === 'observe.confirm');
    if (candidate === undefined) throw new Error('the pass produced no confirmation');
    return { candidate, task: synthesise(candidate, parseIsoDate(TODAY), METRIC_UNITS) };
  }

  it('names the job it asks about, so the answer has somewhere to go', async () => {
    const { candidate } = await questionAboutAWatering();

    expect(candidate.subject_task_id).toBe(`task-${WATERING_TEMPLATE}-${String(WATER_GRACE)}`);
  });

  it('uses the same verb the app uses when it asks which day', async () => {
    // Two surfaces asking one question a step apart. "Did you water it?" here,
    // "Which day did you water it?" in the app, and one table of verbs behind
    // both, so the two halves of a conversation cannot drift.
    const { task } = await questionAboutAWatering();

    expect(task.headline).toBe(`Did you ${COMPLETION_WORDS_BY_FAMILY['water.outdoor'].asked}?`);
  });

  it('cites no crop field and no weather row', async () => {
    // A confirmation is not derived from the record or from the forecast. It is
    // derived from the absence of an answer, and its precondition says so, which
    // is what revalidation re-tests.
    const { candidate } = await questionAboutAWatering();

    expect(candidate.justification.crop_fields).toEqual([]);
    expect(candidate.justification.weather_rows).toEqual([]);
    expect(candidate.justification.precondition).toContain(WATERING_TEMPLATE);
  });

  it('files no diary entry of its own', async () => {
    // Answering a question is not something that happened in the garden. The
    // entry this settles is the missed job's own.
    const { task } = await questionAboutAWatering();

    expect(task.diary_headline).toBeNull();
    expect(task.diary_note).toBeNull();
  });

  it('sits below anything a plant is still waiting on', async () => {
    // Urgency 2, which is where the succession sowing and the hardening day sit.
    // A job that is already over must never displace one with a deadline.
    const { candidate } = await questionAboutAWatering();

    expect(candidate.urgency).toBe(2);
  });
});

describe('the grace table against the app that files the answer', () => {
  it('never leaves a question standing after the app stops accepting an answer', () => {
    // The two numbers are set in different files for different reasons, and
    // nothing else would notice them drifting apart. A question raised on the
    // last day of its band still stands for its own window afterwards, and
    // `renderRule.completionBackstopDays` is how far back the app lets a
    // completion be filed. A question outliving that is a question with no
    // usable answer.
    const afterTheGrace = CONFIRMATION_WINDOW_DAYS - 1 + CONFIRMATION_WINDOW_DAYS;
    const tooLate = Object.entries(CONFIRMATION_GRACE_DAYS_BY_FAMILY).filter(
      ([, grace]) =>
        grace !== null && grace + afterTheGrace > tokens.renderRule.completionBackstopDays,
    );

    expect(tooLate).toEqual([]);
  });
});
