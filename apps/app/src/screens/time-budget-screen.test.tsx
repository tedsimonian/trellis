import { cleanup, render, screen, userEvent, waitFor, within } from '@testing-library/react-native';
import type { ColorScheme } from '@trellis/design-tokens';
import { WEEKLY_TIME_BUDGET_VALUES, type WeeklyTimeBudget } from '@trellis/domain';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { FAILED_HEADING, TRY_AGAIN } from '../day/copy';
import {
  CLOSE_AND_KEEP_THE_TIME,
  HOW_MUCH_TIME,
  TIME_BODY,
  TIME_BUDGET_ANSWER,
  TIME_NOTE,
} from '../onboarding/copy';
import { ThemeProvider } from '../theme';
import { SHEET_SURFACE_ID } from '../ui/sheet';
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
 *
 * **Nothing here counts the bands.** The band the account holds and the bands
 * the list offers both come off `WEEKLY_TIME_BUDGET_VALUES`, so a band added to
 * the catalogue is drawn, ordered, marked and pressed by this file with nothing
 * in it to change.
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
    scheme: palette.scheme,
    ready: true,
    setChoice: () => undefined,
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
 * The lowest band and the highest one, off the vocabulary rather than named.
 *
 * The catalogue is ordered low to high, so the two ends are where it opens and
 * where it stops. Every case that has to press something other than what is
 * already standing presses the far end, which is the one band that is never the
 * account's own answer here.
 */
const LOWEST = WEEKLY_TIME_BUDGET_VALUES[0];
// `at` reads back as possibly absent, because the catalogue is a tuple and
// this index is arithmetic rather than a literal. A vocabulary always has a
// last value, and where it holds one that value is the first, so falling to
// `LOWEST` is the same band rather than a stand-in for a missing one.
const HIGHEST = WEEKLY_TIME_BUDGET_VALUES.at(-1) ?? LOWEST;

/**
 * The list of bands, once it has been opened.
 *
 * The row on the screen and the row for the same band inside the sheet carry
 * the same name, because the row states the answer and the question is the
 * heading over it. So every claim about the list is made inside the sheet's own
 * box rather than over the whole tree.
 *
 * @returns Queries scoped to the sheet.
 */
function list(): ReturnType<typeof within> {
  return within(screen.getByTestId(SHEET_SURFACE_ID));
}

/**
 * Opens the list from the row that states the band that stands.
 *
 * @param standing - The band on the account, which is what the row states.
 */
async function openTheList(standing: WeeklyTimeBudget): Promise<void> {
  await userEvent.press(screen.getByRole('button', { name: TIME_BUDGET_ANSWER[standing] }));
}

/**
 * Which band each row of the list announces itself as, over every band there is.
 *
 * Read off the announced state rather than off a colour, which is what
 * `screens-daily-message.html` asks for by name: the answer that stands has to
 * be announced and not only seen.
 *
 * It reads every band rather than only the ones it finds, because the list
 * draws every one of them whichever band the list opened on. It reported the
 * drawn rows alone until 5 September 2026, when the sheet asked `FlatList` to
 * start at the standing row and every row above it fell out of the tree.
 *
 * @returns Each band against whether it carries the mark.
 */
function marks(): ReadonlyMap<WeeklyTimeBudget, boolean> {
  const drawn = new Map<WeeklyTimeBudget, boolean>();
  for (const band of WEEKLY_TIME_BUDGET_VALUES) {
    const row = list().getByRole('button', { name: TIME_BUDGET_ANSWER[band] });
    const state = row.props['accessibilityState'] as { readonly selected?: boolean } | undefined;
    drawn.set(band, state?.selected === true);
  }
  return drawn;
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
    // underneath. Nothing is written twice." That is `component-surfaces.html`
    // word for word, and its count is the card's rather than the product's:
    // there have been five answers since 5 September 2026 and the sentence is
    // kept as the card wrote it. What setting up adds and this does not is the
    // counter, and the group heading the row came off is not a title either:
    // the question is the heading.
    expect(screen.getByLabelText(BACK)).toBeTruthy();
    expect(screen.queryByText(YOUR_GARDEN)).toBeNull();
    expect(screen.getByText(HOW_MUCH_TIME)).toBeTruthy();
    expect(screen.getByText(TIME_BODY)).toBeTruthy();
    expect(screen.getByText(TIME_NOTE)).toBeTruthy();
  });

  it('states the band that stands, and draws no list until it is asked for', async () => {
    account.held = HIGHEST;
    await draw(scheme);

    // The row is the whole of what the screen says about the answer, which is
    // what the captain asked for: the bands were a stack of controls and they
    // are a drop-down now.
    expect(screen.getByRole('button', { name: TIME_BUDGET_ANSWER[HIGHEST] })).toBeTruthy();
    expect(screen.queryByTestId(SHEET_SURFACE_ID)).toBeNull();
    for (const band of WEEKLY_TIME_BUDGET_VALUES) {
      if (band === HIGHEST) continue;
      expect(screen.queryByRole('button', { name: TIME_BUDGET_ANSWER[band] })).toBeNull();
    }
  });

  it('offers every band the catalogue declares, in the words setting up offers them in', async () => {
    await draw(scheme);
    await openTheList(LOWEST);

    for (const band of WEEKLY_TIME_BUDGET_VALUES) {
      expect(list().getByRole('button', { name: TIME_BUDGET_ANSWER[band] })).toBeTruthy();
    }
  });

  it('draws them in the order the catalogue declares, which is low to high', async () => {
    // The order is load bearing rather than cosmetic: the catalogue is ordered
    // "low to high, because an unanswered question falls to the lowest band", so
    // a list that sorted its own rows would put the fall-through somewhere else.
    await draw(scheme);
    await openTheList(LOWEST);

    const drawn = list()
      .getAllByRole('button')
      .map((row) => row.props['accessibilityLabel'] as string);
    expect(drawn).toStrictEqual(WEEKLY_TIME_BUDGET_VALUES.map((band) => TIME_BUDGET_ANSWER[band]));
  });

  it('marks the answer that stands, and only that one', async () => {
    account.held = HIGHEST;
    await draw(scheme);
    await openTheList(HIGHEST);

    const drawn = marks();
    expect(drawn.get(HIGHEST)).toBe(true);
    for (const [band, marked] of drawn) {
      expect(marked).toBe(band === HIGHEST);
    }
  });
});

