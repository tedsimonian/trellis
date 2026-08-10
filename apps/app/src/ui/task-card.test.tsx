import { render, screen } from '@testing-library/react-native';
import { tokens, type ColorScheme } from '@trellis/design-tokens';
import { URGENCY_VALUES, type Urgency } from '@trellis/domain';
import { describe, expect, it, vi } from 'vitest';

import { METRIC, taskOf } from '../day/season.test-helper';
import { ThemeProvider } from '../theme';
import { styleOf } from './drawn.test-helper';
import { TaskCard } from './task-card';

/**
 * The task card's headline, proved to be set at the one step the scale names for
 * it.
 *
 * `foundations-type.html` reserves `titleLarge` for "a task card headline on the
 * day" and `actionTitle` for "the action moment, the one thing being asked for",
 * which is a whole screen this slice does not draw. On 2026-08-10 the card set
 * urgency 5 at `actionTitle`, so the one job most likely to be on the screen was
 * the one drawn at a step the timeline never uses. `timeline-task-card.html`
 * draws its own urgency 5 example at `t-titleLarge`.
 *
 * Urgency is still visible on the card. It is the rule colour, and the system is
 * explicit that kind and urgency are the same axis, so nothing here should tell
 * one urgency from another by size.
 */

/** The palette the card is drawn in. Type is the same in both, so one is enough. */
const palette = vi.hoisted<{ scheme: ColorScheme }>(() => ({ scheme: 'light' }));

/**
 * The theme, fixed rather than resolved.
 *
 * `use-theme` is device storage and the light sensor, and both are proved
 * elsewhere. Replacing it is what lets this file draw a card at all.
 */
vi.mock('../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: palette.scheme,
    ready: true,
    setChoice: () => undefined,
  }),
}));

/** The instant the day is drawn at, which is inside every window below. */
const AT = new Date('2026-08-10T09:00:00.000Z');

/**
 * Draws one job's card.
 *
 * @param urgency - The urgency the engine released the job at.
 * @returns The headline the card drew.
 */
async function headlineOf(urgency: Urgency): Promise<ReturnType<typeof screen.getByText>> {
  const task = taskOf({
    id: `job-${String(urgency)}`,
    from: '2026-08-09',
    to: '2026-08-16',
    urgency,
  });
  await render(
    <ThemeProvider>
      <TaskCard at={AT} task={task} units={METRIC} />
    </ThemeProvider>,
  );
  return screen.getByText(task.headline);
}

/** The step the scale names for a task card headline on the day. */
const ON_THE_DAY = tokens.type.scale.titleLarge;

describe('how large the task card sets its headline', () => {
  it.each(URGENCY_VALUES)(
    'sets urgency %i at the step the scale names for the day',
    async (urgency) => {
      const style = styleOf(await headlineOf(urgency));

      expect(style).toMatchObject({
        fontSize: ON_THE_DAY.size,
        fontWeight: ON_THE_DAY.weight,
        lineHeight: ON_THE_DAY.lineHeight,
      });
    },
  );

  it('never reaches the action moment, which is a screen and not a card', async () => {
    // Urgency 5 is the one that used to. It is irreversible loss inside a day,
    // and the system answers that with the rule colour and an inline action
    // rather than with a headline half again as large as every other card's.
    const style = styleOf(await headlineOf(5));

    expect(style['fontSize']).not.toBe(tokens.type.scale.actionTitle.size);
  });
});
