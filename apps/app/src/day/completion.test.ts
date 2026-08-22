import { tokens } from '@trellis/design-tokens';
import { describe, expect, it } from 'vitest';

import {
  COMPLETION_DEGREES,
  asksWhen,
  completionPicker,
  filedOn,
  type CompletionPicker,
} from './completion';
import { GAVE_YOU_THIS } from './copy';
import { taskOf } from './season.test-helper';

/**
 * Marking a job done three days late.
 *
 * The scenario the design system draws is a basil pot-on given on Monday the
 * 6th, with a window that closed on Thursday the 9th, answered on Sunday the
 * 12th. Every assertion here is against that day, so the list, its bounds and
 * the two sentences it carries can be read against the drawing.
 */

/** The overdue job the scenario is about. Its window closed on Thursday the 9th. */
const LATE_JOB = taskOf({ id: 'job-basil', from: '2026-04-06', to: '2026-04-10' });

/** The day the gardener answers on, which is three days after the window closed. */
const TODAY = '2026-04-12';

/** An instant inside that day, which is what a window state is derived at. */
const NOW = new Date('2026-04-12T09:15:00.000Z');

/**
 * A job given long enough before `TODAY` that the backstop stops the list first.
 *
 * Its window opens more than `renderRule.completionBackstopDays` back, which is
 * the whole of what makes the backstop rather than the task's own start the
 * thing the list ends on.
 */
const ANCIENT_JOB = taskOf({ id: 'job-old', from: '2026-01-01', to: '2026-01-08' });

/** How many answers a boolean offers, which the system's rule says is not enough. */
const BOOLEAN_ANSWERS = 2;

describe('the degrees the question is answered in', () => {
  it('never grows past the number of degrees a confirmation may carry', () => {
    // The test `renderRule.confirmationMaxDegrees` exists for. The token was
    // written, in the system's own words, "so that a test can assert them,
    // rather than prose that a later screen quietly ignores", and until this
    // assertion existed a fourth answer would have failed nothing.
    expect(COMPLETION_DEGREES.length).toBeLessThanOrEqual(tokens.renderRule.confirmationMaxDegrees);
  });

  it('is a confirmation rather than a boolean, which needs more than two of them', () => {
    expect(COMPLETION_DEGREES.length).toBeGreaterThan(BOOLEAN_ANSWERS);
  });

  it('runs from the most recent answer to the one that needs a list', () => {
    // The order is the thing being measured, which here is how long ago. The
    // last degree is the only one that answers nothing by itself.
    expect(COMPLETION_DEGREES.map((degree) => degree.answer)).toStrictEqual([
      { kind: 'just-now' },
      { kind: 'yesterday' },
      null,
    ]);
  });

  it('says something different on every one of them', () => {
    const labels = COMPLETION_DEGREES.map((degree) => degree.label);

    expect(new Set(labels).size).toBe(labels.length);
  });
});

describe('when the gardener is asked', () => {
  it('is only once the window has closed', () => {
    expect(asksWhen(LATE_JOB, NOW)).toBe(true);
  });

  it('is never while the window is still open, because being on time must not cost more', () => {
    expect(asksWhen(LATE_JOB, new Date('2026-04-08T09:15:00.000Z'))).toBe(false);
  });
});

describe('which day an answer files against', () => {
  it('files just now on today', () => {
    expect(filedOn({ kind: 'just-now' }, TODAY)).toBe('2026-04-12');
  });

  it('files yesterday on yesterday', () => {
    expect(filedOn({ kind: 'yesterday' }, TODAY)).toBe('2026-04-11');
  });

  it('files a picked day on the day that was picked', () => {
    expect(filedOn({ kind: 'picked', date: '2026-04-08' }, TODAY)).toBe('2026-04-08');
  });
});

