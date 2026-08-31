import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { WeeklyTimeBudget } from '@trellis/domain';
import { Text } from 'react-native';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider } from '../theme';
import { Pressable } from '../ui/pressable';

import { useTimeBudget } from './use-time-budget';

/**
 * The store behind the weekly time budget, which is the third account setting
 * and the one with a single control.
 *
 * It carries the smallest risk of the three, because reaching two writes at once
 * means pressing two of the three bands inside one round trip rather than
 * answering two rows. It goes through `account-writes.ts` all the same, so that
 * there is one shape rather than two and so that a refused write leaves its
 * reason in the log, which this store said nowhere before.
 *
 * The boundary's own rules are in `account-writes.test.ts` and what the screen
 * says about a refusal is in `copy.test.ts`. Held here is the half no pure
 * module can hold, which is what two presses inside one round trip do.
 */

/** What the probe draws, and the controls a test presses. */
const BAND = 'band';
const FAILED = 'failed';
const READY = 'ready';
const TO_HOUR_PLUS = 'to hour plus';
const TO_TEN_MINUTES = 'to ten minutes';

/**
 * The theme, fixed rather than resolved, for the reason `use-reach.test.tsx`
 * gives: the probe's control is the app's own `Pressable`, which reads the
 * palette so that it can draw its focus ring.
 */
vi.mock('../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: 'light',
    ready: true,
    setChoice: () => undefined,
  }),
}));

/** The account, replaced per test. The two calls and nothing else. */
const account = {
  read: vi.fn<() => Promise<WeeklyTimeBudget>>(),
  write: vi.fn<(budget: WeeklyTimeBudget) => Promise<void>>(),
};

vi.mock('./time-budget-account', () => ({
  readTimeBudget: () => account.read(),
  writeTimeBudget: (budget: WeeklyTimeBudget) => account.write(budget),
}));

/** What the account holds when a test says nothing else. */
const STORED: WeeklyTimeBudget = 'thirty_minutes';

/** A screen holding the band, with one control per answer a test presses. */
function Probe(): React.JSX.Element {
  const timeBudget = useTimeBudget();
  return (
    <>
      <Text testID={BAND}>{timeBudget.budget}</Text>
      <Text testID={FAILED}>{timeBudget.saveFailed ? 'yes' : 'no'}</Text>
      <Text testID={READY}>{timeBudget.ready ? 'yes' : 'no'}</Text>
      <Pressable
        testID={TO_HOUR_PLUS}
        onPress={() => {
          timeBudget.setBudget('hour_plus');
        }}
      />
      <Pressable
        testID={TO_TEN_MINUTES}
        onPress={() => {
          timeBudget.setBudget('ten_minutes');
        }}
      />
    </>
  );
}

/** One write nobody has answered yet, and the two ways to answer it. */
interface Pending {
  readonly budget: WeeklyTimeBudget;
  readonly land: () => void;
  readonly refuse: () => void;
}

/** The writes the store has started, answered one at a time by the test. */
let sent: Pending[];

beforeEach(() => {
  account.read.mockReset();
  account.write.mockReset();
  sent = [];
  account.read.mockResolvedValue(STORED);
  account.write.mockImplementation(
    (budget) =>
      new Promise<void>((resolve, reject) => {
        sent.push({
          budget,
          land: () => {
            resolve();
          },
          refuse: () => {
            reject(new Error('refused'));
          },
        });
      }),
  );
});

/** Draws the probe and waits for the account's answer to land. */
async function open(): Promise<void> {
  await render(
    <ThemeProvider>
      <Probe />
    </ThemeProvider>,
  );
  await waitFor(() => {
    expect(screen.getByTestId(READY)).toHaveTextContent('yes');
  });
}

/** Lets every already-settled promise run its handlers, inside React's own batching. */
async function tick(): Promise<void> {
  await act(async () => {
    await Promise.resolve();
  });
}

describe('the gardener pressing two bands inside one round trip', () => {
  it('sends one write at a time, and the account ends on the second press', async () => {
    await open();

    await fireEvent.press(screen.getByTestId(TO_HOUR_PLUS));
    await waitFor(() => {
      expect(sent).toHaveLength(1);
    });
    expect(sent[0]?.budget).toBe('hour_plus');

    // Nothing goes out for the second band while the first write is in the air.
    await fireEvent.press(screen.getByTestId(TO_TEN_MINUTES));
    await tick();
    expect(sent).toHaveLength(1);
    expect(screen.getByTestId(BAND)).toHaveTextContent('ten_minutes');

    await act(async () => {
      sent[0]?.land();
      await Promise.resolve();
    });
    await waitFor(() => {
      expect(sent).toHaveLength(2);
    });
    expect(sent[1]?.budget).toBe('ten_minutes');

    await act(async () => {
      sent[1]?.land();
      await Promise.resolve();
    });

    expect(screen.getByTestId(BAND)).toHaveTextContent('ten_minutes');
    expect(screen.getByTestId(FAILED)).toHaveTextContent('no');
    expect(account.write).toHaveBeenCalledTimes(2);
  });

  it('says a refused write did not land, rather than losing it behind a later press', async () => {
    await open();

    await fireEvent.press(screen.getByTestId(TO_HOUR_PLUS));
    await waitFor(() => {
      expect(sent).toHaveLength(1);
    });
    await fireEvent.press(screen.getByTestId(TO_TEN_MINUTES));
    await tick();

    await act(async () => {
      sent[0]?.refuse();
      await Promise.resolve();
    });

    await waitFor(() => {
      expect(screen.getByTestId(FAILED)).toHaveTextContent('yes');
    });
    // The band goes back to what the account holds rather than to what the
    // screen assumed, which was the band the second press moved to.
    expect(screen.getByTestId(BAND)).toHaveTextContent(STORED);
    expect(account.write).toHaveBeenCalledTimes(1);
  });
});

describe('an account nothing has changed', () => {
  it('is written to only once the gardener presses something', async () => {
    await open();

    expect(screen.getByTestId(BAND)).toHaveTextContent(STORED);
    expect(account.write).not.toHaveBeenCalled();
  });
});
