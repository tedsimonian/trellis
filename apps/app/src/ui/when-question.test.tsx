import { render, screen, userEvent } from '@testing-library/react-native';
import { tokens, type ColorScheme } from '@trellis/design-tokens';
import { describe, expect, it, vi } from 'vitest';

import { COMPLETION_DEGREES, type CompletionDay } from '../day/completion';
import { WHEN_DID_YOU_DO_IT } from '../day/copy';
import { ThemeProvider } from '../theme';
import { WhenQuestion } from './when-question';

/**
 * The question a late completion asks, proved to offer no more answers than the
 * design system allows a confirmation.
 *
 * `renderRule.confirmationMaxDegrees` is 3, and the system says what the token
 * is for: "tokens so that a test can assert them, rather than prose that a later
 * screen quietly ignores". Until 2026-08-10 the three answers were typed into
 * this question's JSX one at a time, so the token was never read and a fourth
 * answer would have failed nothing. `completion.test.ts` holds the list to the
 * ceiling; this file holds the drawn question to the list, which is the half
 * that stops the two from coming apart.
 */

/** The palette the question is drawn in. Nothing here is a colour claim. */
const palette = vi.hoisted<{ scheme: ColorScheme }>(() => ({ scheme: 'light' }));

/**
 * The theme, fixed rather than resolved.
 *
 * `use-theme` is device storage and the light sensor, and both are proved
 * elsewhere. Replacing it is what lets this file draw the question at all.
 */
vi.mock('../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: palette.scheme,
    ready: true,
    setChoice: () => undefined,
  }),
}));

/** What the question offered and what pressing each answer did. */
interface Asked {
  readonly answers: CompletionDay[];
  readonly listOpened: () => number;
}

/**
 * Draws the question and watches both things it can do.
 *
 * @returns What each answer filed, and how often the list was opened.
 */
async function drawTheQuestion(): Promise<Asked> {
  const answers: CompletionDay[] = [];
  const onPickADay = vi.fn();
  await render(
    <ThemeProvider>
      <WhenQuestion
        onAnswer={(answer) => {
          answers.push(answer);
        }}
        onPickADay={onPickADay}
      />
    </ThemeProvider>,
  );
  return { answers, listOpened: () => onPickADay.mock.calls.length };
}

describe('the question a late completion asks', () => {
  it('asks it, and asks about the record rather than about the gardener', async () => {
    await drawTheQuestion();

    expect(screen.getByText(WHEN_DID_YOU_DO_IT)).toBeTruthy();
  });

  it('offers no more answers than a confirmation may carry', async () => {
    await drawTheQuestion();

    expect(screen.getAllByRole('button')).toHaveLength(COMPLETION_DEGREES.length);
    expect(screen.getAllByRole('button').length).toBeLessThanOrEqual(
      tokens.renderRule.confirmationMaxDegrees,
    );
  });

  it('says on each one what answering it means', async () => {
    await drawTheQuestion();

    for (const degree of COMPLETION_DEGREES) {
      expect(screen.getByRole('button', { name: degree.label })).toBeTruthy();
    }
  });

  it('files the day each answer names, and opens the list for the one that names none', async () => {
    const asked = await drawTheQuestion();

    for (const degree of COMPLETION_DEGREES) {
      await userEvent.press(screen.getByRole('button', { name: degree.label }));
    }

    expect(asked.answers).toStrictEqual(
      COMPLETION_DEGREES.flatMap((degree) => (degree.answer === null ? [] : [degree.answer])),
    );
    expect(asked.listOpened()).toBe(
      COMPLETION_DEGREES.filter((degree) => degree.answer === null).length,
    );
  });
});