describe('the list of days', () => {
  const picker = completionPicker(LATE_JOB, TODAY);

  it('is headed by the job’s own verb, because the days say nothing about which job', () => {
    // `LATE_JOB` is a staking job, which is the family the test season builds.
    // The verbs themselves are held in `completion-verb.test.ts`; this is the
    // wiring, and it is what stops the sheet drawing a heading of its own.
    expect(picker.question).toBe('Which day did you put the support in?');
  });

  it('runs most recent first and starts at yesterday, because today is the primary answer', () => {
    expect(picker.rows.map((row) => row.date)).toEqual([
      '2026-04-11',
      '2026-04-10',
      '2026-04-09',
      '2026-04-08',
      '2026-04-07',
      '2026-04-06',
    ]);
  });

  it('cannot go earlier than the day the task was given', () => {
    expect(picker.rows.at(-1)?.date).toBe('2026-04-06');
  });

  it('names the first row Yesterday and every other one by its weekday', () => {
    expect(picker.rows[0]?.label).toBe('Yesterday');
    expect(picker.rows[1]?.label).toBe('Friday');
    expect(picker.rows.at(-1)?.label).toBe('Monday');
  });

  it('says which row is the day the window closed', () => {
    const closed = picker.rows.find((row) => row.date === '2026-04-09');
    expect(closed?.detail).toBe('9 April - the day the window closed');
  });

  it('shows the boundary on the last row rather than hiding it', () => {
    expect(picker.rows.at(-1)?.detail).toBe('6 April - the day I gave you this');
    expect(picker.boundary).toBe('Anything back to Monday the 6th, when I gave you the task.');
  });

  it('stops at the design system backstop when the task is older than it', () => {
    const bounded = completionPicker(ANCIENT_JOB, TODAY);
    expect(bounded.rows).toHaveLength(tokens.renderRule.completionBackstopDays);
    expect(bounded.boundary).toBe('Anything back to Sunday the 29th.');
  });

  it('offers nothing at all on a job whose window closed today', () => {
    const closedToday = taskOf({ id: 'job-today', from: '2026-04-12', to: '2026-04-12T08:00:00Z' });
    expect(completionPicker(closedToday, TODAY).rows).toEqual([]);
  });
});

/** Whether the earliest row claims the list ends where the task was given. */
function lastRowClaimsTheTaskStartedIt(picker: CompletionPicker): boolean {
  return picker.rows.at(-1)?.detail.includes(GAVE_YOU_THIS) ?? false;
}

/** Whether the sentence under the heading makes that same claim. */
function boundaryClaimsTheTaskStartedIt(picker: CompletionPicker): boolean {
  return picker.boundary.includes('when I gave you the task');
}

describe('what the list says stopped it', () => {
  /**
   * One sheet says where the list ends twice, on the earliest row and in the
   * sentence under the heading, and the two must never disagree. Until 22 August
   * 2026 the row said "the day I gave you this" about whichever day the list
   * happened to end on, so on a return morning it named a day weeks after the
   * job was really given while the sentence beside it correctly said nothing of
   * the kind.
   */

  it('says the task started it, on both, where the task is what stopped the list', () => {
    const picker = completionPicker(LATE_JOB, TODAY);

    expect(picker.rows.at(-1)?.detail).toBe('6 April - the day I gave you this');
    expect(picker.boundary).toBe('Anything back to Monday the 6th, when I gave you the task.');
    expect(lastRowClaimsTheTaskStartedIt(picker)).toBe(boundaryClaimsTheTaskStartedIt(picker));
  });

  it('says it on neither, where the backstop is what stopped the list', () => {
    const picker = completionPicker(ANCIENT_JOB, TODAY);

    // The job was given on 1 January, so a row on 29 March cannot be the day it
    // was given. It states its date and claims nothing, as every other row does.
    expect(picker.rows.at(-1)?.detail).toBe('29 March');
    expect(picker.boundary).toBe('Anything back to Sunday the 29th.');
    expect(lastRowClaimsTheTaskStartedIt(picker)).toBe(boundaryClaimsTheTaskStartedIt(picker));
  });
});
