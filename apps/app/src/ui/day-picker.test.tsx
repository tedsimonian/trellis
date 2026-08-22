import { fireEvent, render, screen } from '@testing-library/react-native';
import { describe, expect, it, vi } from 'vitest';
import { tokens, type ColorScheme } from '@trellis/design-tokens';

import { completionPicker } from '../day/completion';
import { CLOSE_WITHOUT_ANSWERING } from '../day/copy';
import { taskOf } from '../day/season.test-helper';
import { DISPLAY_FONT_FAMILY, ThemeProvider } from '../theme';
import { styleOf } from './drawn.test-helper';
import { DayPickerSheet } from './day-picker';

/**
 * The sheet a late completion is filed from, proved to name the job.
 *
 * The design system heads this list with the work: "Which day did you pot it
 * on?". Until 2026-08-10 the app headed it with "Which day did you do it?" for
 * every job alike, which is drift D25. The verbs themselves are held in
 * `../day/completion-verb.test.ts`; this is the half that proves the sheet draws
 * the one it was handed rather than a heading of its own.
 */

/** The palette the sheet is drawn in. Nothing here is a colour claim. */
const palette = vi.hoisted<{ scheme: ColorScheme }>(() => ({ scheme: 'light' }));

/**
 * The theme, fixed rather than resolved.
 *
 * `use-theme` is device storage and the light sensor, and both are proved
 * elsewhere. Replacing it is what lets this file draw the sheet at all.
 */
vi.mock('../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: palette.scheme,
    ready: true,
    setChoice: () => undefined,
  }),
}));

/** The staking job the test season builds, with a window that closed on the 10th. */
const LATE_JOB = taskOf({ id: 'job-stake', from: '2026-04-06', to: '2026-04-10' });

/** The day the gardener answers on, which is three days after the window closed. */
const TODAY = '2026-04-12';

describe('the list of days a late completion is filed from', () => {
  it('is headed by the job’s own verb, which is all that says which job', async () => {
    const picker = completionPicker(LATE_JOB, TODAY);
    await render(
      <ThemeProvider>
        <DayPickerSheet onDismiss={() => undefined} onPick={() => undefined} picker={picker} />
      </ThemeProvider>,
    );

    expect(screen.getByText('Which day did you put the support in?')).toBeTruthy();
    expect(screen.queryByText('Which day did you do it?')).toBeNull();
  });

  it('heads the sheet at the step the system gives a sheet title', async () => {
    const picker = completionPicker(LATE_JOB, TODAY);
    await render(
      <ThemeProvider>
        <DayPickerSheet onDismiss={() => undefined} onPick={() => undefined} picker={picker} />
      </ThemeProvider>,
    );

    // `displayHeader`, which the token document states for a sheet's title and
    // which `scenario-late-completion.html` draws this very question in.
    expect(styleOf(screen.getByText(picker.question))).toMatchObject({
      fontFamily: DISPLAY_FONT_FAMILY,
      fontSize: tokens.type.scale.displayHeader.size,
      lineHeight: tokens.type.scale.displayHeader.lineHeight,
    });
  });

  it('names the scrim by what pressing it does, because it is the only way off', async () => {
    const picker = completionPicker(LATE_JOB, TODAY);
    const dismissed = vi.fn();
    await render(
      <ThemeProvider>
        <DayPickerSheet onDismiss={dismissed} onPick={() => undefined} picker={picker} />
      </ThemeProvider>,
    );

    // The sheet has no close control by design, so the scrim is the whole of
    // the way out and a screen reader has nothing but this name to go on.
    const scrim = screen.getByRole('button', { name: CLOSE_WITHOUT_ANSWERING });
    await fireEvent.press(scrim);

    expect(dismissed).toHaveBeenCalledTimes(1);
  });
});
