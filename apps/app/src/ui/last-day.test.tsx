import { render, screen } from '@testing-library/react-native';
import type { ColorScheme } from '@trellis/design-tokens';
import { describe, expect, it, vi } from 'vitest';

import { completionPicker } from '../day/completion';
import { WINDOW_CLOSED } from '../day/copy';
import { METRIC, taskOf } from '../day/season.test-helper';
import { gardenSpaceOf } from '../garden/garden.test-helper';
import { gardenIndex } from '../garden/rows';
import { REFERENCE_TRACK } from '../layout/widths.test-helper';
import { ThemeProvider } from '../theme';
import { DayPickerSheet } from './day-picker';
import { SpaceIndex } from './garden/space-index';
import { TaskCard } from './task-card';

/**
 * One job, one last day, on every surface that names it.
 *
 * A window ends at an instant, and a window closing at midnight on Sunday leaves
 * the whole of Saturday and none of Sunday. Four surfaces state that day and
 * they have to state the same one: the task card's kicker names the weekday, the
 * window bar's right-hand end names the weekday and the day of the month, the
 * garden row names the short weekday, and the completion picker marks the row
 * that closed the window. Until 2026-08-18 the garden row read the end instant
 * straight and so said `By Sun` where the other three said Saturday.
 *
 * Every assertion below reads the rendered tree of the real component. Two calls
 * to one helper cannot catch this, because the defect was one surface not
 * calling that helper at all.
 *
 * The zone the day is read in is the other half of this, and it is held in
 * `../day/last-day.test.ts` rather than here: the drawn suite runs under
 * `vitest-native`, where reassigning `process.env.TZ` does not reach the
 * runtime's own timezone and a zone loop would therefore prove nothing. The
 * pure suite can change zone, so that is where the four readers are asked the
 * same question from nine hours ahead of UTC and nine hours behind it.
 */

/** The palette every surface below is drawn in. Nothing here is a colour claim. */
const palette = vi.hoisted<{ scheme: ColorScheme }>(() => ({ scheme: 'light' }));

/** The theme, fixed rather than resolved. See `controls.test.tsx`. */
vi.mock('../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: palette.scheme,
    ready: true,
    setChoice: () => undefined,
  }),
}));

/**
 * The one job every surface below is asked about.
 *
 * Its window opens on Wednesday 14 April 2027 and ends at midnight on Sunday the
 * 18th, so the last day it can be done on is Saturday the 17th.
 */
const JOB = { id: 'job-stake', from: '2027-04-14', to: '2027-04-18' } as const;

/** The instant the day is drawn at: two days before the window closes. */
const AT = new Date('2027-04-15T09:00:00.000Z');

/** The day a late answer is filed on, which is after the window has closed. */
const ANSWERING_ON = '2027-04-19';

/** The last day the job can be done on, in each of the four forms a surface writes it. */
const LAST_DAY = {
  /** The card's kicker, which names the weekday in full. */
  weekdayLong: 'Saturday',
  /** The garden row and the window bar's end, which use the three-letter form. */
  weekdayShort: 'Sat',
  /** The window bar's right-hand end. */
  barEnd: 'Sat 17',
  /** The completion picker's row for it. */
  dayAndMonth: '17 April',
} as const;

/** The day after it, which is the day every one of these surfaces must not name. */
const DAY_AFTER = {
  weekdayLong: 'Sunday',
  weekdayShort: 'Sun',
  barEnd: 'Sun 18',
  dayAndMonth: '18 April',
} as const;

/** A garden holding one space with one bed, which is what a row is drawn from. */
const SPACE = gardenSpaceOf({
  id: 'back-beds',
  name: 'Back beds',
  containers: [{ id: 'bed-one' }],
  plantings: [{ id: 'planting-job-stake', container: 'bed-one', crop: 'radish' }],
});

/** No curated records, because nothing asserted here is drawn from one. */
const NO_CROPS = new Map();

/** Nothing dated ahead, because the one space in this garden is asking today. */
const NO_NEXT_DATES = new Map<string, string>();

describe('the last day a job can be done on', () => {
  it('is the weekday the task card’s kicker names', async () => {
    await render(
      <ThemeProvider>
        <TaskCard at={AT} surface="day" task={taskOf(JOB)} units={METRIC} />
      </ThemeProvider>,
    );

    expect(screen.getByText(new RegExp(LAST_DAY.weekdayLong, 'u'))).toBeTruthy();
    expect(screen.queryByText(new RegExp(DAY_AFTER.weekdayLong, 'u'))).toBeNull();
  });

  it('is the day the window bar’s right-hand end names', async () => {
    await render(
      <ThemeProvider>
        <TaskCard at={AT} surface="day" task={taskOf(JOB)} units={METRIC} />
      </ThemeProvider>,
    );

    expect(screen.getByText(LAST_DAY.barEnd)).toBeTruthy();
    expect(screen.queryByText(DAY_AFTER.barEnd)).toBeNull();
  });

  it('is the day the garden row names', async () => {
    const index = gardenIndex(
      [{ space: SPACE, tasks: [taskOf({ ...JOB, planting: 'planting-job-stake' })] }],
      NO_CROPS,
      AT,
      NO_NEXT_DATES,
      REFERENCE_TRACK,
    );

    await render(
      <ThemeProvider>
        <SpaceIndex
          index={index}
          onAdd={() => undefined}
          onFind={() => undefined}
          onOpen={() => undefined}
          plantings={1}
          search={null}
        />
      </ThemeProvider>,
    );

    expect(screen.getByText(`By ${LAST_DAY.weekdayShort}`)).toBeTruthy();
    expect(screen.queryByText(`By ${DAY_AFTER.weekdayShort}`)).toBeNull();
  });

  it('is the day the completion picker marks as the one that closed the window', async () => {
    await render(
      <ThemeProvider>
        <DayPickerSheet
          onDismiss={() => undefined}
          onPick={() => undefined}
          picker={completionPicker(taskOf(JOB), ANSWERING_ON)}
        />
      </ThemeProvider>,
    );

    expect(screen.getByText(`${LAST_DAY.dayAndMonth}${WINDOW_CLOSED}`)).toBeTruthy();
    expect(screen.queryByText(`${DAY_AFTER.dayAndMonth}${WINDOW_CLOSED}`)).toBeNull();
  });
});
