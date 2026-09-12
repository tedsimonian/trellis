import { render, screen } from '@testing-library/react-native';
import { URGENCY_VALUES, type Task } from '@trellis/domain';
import { familyOf, synthesise } from '@trellis/task-engine';
import { describe, expect, it, vi } from 'vitest';

import { isConfirmation } from '../day/confirmation';
import { WINDOW_NAME_BY_FAMILY } from '../day/copy';
import { seasonFromWire } from '../day/season';
import { METRIC, taskOf } from '../day/season.test-helper';
import { windowBar } from '../day/window';
import { dayAt, gardenNobodyHasPicked } from '../season/season.test-helper';
import { ThemeProvider } from '../theme';

import { TaskCard } from './task-card';

/**
 * Which rule really decides that a card draws no window bar.
 *
 * `task-card.tsx` said an observation carries urgency 3 and that the urgency
 * table draws no bar at that rung. Nothing in the drawing reads an urgency at
 * all, so that was never the rule the code keeps, and it is wrong in the
 * direction that matters: read as a rule it takes the bar off the question about
 * whether a crop is finished too, and `voice-is-it-finished.html` gives that
 * question "a real window, a real status line, a real window bar and a real
 * place in the day's stack".
 *
 * So this stands the two readings against each other on the one case that tells
 * them apart. The gate is `isConfirmation`, which is the `observe.confirm`
 * family and nothing else: the question about a plant loses its bar at every
 * urgency there is, and the question about whether a crop is finished keeps its
 * bar at every urgency there is. No reading of a rung can produce that pair.
 *
 * The finished question is the engine's own rather than a fixture written here,
 * because the claim is about the card a gardener is really handed: the plan is
 * rebuilt around a bed nobody has managed to pick, exactly as
 * `is-it-finished-walkthrough.test.tsx` builds it, and the candidate that plan
 * released is what gets drawn.
 */

/** The palette, fixed rather than read off device storage and the light sensor. */
vi.mock('../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: 'light',
    ready: true,
    setChoice: () => undefined,
  }),
}));

/** The morning both cards are drawn on, which is the fixture's own first day. */
const AT = new Date(`${dayAt(0)}T08:00:00.000Z`);

/**
 * The question about whether a crop is finished, as the engine released it.
 *
 * @returns The task, ready to draw.
 * @throws {Error} When the rebuilt plan asks nobody, which would leave every
 *          claim below vacuous rather than false.
 */
function theFinishedQuestion(): Task {
  const asked = seasonFromWire(gardenNobodyHasPicked('basil'))
    .days.flatMap((day) => day.released)
    .find((candidate) => candidate.family === 'end_of_life');
  if (asked === undefined) throw new Error('The rebuilt plan asks nobody whether a crop is done.');
  return synthesise(asked, AT, METRIC);
}

/**
 * The question about what a plant looks like, standing in the same window.
 *
 * The same window as the finished question, so nothing about the comparison
 * turns on how much of a window is left or on which day it closes.
 *
 * @param window - The window to stand it in.
 * @returns The task, ready to draw.
 */
function theObservation(window: Task): Task {
  return taskOf({
    id: 'question-shoots',
    from: window.window_start.toISOString(),
    to: window.window_end.toISOString(),
    asksAboutThePlant: 'germinated',
  });
}

/**
 * Draws one card on the day and says whether its window bar reached the screen.
 *
 * The legend's trailing end is what is looked for, because it is the one part of
 * the bar that is always drawn: the slack sentence is dropped where the kicker
 * above has already said it.
 *
 * @param task - The job to draw.
 * @returns The word the legend would carry, and whether it was drawn.
 * @throws {Error} When the window has already closed, which withholds a bar for
 *          a reason that has nothing to do with what is under test.
 */
async function barLegendOn(task: Task): Promise<{ name: string; drawn: boolean }> {
  const bar = windowBar(task, AT);
  if (bar === null) throw new Error(`${task.id} has no window left to draw a bar for.`);
  await render(
    <ThemeProvider>
      <TaskCard at={AT} surface="day" task={task} units={METRIC} />
    </ThemeProvider>,
  );
  return { name: bar.name, drawn: screen.queryByText(bar.name) !== null };
}

/** The question the engine asks about a crop that may be done for the year. */
const FINISHED = theFinishedQuestion();

/** The question it asks about what a plant looks like, on the same window. */
const LOOK = theObservation(FINISHED);

describe('which rule withholds a card window bar', () => {
  it('stands the two questions side by side, both inside one open window', () => {
    // A guard on the fixtures rather than a claim about the product: two cards
    // whose windows differed, or either one already closed, would compare
    // nothing at all. `windowBar` answers null on a closed window and on nothing
    // else, so asking it here is what proves both windows are still open.
    expect(familyOf(FINISHED.template_id)).toBe('end_of_life');
    expect(familyOf(LOOK.template_id)).toBe('observe.confirm');
    expect(LOOK.window_start).toEqual(FINISHED.window_start);
    expect(LOOK.window_end).toEqual(FINISHED.window_end);
    expect(windowBar(FINISHED, AT)).not.toBeNull();
    expect(windowBar(LOOK, AT)).not.toBeNull();
  });

  it('reads the family, so the finished question is not one of the two the gate names', () => {
    expect(isConfirmation(FINISHED)).toBe(false);
    expect(isConfirmation(LOOK)).toBe(true);
  });

  it.each(URGENCY_VALUES)(
    'draws the finished question its bar at urgency %i, which the urgency reading denies',
    async (urgency) => {
      const legend = await barLegendOn({ ...FINISHED, urgency });

      expect(legend.name).toBe(WINDOW_NAME_BY_FAMILY.end_of_life);
      expect(legend.drawn).toBe(true);
    },
  );

  it.each(URGENCY_VALUES)(
    'withholds the observation its bar at urgency %i, which no rung explains',
    async (urgency) => {
      const legend = await barLegendOn({ ...LOOK, urgency });

      expect(legend.name).toBe(WINDOW_NAME_BY_FAMILY['observe.confirm']);
      expect(legend.drawn).toBe(false);
    },
  );
});
