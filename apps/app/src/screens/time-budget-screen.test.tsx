import { cleanup, render, screen, userEvent, waitFor } from '@testing-library/react-native';
import type { ColorScheme } from '@trellis/design-tokens';
import type { WeeklyTimeBudget } from '@trellis/domain';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { FAILED_HEADING, TRY_AGAIN } from '../day/copy';
import { HOW_MUCH_TIME, TIME_BODY, TIME_BUDGET_ANSWER, TIME_NOTE } from '../onboarding/copy';
import { ThemeProvider } from '../theme';
import { YOUR_GARDEN, couldNotSaveTimeBudget } from '../you/copy';
import { ACCOUNT_DEFAULT_TIME_BUDGET } from '../you/time-budget';
import { useTimeBudget } from '../you/use-time-budget';
import { TimeBudgetScreen } from './time-budget-screen';

/**
 * The screen behind the weekly time budget row, held to `component-surfaces.html`.
 *
 * The card draws it as setting up's step 6 "with the step counter taken off and
 * the answer that stands today marked", and the file beside it is the same shape
 * for the same reason: it is drawn over the real store rather than over a stub
 * handle, because the two claims worth holding are both about what is stored.
 * Nothing is marked until the account has it, and the band lives on the account
 * rather than on the device, because the engine plans against the account.
 *
 * So the account is an object in this file, the screen presses real controls
 * against the real `useTimeBudget`, and a remount is what proves the answer
 * survived.
 */

/** The palette every case is drawn in, swapped per test. */
const palette = vi.hoisted<{ scheme: ColorScheme }>(() => ({ scheme: 'light' }));

/** What the account holds, and every call made against it. */
const account = vi.hoisted<{
  held: WeeklyTimeBudget;
  refuses: boolean;
  writes: WeeklyTimeBudget[];
}>(() => ({ held: 'ten_minutes', refuses: false, writes: [] }));

/**
 * The theme, fixed rather than resolved.
 *
 * `use-theme` is device storage and the light sensor, and both are proved
 * elsewhere. Replacing it is what lets this file draw the screen in a palette it
 * names.
 */
vi.mock('../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    brightLight: 'switches_to_light',
    scheme: palette.scheme,
    ready: true,
    setChoice: () => undefined,
    setBrightLight: () => undefined,
  }),
}));

/** The account, in memory, so a press can be read back and a remount can find it. */
vi.mock('../you/time-budget-account', () => ({
  readTimeBudget: () => Promise.resolve(account.held),
  writeTimeBudget: (budget: WeeklyTimeBudget) => {
    if (account.refuses) return Promise.reject(new Error('the account would not take it'));
    account.writes.push(budget);
    account.held = budget;
    return Promise.resolve();
  },
}));

/** Both palettes, because a colour is the half the light theme cannot prove. */
const SCHEMES: readonly ColorScheme[] = ['light', 'dark'];

/** What a screen reader is told in place of the way back. */
const BACK = 'Back';

/**
 * The screen over the real store, which is how the app itself draws it.
 *
 * Nothing is drawn until the account has answered, which is not a convenience:
 * the row that opens this screen is itself held back until then, so on a phone
 * it can only ever mount with the gardener's own band already in hand.
 */
function Screen(): React.JSX.Element | null {
  const timeBudget = useTimeBudget();
  if (!timeBudget.ready) return null;
  return <TimeBudgetScreen onBack={() => undefined} timeBudget={timeBudget} />;
}

/**
 * Draws the screen and waits for the account to have answered.
 *
 * @param scheme - The palette to draw it in.
 */
async function draw(scheme: ColorScheme = 'light'): Promise<void> {
  palette.scheme = scheme;
  await render(
    <ThemeProvider>
      <Screen />
    </ThemeProvider>,
  );
  await waitFor(() => {
    expect(screen.getByText(HOW_MUCH_TIME)).toBeTruthy();
  });
}

/**
 * Closes the app and opens it again on the same screen.
 *
 * The whole tree goes, so nothing of the old store survives into the new one and
 * what the screen draws afterwards can only have come from the account.
 */
async function restart(): Promise<void> {
  await cleanup();
  await draw();
}

/**
 * Whether an answer is drawn as the one that stands.
 *
 * Read off the announced state rather than off a colour, which is what
 * `screens-daily-message.html` asks for by name: the answer that stands has to
 * be announced and not only seen.
 *
 * @param band - The answer to look at.
 * @returns True where that answer carries the mark.
 */
