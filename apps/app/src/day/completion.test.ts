import { tokens } from '@trellis/design-tokens';
import { describe, expect, it } from 'vitest';

import { asksWhen, completionPicker, filedOn } from './completion';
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
    const ancient = taskOf({ id: 'job-old', from: '2026-01-01', to: '2026-01-08' });
    const bounded = completionPicker(ancient, TODAY);
    expect(bounded.rows).toHaveLength(tokens.renderRule.completionBackstopDays);
    expect(bounded.boundary).toBe('Anything back to Sunday the 29th.');
  });

  it('offers nothing at all on a job whose window closed today', () => {
    const closedToday = taskOf({ id: 'job-today', from: '2026-04-12', to: '2026-04-12T08:00:00Z' });
    expect(completionPicker(closedToday, TODAY).rows).toEqual([]);
  });
});