describe('what one press does', () => {
  it('is the whole change, with nothing to confirm', async () => {
    await draw();
    await openTheList(LOWEST);

    await userEvent.press(list().getByRole('button', { name: TIME_BUDGET_ANSWER[HIGHEST] }));

    await waitFor(() => {
      expect(account.writes).toStrictEqual([HIGHEST]);
    });
    // The sheet has no confirm and closes on the press, so the row is the
    // receipt: the screen states the new band and the list is gone.
    expect(screen.queryByTestId(SHEET_SURFACE_ID)).toBeNull();
    expect(screen.getByRole('button', { name: TIME_BUDGET_ANSWER[HIGHEST] })).toBeTruthy();
  });

  it('reaches a smaller week from the largest one, which is where the list opens', async () => {
    // The list opens on the answer that stands, and a list asked to start there
    // draws nothing above it: a gardener on the last band was offered that band
    // and a blank space, so the one week they could not choose was a smaller
    // one. Every band a gardener can be standing on has to offer every other.
    account.held = HIGHEST;
    await draw();
    await openTheList(HIGHEST);

    await userEvent.press(list().getByRole('button', { name: TIME_BUDGET_ANSWER[LOWEST] }));

    await waitFor(() => {
      expect(account.writes).toStrictEqual([LOWEST]);
    });
    expect(screen.getByRole('button', { name: TIME_BUDGET_ANSWER[LOWEST] })).toBeTruthy();
  });

  it('reaches the account rather than the device, so it survives a restart', async () => {
    // The band is the one input in the product that changes how much work is
    // released, and the engine plans against the account. A band the phone kept
    // to itself would be an answer nothing acted on.
    await draw();
    await openTheList(LOWEST);
    await userEvent.press(list().getByRole('button', { name: TIME_BUDGET_ANSWER[HIGHEST] }));
    await waitFor(() => {
      expect(account.held).toBe(HIGHEST);
    });

    await restart();

    expect(screen.getByRole('button', { name: TIME_BUDGET_ANSWER[HIGHEST] })).toBeTruthy();
  });

  it('changes nothing where the list is left by its scrim', async () => {
    await draw();
    await openTheList(LOWEST);

    await userEvent.press(screen.getByLabelText(CLOSE_AND_KEEP_THE_TIME));

    expect(screen.queryByTestId(SHEET_SURFACE_ID)).toBeNull();
    expect(account.writes).toStrictEqual([]);
    expect(screen.getByRole('button', { name: TIME_BUDGET_ANSWER[LOWEST] })).toBeTruthy();
  });
});

describe('when it cannot be saved', () => {
  it('says so above the row, names what is still stored, and offers no control', async () => {
    account.refuses = true;
    await draw();
    await openTheList(LOWEST);

    await userEvent.press(list().getByRole('button', { name: TIME_BUDGET_ANSWER[HIGHEST] }));

    await waitFor(() => {
      expect(screen.getByText(FAILED_HEADING)).toBeTruthy();
    });
    expect(screen.getByText(couldNotSaveTimeBudget(ACCOUNT_DEFAULT_TIME_BUDGET))).toBeTruthy();
    // The row under it opens the answers, which are the retry it offers, so a
    // Try again control would be a second control for the same act.
    expect(screen.queryByText(TRY_AGAIN)).toBeNull();
  });

  it('leaves the row stating what the account still has', async () => {
    account.refuses = true;
    await draw();
    await openTheList(LOWEST);

    await userEvent.press(list().getByRole('button', { name: TIME_BUDGET_ANSWER[HIGHEST] }));
    await waitFor(() => {
      expect(screen.getByText(FAILED_HEADING)).toBeTruthy();
    });

    // "You still have 10 minutes a week and nothing has changed." Moving the
    // row and then moving it back would tell the gardener the change happened.
    expect(
      screen.getByRole('button', { name: TIME_BUDGET_ANSWER[ACCOUNT_DEFAULT_TIME_BUDGET] }),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: TIME_BUDGET_ANSWER[HIGHEST] })).toBeNull();
  });

  it('lets the answers be the retry, and clears the message when one lands', async () => {
    account.refuses = true;
    await draw();
    await openTheList(LOWEST);
    await userEvent.press(list().getByRole('button', { name: TIME_BUDGET_ANSWER[HIGHEST] }));
    await waitFor(() => {
      expect(screen.getByText(FAILED_HEADING)).toBeTruthy();
    });

    account.refuses = false;
    await openTheList(LOWEST);
    await userEvent.press(list().getByRole('button', { name: TIME_BUDGET_ANSWER[HIGHEST] }));

    await waitFor(() => {
      expect(screen.queryByText(FAILED_HEADING)).toBeNull();
    });
    expect(account.held).toBe(HIGHEST);
  });
});