function stands(band: WeeklyTimeBudget): boolean {
  const state = screen.getByRole('button', { name: TIME_BUDGET_ANSWER[band] }).props[
    'accessibilityState'
  ] as { readonly selected?: boolean } | undefined;
  return state?.selected === true;
}

beforeEach(() => {
  account.held = ACCOUNT_DEFAULT_TIME_BUDGET;
  account.refuses = false;
  account.writes = [];
});

describe.each(SCHEMES)('the shape the card draws, in %s', (scheme) => {
  it('is step 6 with the counter taken off, and nothing else in the bar', async () => {
    await draw(scheme);

    // "The same question, the same three answers, the same reassurance
    // underneath. Nothing is written twice." What setting up adds and this does
    // not is the counter, and the group heading the row came off is not a title
    // either: the question is the heading.
    expect(screen.getByLabelText(BACK)).toBeTruthy();
    expect(screen.queryByText(YOUR_GARDEN)).toBeNull();
    expect(screen.getByText(HOW_MUCH_TIME)).toBeTruthy();
    expect(screen.getByText(TIME_BODY)).toBeTruthy();
    expect(screen.getByText(TIME_NOTE)).toBeTruthy();
  });

  it('offers the three bands in the words setting up offered them in', async () => {
    await draw(scheme);

    for (const band of ['ten_minutes', 'thirty_minutes', 'hour_plus'] as const) {
      expect(screen.getByRole('button', { name: TIME_BUDGET_ANSWER[band] })).toBeTruthy();
    }
  });

  it('marks the answer that stands, and only that one', async () => {
    account.held = 'thirty_minutes';
    await draw(scheme);

    expect(stands('thirty_minutes')).toBe(true);
    expect(stands('ten_minutes')).toBe(false);
    expect(stands('hour_plus')).toBe(false);
  });
});

describe('what one press does', () => {
  it('is the whole change, with nothing to confirm', async () => {
    await draw();

    await userEvent.press(screen.getByRole('button', { name: TIME_BUDGET_ANSWER.hour_plus }));

    await waitFor(() => {
      expect(account.writes).toStrictEqual(['hour_plus']);
    });
    expect(stands('hour_plus')).toBe(true);
  });

  it('reaches the account rather than the device, so it survives a restart', async () => {
    // The band is the one input in the product that changes how much work is
    // released, and the engine plans against the account. A band the phone kept
    // to itself would be an answer nothing acted on.
    await draw();
    await userEvent.press(screen.getByRole('button', { name: TIME_BUDGET_ANSWER.hour_plus }));
    await waitFor(() => {
      expect(account.held).toBe('hour_plus');
    });

    await restart();

    expect(stands('hour_plus')).toBe(true);
  });
});

describe('when it cannot be saved', () => {
  it('says so above the answers, names what is still stored, and offers no control', async () => {
    account.refuses = true;
    await draw();

    await userEvent.press(screen.getByRole('button', { name: TIME_BUDGET_ANSWER.hour_plus }));

    await waitFor(() => {
      expect(screen.getByText(FAILED_HEADING)).toBeTruthy();
    });
    expect(screen.getByText(couldNotSaveTimeBudget(ACCOUNT_DEFAULT_TIME_BUDGET))).toBeTruthy();
    // The answers under it are the retry it offers, so a Try again control would
    // be a second control for the same act.
    expect(screen.queryByText(TRY_AGAIN)).toBeNull();
  });

  it('leaves the mark where the account still has it', async () => {
    account.refuses = true;
    await draw();

    await userEvent.press(screen.getByRole('button', { name: TIME_BUDGET_ANSWER.hour_plus }));
    await waitFor(() => {
      expect(screen.getByText(FAILED_HEADING)).toBeTruthy();
    });

    // "You still have 10 minutes a week and nothing has changed." Moving the
    // mark and then moving it back would tell the gardener the change happened.
    expect(stands(ACCOUNT_DEFAULT_TIME_BUDGET)).toBe(true);
    expect(stands('hour_plus')).toBe(false);
  });

  it('lets the answers be the retry, and clears the message when one lands', async () => {
    account.refuses = true;
    await draw();
    await userEvent.press(screen.getByRole('button', { name: TIME_BUDGET_ANSWER.hour_plus }));
    await waitFor(() => {
      expect(screen.getByText(FAILED_HEADING)).toBeTruthy();
    });

    account.refuses = false;
    await userEvent.press(screen.getByRole('button', { name: TIME_BUDGET_ANSWER.hour_plus }));

    await waitFor(() => {
      expect(screen.queryByText(FAILED_HEADING)).toBeNull();
    });
    expect(account.held).toBe('hour_plus');
  });
});
