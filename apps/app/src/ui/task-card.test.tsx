import { render, screen, userEvent } from '@testing-library/react-native';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { URGENCY_VALUES, type Urgency } from '@trellis/domain';
import { describe, expect, it, vi } from 'vitest';

import { METRIC, taskOf } from '../day/season.test-helper';
import { DISPLAY_FONT_FAMILY, ThemeProvider } from '../theme';
import { holdDown, styleOf } from './drawn.test-helper';
import { TaskCard, type TaskCardSurface } from './task-card';

/**
 * The task card's headline, proved to be set at the one step its surface names,
 * whichever urgency the job carries.
 *
 * Two surfaces and two steps, which is the captain's answer of 2026-08-11,
 * decision `job-headline-family`. On the day one job is shown at a time and the
 * headline is the narrative subject of the screen, so it takes the serif
 * `displayStage`. In a list it is one instruction among several and stays in the
 * text family at `titleLarge`. The nine screen cards draw the day's headline in
 * the serif and always did; the answer is what made the token document agree
 * with them.
 *
 * `actionTitle` is the action moment, which is a whole screen asking for one
 * thing and is not a surface this slice draws. On 2026-08-10 the card set
 * urgency 5 at that step, so the one job most likely to be on the screen was the
 * one drawn largest of all.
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
 * Draws one job's card on the surface asked for.
 *
 * @param urgency - The urgency the engine released the job at.
 * @param surface - Which surface the card is drawn on.
 * @returns The headline the card drew.
 */
async function headlineOf(
  urgency: Urgency,
  surface: TaskCardSurface,
): Promise<ReturnType<typeof screen.getByText>> {
  const task = taskOf({
    id: `job-${String(urgency)}`,
    from: '2026-08-09',
    to: '2026-08-16',
    urgency,
  });
  await render(
    <ThemeProvider>
      <TaskCard at={AT} surface={surface} task={task} units={METRIC} />
    </ThemeProvider>,
  );
  return screen.getByText(task.headline);
}

/** The step the answer gives the day, where one job is the whole screen. */
const ON_THE_DAY = tokens.type.scale.displayStage;

/** The step it gives a card in a list, which is the one the card always had. */
const ELSEWHERE = tokens.type.scale.titleLarge;

describe('how large the task card sets its headline', () => {
  it.each(URGENCY_VALUES)('sets urgency %i at the step the day takes', async (urgency) => {
    const style = styleOf(await headlineOf(urgency, 'day'));

    expect(style).toMatchObject({
      fontFamily: DISPLAY_FONT_FAMILY,
      fontSize: ON_THE_DAY.size,
      fontWeight: ON_THE_DAY.weight,
      lineHeight: ON_THE_DAY.lineHeight,
    });
  });

  it.each(URGENCY_VALUES)('sets urgency %i at the step a list takes', async (urgency) => {
    const style = styleOf(await headlineOf(urgency, 'elsewhere'));

    expect(style).toMatchObject({
      fontSize: ELSEWHERE.size,
      fontWeight: ELSEWHERE.weight,
      lineHeight: ELSEWHERE.lineHeight,
    });
  });

  it('leaves a card in a list to the platform sans, which is where the split is', async () => {
    const style = styleOf(await headlineOf(3, 'elsewhere'));

    expect(style['fontFamily']).toBeUndefined();
  });

  it('never reaches the action moment, which is a screen and not a card', async () => {
    // Urgency 5 is the one that used to. It is irreversible loss inside a day,
    // and the system answers that with the rule colour and an inline action
    // rather than with a headline heavier than every other card's. The day's own
    // step shares the action moment's 28, so what tells them apart is the family
    // and the weight rather than the size.
    const style = styleOf(await headlineOf(5, 'day'));

    expect(style['fontWeight']).not.toBe(tokens.type.scale.actionTitle.weight);
  });
});

/** One job, on the day it is drawn. */
const A_JOB = taskOf({ id: 'a-job', from: '2026-08-09', to: '2026-08-16', urgency: 3 });

/**
 * Draws one card in the theme, which is what every case below needs first.
 *
 * The card is passed in whole rather than assembled here, because the prop under
 * test is optional and `exactOptionalPropertyTypes` is on: passing `undefined`
 * for it is a different thing from leaving it out, and leaving it out is exactly
 * what these cases are about.
 *
 * @param card - The card to draw.
 */
async function drawCard(card: React.JSX.Element): Promise<void> {
  await render(<ThemeProvider>{card}</ThemeProvider>);
}

describe('where the task card leads', () => {
  it('is not a target when nothing was given, which is what every screen draws today', async () => {
    // The whole discipline of the change that added `onPress`: a caller that
    // passes none sees the card it saw before, and a screen reader is not told
    // there is a button where there is nothing to press.
    await drawCard(<TaskCard at={AT} task={A_JOB} units={METRIC} />);

    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByText(A_JOB.headline)).toBeTruthy();
  });

  it('becomes a target when a destination was given', async () => {
    const pressed = vi.fn();
    await drawCard(<TaskCard at={AT} onPress={pressed} task={A_JOB} units={METRIC} />);

    await userEvent.press(screen.getByRole('button'));

    expect(pressed).toHaveBeenCalledTimes(1);
  });

  it('keeps the card it always was, rule colour and all', async () => {
    await drawCard(<TaskCard at={AT} onPress={() => undefined} task={A_JOB} units={METRIC} />);

    expect(styleOf(screen.getByRole('button'))).toMatchObject({
      backgroundColor: color('bg.raised', 'light'),
      borderLeftWidth: tokens.layout.statusRuleWidth,
      borderRadius: tokens.radius.md,
    });
  });

  it('steps down the ink ramp when it is held rather than fading', async () => {
    await drawCard(<TaskCard at={AT} onPress={() => undefined} task={A_JOB} units={METRIC} />);

    await holdDown(screen.getByRole('button'));

    expect(styleOf(screen.getByRole('button'))['backgroundColor']).toBe(
      color('bg.sunken', 'light'),
    );
  });
});
